import bcrypt from "bcryptjs"
import { validationResult } from "express-validator"
import { pool, dbQuery } from "../config/db.js"
import { ROLES } from "../config/roles.js"

const ALLOWED_ROLES = new Set([ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.VIEWER])

function toTinyIntBool(v, defaultVal = 1) {
  if (v === undefined || v === null) return defaultVal
  if (v === true || v === "true" || v === 1 || v === "1") return 1
  if (v === false || v === "false" || v === 0 || v === "0") return 0
  return defaultVal
}
function toInt(value, fallback) {
  const n = parseInt(value, 10)
  return Number.isFinite(n) && n > 0 ? n : fallback
}
function parseNonNegativeInt(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return null
  const i = Math.trunc(n)
  if (i < 0) return null
  return i
}
function toPositiveInt(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return null
  const i = Math.trunc(n)
  if (i <= 0) return null
  return i
}

// ✅ 권장: 누가 어떤 role을 만들 수 있는지 서버에서 강제
function canCreateRole(creatorRole, targetRole) {
  if (creatorRole === ROLES.SUPER_ADMIN) return targetRole === ROLES.ADMIN || targetRole === ROLES.VIEWER
  if (creatorRole === ROLES.ADMIN) return targetRole === ROLES.VIEWER
  if (creatorRole === ROLES.VIEWER) return targetRole === ROLES.VIEWER
  return false
}

//아이디 중복검사
export async function checkUsername(req, res) {
  try {
    const usernameRaw = req.body?.username
    const username = String(usernameRaw || "").trim()

    if (!username) {
      return res.status(400).json({
        isAvailable: false,
        message: "아이디를 입력해주세요.",
      })
    }

    // 기본 검증(프론트가 길이 제한 없더라도 서버에서 최소한)
    if (username.length < 2 || username.length > 50) {
      return res.status(400).json({
        isAvailable: false,
        message: "아이디는 2~50자 사이여야 합니다.",
      })
    }

    // 중복 확인
    const rows = await dbQuery(
      `SELECT id FROM admins WHERE username = ? LIMIT 1`,
      [username]
    )

    if (rows.length > 0) {
      return res.json({
        isAvailable: false,
        message: "이미 사용 중인 아이디입니다.",
      })
    }

    return res.json({
      isAvailable: true,
      message: "사용 가능한 아이디입니다.",
    })
  } catch (err) {
    console.error("checkUsername error:", err)
    return res.status(500).json({
      isAvailable: false,
      message: "아이디 확인 중 서버 오류가 발생했습니다.",
    })
  }
}

// 사용자 목록 조회 (멀티테넌트 + 계층형 권한 반영)
// 정책:
// - SUPER_ADMIN: 현재 도메인(tenant) 소속 전체 조회 (created_by 제한 없음)
// - ADMIN/VIEWER: 현재 도메인(tenant) + (본인 OR 본인이 만든 계정)만 조회
// - onlyMine=true: SUPER_ADMIN에게만 적용(본인/본인 생성만 보기)
// 사용자 목록 조회
function isTruthy(value) {
  return value === true || value === "true" || value === 1 || value === "1" || value === "on"
}

export async function listAdmins(req, res) {
  const {
    page = 1,
    pageSize = 10,
    keyword,
    role,
    status,
    onlyMine,     // SUPER_ADMIN일 때만 의미 있게
    sortField,
    sortOrder,
    tenant,       // SUPER_ADMIN 전용 테넌트 필터
  } = req.query

  const pageNum = toInt(page, 1)
  const sizeNum = toInt(pageSize, 10)
  const offset = (pageNum - 1) * sizeNum

  const whereClauses = []
  const params = []

  const currentAdmin = req.user
  
  // ✅ [최종 수정] listAdmins 함수 내에서 직접 글로벌 어드민 여부 확인
      const isGlobalAdmin = currentAdmin?.role === ROLES.SUPER_ADMIN && currentAdmin?.tenantId === null;
      const isSuper = currentAdmin?.role === ROLES.SUPER_ADMIN
  
      // ✅ (정책) 테넌트 필터링 로직 (글로벌 슈퍼어드민 지원)
      if (isGlobalAdmin) {
        // 글로벌 슈퍼어드민: 'tenant' 쿼리 파라미터로 필터링 가능
        if (tenant && tenant !== "all") {
          const tenantIdNumber = Number(tenant)
          if (Number.isFinite(tenantIdNumber) && tenantIdNumber > 0) {
            whereClauses.push(`a.tenant_id = ?`)
            params.push(tenantIdNumber)
          }
        }
        // 'tenant' 파라미터가 없거나 'all'이면, 모든 테넌트가 조회되도록 필터링 안함
      } else {
        // 일반 관리자 및 사이트 슈퍼어드민: 현재 접속한 테넌트로 강제 고정
        whereClauses.push(`a.tenant_id = ?`)
        params.push(Number(req.tenantId)) // Explicitly cast to Number
      }
  
      // ✅ (정책) ADMIN/VIEWER는 조회 범위 제한, SUPER_ADMIN은 onlyMine=true일 때만 제한
      if (!isSuper || isTruthy(onlyMine)) {
        if (currentAdmin.role === ROLES.ADMIN) {
          // 부본사: 자신에게 소속된 계정 + 본인 계정
          whereClauses.push(`(a.affiliated_admin_id = ? OR a.id = ?)`)
          params.push(Number(currentAdmin.id), Number(currentAdmin.id)) // Explicitly cast to Number
        } else { // VIEWER
          // 총판: 자신이 생성한 계정 + 본인 계정
          whereClauses.push(`(a.id = ? OR a.created_by = ?)`)
          params.push(Number(currentAdmin.id), Number(currentAdmin.id)) // Explicitly cast to Number
        }
      }
  // ✅ keyword 검색
  if (keyword && String(keyword).trim()) {
    const kw = `%${String(keyword).trim()}%`
    whereClauses.push(`(a.username LIKE ? OR a.name LIKE ? OR a.nickname LIKE ?)`)
    params.push(kw, kw, kw)
  }

  // ✅ role 필터
  if (role && String(role).trim()) {
    const r = String(role).trim()
    const allowed = [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.VIEWER]
    if (!allowed.includes(r)) {
      return res.status(400).json({ message: "Invalid role" })
    }
    whereClauses.push(`a.role = ?`)
    params.push(r)
  }

  // ✅ status 필터
  if (status && String(status).trim()) {
    const s = String(status).trim()
    if (s !== "ACTIVE" && s !== "INACTIVE") {
      return res.status(400).json({ message: "Invalid status" })
    }
    whereClauses.push(`a.is_active = ?`)
    params.push(s === "ACTIVE" ? 1 : 0)
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : ""


  // ✅ 정렬
  let orderByClause = "ORDER BY a.id DESC"
  if (sortField) {
    const order = String(sortOrder).toLowerCase() === "asc" ? "ASC" : "DESC"
    const fieldMap = {
      id: "a.id",
      username: "a.username",
      name: "a.name",
      role: "a.role",
      isActive: "a.is_active",
      affinityPercent: "a.affinity_percent",
      pointsBalance: "a.points_balance",
      createdById: "a.created_by",
      lastLoginAt: "a.last_login_at",
      createdAt: "a.created_at",
      updatedAt: "a.updated_at",
    }
    const mapped = fieldMap[String(sortField)]
    if (mapped) orderByClause = `ORDER BY ${mapped} ${order}`
  }

  try {
    const countRows = await dbQuery(
      `SELECT COUNT(a.id) AS total FROM admins a ${whereSql}`,
      params
    )
    const total = countRows?.[0]?.total ?? 0

    const items = await dbQuery(
      `
      SELECT
        a.id,
        a.username,
        a.name,
        a.nickname,
        a.role,
        a.affinity_percent AS affinityPercent,
        a.points_balance AS pointsBalance,
        a.is_active AS isActive,
        a.created_by AS createdById,
        a.tenant_id AS tenantId,
        a.affiliated_admin_id AS affiliatedAdminId,
        aff.username AS affiliatedAdminUsername
      FROM admins a
      LEFT JOIN admins aff ON a.affiliated_admin_id = aff.id
      ${whereSql}
      ${orderByClause}
      LIMIT ? OFFSET ?
      `,
      [...params, sizeNum, offset]
    )

    return res.json({ items, total })
  } catch (err) {
    console.error("Error fetching admin users:", err)
    return res.status(500).json({ message: "Server error" })
  }
}


//
// 사용자 단일 조회 (상세 조회) - SUPER_ADMIN은 tenant 필터 제외
export async function getAdminById(req, res) {
  try {
    const targetId = Number(req.params.id)
    if (!Number.isFinite(targetId) || targetId <= 0) {
      return res.status(400).json({ message: "Invalid id" })
    }

    const currentAdmin = req.user // { id, role, ... }
    const isSuper = currentAdmin?.role === ROLES.SUPER_ADMIN

    // ✅ SELECT 필드: SUPER_ADMIN만 created_by 관련 포함
    const selectFields = isSuper
      ? `
        a.id,
        a.username,
        a.name,
        a.nickname,
        a.role,
        a.affinity_percent AS affinityPercent,
        a.points_balance AS pointsBalance,
        a.is_active AS isActive,
        a.created_at AS createdAt,
        a.created_by AS createdById,
        cb.username AS createdByUsername,
        a.affiliated_admin_id AS affiliatedAdminId,
        aff.username as affiliatedAdminUsername
      `
      : `
        a.id,
        a.username,
        a.name,
        a.nickname,
        a.role,
        a.affinity_percent AS affinityPercent,
        a.points_balance AS pointsBalance,
        a.is_active AS isActive,
        a.created_at AS createdAt,
        a.affiliated_admin_id AS affiliatedAdminId,
        aff.username as affiliatedAdminUsername
      `

    // ✅ WHERE 조건
    const whereClauses = []
    const params = []

    // 공통: 대상 id
    whereClauses.push(`a.id = ?`)
    params.push(targetId)

    // ✅ 일반 관리자만: 현재 도메인 tenant로 고정
    if (!isSuper) {
      whereClauses.push(`a.tenant_id = ?`)
      params.push(Number(req.tenantId))

                // 일반 관리자: 본인, 내가 만든 계정, 또는 나에게 소속된 계정만
                // (부본사는 자신에게 소속된 총판의 상세를 볼 수 있어야 함)
                // 일반 관리자: 본인 또는 나에게 소속된 계정만 (created_by 조건 제거)
                whereClauses.push(`(a.id = ? OR a.affiliated_admin_id = ?)`)
                params.push(Number(currentAdmin.id), Number(currentAdmin.id))    }
    // ✅ SUPER_ADMIN: tenant 필터 없음 (NULL tenant_id인 superadmin도 조회 가능)

    const whereSql = `WHERE ${whereClauses.join(" AND ")}`

    const rows = await dbQuery(
      `
      SELECT
        ${selectFields}
      FROM admins a
      ${isSuper ? "LEFT JOIN admins cb ON a.created_by = cb.id" : ""}
      LEFT JOIN admins aff ON a.affiliated_admin_id = aff.id
      ${whereSql}
      LIMIT 1
      `,
      params
    )

    if (!rows.length) {
      return res.status(404).json({ message: "Admin not found" })
    }

    return res.json(rows[0])
  } catch (err) {
    console.error("getAdminById error:", err)
    return res.status(500).json({ message: "Server error" })
  }
}

// 사용자 생성 (멀티테넌트 + 계층형 Affinity 정책 반영)
//
// 추가된 Affinity 정책(슈퍼어드민 제외):
// - 부모(현재 로그인한 관리자)의 affinity_percent를 DB에서 조회
// - 생성되는 자식 affinity_percent는 반드시 부모보다 "작아야" 함 (strict)
//   child_affinity < parent_affinity
// - affinityPercent 미입력 시: child_affinity = parent_affinity - 1 (최소 0)
// - parent_affinity가 0이면 하위 계정 생성 불가

export async function createAdmin(req, res) {
  const {
    username,
    password,
    name,
    nickname,
    role,
    isActive,
    affinityPercent,
    initialPoints,
    initialMemo,
    tenantId, // SUPER_ADMIN 전용 (필수 선택)
    affiliatedAdminId,
  } = req.body

  const currentAdmin = req.user // { id, role, ... }
  const isSuper = currentAdmin?.role === ROLES.SUPER_ADMIN

  // 필수값
  if (!username || !password || !name) {
    return res.status(400).json({ message: "username, password, name은 필수입니다." })
  }

  // role 기본값: VIEWER
  const finalRole = role ? String(role).trim() : ROLES.VIEWER
  if (!ALLOWED_ROLES.has(finalRole)) {
    return res.status(400).json({ message: "Invalid role" })
  }

  // 권한 체크
  if (!canCreateRole(currentAdmin.role, finalRole)) {
    return res.status(403).json({ message: "생성 권한이 없습니다." })
  }

  // 비번 정책
  if (String(password).length < 8) {
    return res.status(400).json({ message: "비밀번호는 8자 이상이어야 합니다." })
  }

  const finalIsActive = toTinyIntBool(isActive, 1)

  // 초기 포인트/메모
  const finalInitialPoints = toInt(initialPoints, 0)
  if (finalInitialPoints < 0) {
    return res.status(400).json({ message: "initialPoints는 0 이상이어야 합니다." })
  }
  const finalMemo = initialMemo ? String(initialMemo) : null

  // ✅ 1) 테넌트 ID 결정
  let targetTenantId = req.tenantId
  if (isSuper) {
    const tId = Number(tenantId)
    if (!Number.isFinite(tId) || tId <= 0) {
      return res.status(400).json({ message: "슈퍼어드민은 관리자 생성 시 대상 테넌트를 선택해야 합니다." })
    }
    targetTenantId = tId
  }

  // username 정리
  const uname = String(username).trim()

  let conn
  try {
    conn = await pool.getConnection()
    await conn.beginTransaction()

    // ✅ 2) (SUPER_ADMIN일 때) tenantId 유효성 검증: 존재 + 활성
    if (isSuper) {
      const [tRows] = await conn.query(
        `SELECT id FROM tenants WHERE id = ? AND is_active = 1 LIMIT 1`,
        [targetTenantId]
      )
      if (!tRows.length) {
        await conn.rollback()
        return res.status(400).json({ message: "유효하지 않은 테넌트입니다." })
      }
    }

    // ✅ (신규) 소속 부본사 ID 결정
    let finalAffiliatedAdminId = null
    if (finalRole === ROLES.VIEWER) {
      if (currentAdmin.role === ROLES.SUPER_ADMIN || currentAdmin.role === ROLES.ADMIN) {
        const affId = Number(affiliatedAdminId)
        if (!Number.isFinite(affId) || affId <= 0) {
          await conn.rollback()
          return res.status(400).json({ message: "총판(VIEWER) 계정 생성 시 소속될 부본사(ADMIN)를 지정해야 합니다." })
        }
        
        // 소속될 부본사가 실제 ADMIN 역할인지 확인
        const [parentAdminRows] = await conn.query(
          `SELECT id FROM admins WHERE id = ? AND role = ? AND tenant_id = ? LIMIT 1`,
          [affId, ROLES.ADMIN, targetTenantId]
        )
        if (parentAdminRows.length === 0) {
          await conn.rollback()
          return res.status(400).json({ message: "지정된 부본사(ADMIN) 계정이 유효하지 않습니다." })
        }
        finalAffiliatedAdminId = affId

      } else if (currentAdmin.role === ROLES.VIEWER) {
        // 생성자가 총판이면, 자신의 부본사 소속을 그대로 물려줌
        const [creatorRows] = await conn.query(
          `SELECT affiliated_admin_id FROM admins WHERE id = ? LIMIT 1`,
          [currentAdmin.id]
        )
        const creatorAffiliatedId = creatorRows[0]?.affiliated_admin_id
        if (!creatorAffiliatedId) {
          await conn.rollback()
          return res.status(400).json({ message: "생성자의 소속 부본사 정보가 없어 하위 총판을 생성할 수 없습니다." })
        }
        finalAffiliatedAdminId = creatorAffiliatedId
      }
    }
    
    // ✅ 3) (슈퍼 제외) 부모 affinity 조회 + 상한 규칙 적용
    // - 부모는 현재 도메인 tenant에 속한 현재 계정이어야 함
    // - child_affinity < parent_affinity
    let finalAffinity

    if (!isSuper) {
      const [parentRows] = await conn.query(
        `
        SELECT affinity_percent
        FROM admins
        WHERE id = ?
          AND tenant_id = ?
        LIMIT 1
        `,
        [currentAdmin.id, req.tenantId]
      )
      if (!parentRows.length) {
        await conn.rollback()
        return res.status(401).json({ message: "Invalid session" })
      }

      const parentAffinity = Number(parentRows[0].affinity_percent)
      if (!Number.isFinite(parentAffinity) || parentAffinity < 0) {
        await conn.rollback()
        return res.status(500).json({ message: "Invalid parent affinity" })
      }

      // 부모가 0이면 하위 생성 불가 (strict 규칙)
      if (parentAffinity <= 0) {
        await conn.rollback()
        return res.status(400).json({ message: "현재 계정의 퍼센트가 0이라 하위 계정을 생성할 수 없습니다." })
      }

      // 입력값 없으면 parent-1 기본
      if (affinityPercent === undefined || affinityPercent === null || String(affinityPercent).trim() === "") {
        finalAffinity = parentAffinity - 1
      } else {
        finalAffinity = toInt(affinityPercent, parentAffinity - 1)
      }

      // 범위 + strict 상한
      if (!Number.isFinite(finalAffinity) || finalAffinity < 0 || finalAffinity > 100) {
        await conn.rollback()
        return res.status(400).json({ message: "affinityPercent 값이 올바르지 않습니다. (0~100 정수)" })
      }
      if (finalAffinity >= parentAffinity) {
        await conn.rollback()
        return res.status(400).json({
          message: `퍼센트는 본인 퍼센트(${parentAffinity}%) 미만이어야 합니다.`,
        })
      }
    } else {
      // SUPER_ADMIN: 제한 없음(단, 범위 검증은 유지)
      finalAffinity = toInt(affinityPercent, 100)
      if (!Number.isFinite(finalAffinity) || finalAffinity < 0 || finalAffinity > 100) {
        await conn.rollback()
        return res.status(400).json({ message: "affinityPercent 값이 올바르지 않습니다. (0~100 정수)" })
      }
    }

    // ✅ 4) username 중복 확인: 테넌트 기준으로만 검사
    const [existing] = await conn.query(
      `SELECT id FROM admins WHERE tenant_id = ? AND username = ? LIMIT 1`,
      [targetTenantId, uname]
    )
    if (existing.length > 0) {
      await conn.rollback()
      return res.status(409).json({ message: "이미 사용 중인 아이디입니다." })
    }

    // ✅ 5) password 해시
    const passwordHash = await bcrypt.hash(String(password), 10)

    // ✅ 6) admins insert
    const [insertResult] = await conn.query(
      `
      INSERT INTO admins
        (tenant_id, username, password_hash, name, nickname, role, affinity_percent, points_balance, is_active, created_by, updated_by, affiliated_admin_id)
      VALUES
        (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        targetTenantId,
        uname,
        passwordHash,
        String(name).trim(),
        nickname ? String(nickname).trim() : null,
        finalRole,
        finalAffinity,
        finalInitialPoints,
        finalIsActive,
        currentAdmin.id,
        currentAdmin.id,
        finalAffiliatedAdminId,
      ]
    )

    const newAdminId = insertResult.insertId

    // ✅ 7) 초기 메모/포인트 기록
    if (finalMemo || finalInitialPoints !== 0) {
      const noteText =
        finalMemo || (finalInitialPoints !== 0 ? `초기 포인트 ${finalInitialPoints} 지급` : null)

      await conn.query(
        `
        INSERT INTO admin_notes
          (admin_id, author_admin_id, points_delta, previous_points, new_points, note)
        VALUES
          (?, ?, ?, ?, ?, ?)
        `,
        [newAdminId, currentAdmin.id, finalInitialPoints, 0, finalInitialPoints, noteText]
      )
    }

    await conn.commit()

    // ✅ 8) 생성된 관리자 반환
    const createdRows = await dbQuery(
      `
      SELECT
        a.id,
        a.username,
        a.name,
        a.nickname,
        a.role,
        a.affinity_percent AS affinityPercent,
        a.points_balance AS pointsBalance,
        a.is_active AS isActive,
        a.created_at AS createdAt,
        a.affiliated_admin_id AS affiliatedAdminId
        ${isSuper ? `,
        a.tenant_id AS tenantId,
        a.created_by AS createdById,
        cb.username AS createdByUsername
        ` : ``}
      FROM admins a
      ${isSuper ? `LEFT JOIN admins cb ON a.created_by = cb.id` : ``}
      WHERE a.id = ?
        AND a.tenant_id = ?
      LIMIT 1
      `,
      [newAdminId, targetTenantId]
    )

    return res.status(201).json(createdRows[0])
  } catch (err) {
    if (conn) {
      try { await conn.rollback() } catch (_) {}
    }
    console.error("createAdmin error:", err)
    return res.status(500).json({ message: "Server error" })
  } finally {
    if (conn) conn.release()
  }
}



// 통합관리용 관리자 삭제
// - SUPER_ADMIN만 삭제 가능
// - 자기 자신 삭제 불가
// - 다른 SUPER_ADMIN 삭제 불가
// - 전역(admins 전역 테이블) 삭제: tenant 조건 없음
export async function deleteAdmin(req, res) {
  const targetId = Number(req.params.id)
  if (!Number.isFinite(targetId) || targetId <= 0) {
    return res.status(400).json({ message: "Invalid id" })
  }

  const currentAdmin = req.user
  const isSuper = currentAdmin?.role === ROLES.SUPER_ADMIN

  if (!isSuper) {
    return res.status(403).json({ message: "삭제 권한이 없습니다." })
  }

  if (Number(currentAdmin.id) === targetId) {
    return res.status(400).json({ message: "자기 자신은 삭제할 수 없습니다." })
  }

  let conn
  try {
    conn = await pool.getConnection()
    await conn.beginTransaction()

    // ✅ 전역 조회
    const [rows] = await conn.query(
      `SELECT id, role FROM admins WHERE id = ? LIMIT 1`,
      [targetId]
    )

    if (!rows.length) {
      await conn.rollback()
      return res.status(404).json({ message: "Admin not found" })
    }

    const target = rows[0]

    // ✅ 다른 SUPER_ADMIN 삭제 불가
    if (target.role === ROLES.SUPER_ADMIN) {
      await conn.rollback()
      return res.status(403).json({ message: "다른 SUPER_ADMIN 계정은 삭제할 수 없습니다." })
    }

    // FK 안전 처리
    await conn.query(`UPDATE admins SET created_by = NULL WHERE created_by = ?`, [targetId])
    await conn.query(`UPDATE admins SET updated_by = NULL WHERE updated_by = ?`, [targetId])

    // 연관 데이터 삭제 (테이블 존재/컬럼명 실제와 다르면 맞춰야 함)
    await conn.query(
      `DELETE FROM admin_notes WHERE admin_id = ? OR author_admin_id = ?`,
      [targetId, targetId]
    )
    await conn.query(`DELETE FROM admin_login_logs WHERE admin_id = ?`, [targetId])

    // ✅ 전역 Hard Delete (tenant 조건 제거)
    const [del] = await conn.query(
      `DELETE FROM admins WHERE id = ?`,
      [targetId]
    )

    // ✅ 0 rows면 "성공처럼 보이는데 안 지워짐" 방지
    if (del.affectedRows !== 1) {
      await conn.rollback()
      return res.status(409).json({ message: "삭제 실패(이미 삭제됨/대상 불일치)" })
    }

    await conn.commit()
    return res.json({ ok: true })
  } catch (err) {
    if (conn) {
      try { await conn.rollback() } catch (_) {}
    }
    console.error("deleteAdmin error:", err)
    return res.status(500).json({ message: "Server error" })
  } finally {
    if (conn) conn.release()
  }
}

// 사용자 상태 수정: 계정 활성화/비활성화
// 정책:
// - tenant는 항상 현재 도메인(req.tenantId)으로 고정 (SUPER_ADMIN 포함)
// - SUPER_ADMIN: 테넌트 내 누구든 변경 가능(단, 다른 SUPER_ADMIN은 수정 불가)
// - ADMIN/VIEWER: 본인 생성 계정만 변경 가능 (기존 정책 유지)
// - 공통: 자기 자신 상태 변경 불가(원하면 유지)

export async function updateAdminStatus(req, res) {
  const targetId = Number(req.params.id)
  if (!Number.isFinite(targetId) || targetId <= 0) {
    return res.status(400).json({ message: "Invalid id" })
  }

  const currentAdmin = req.user
  const isSuper = currentAdmin.role === ROLES.SUPER_ADMIN

  // (권장) 본인 상태 변경 금지
  if (Number(currentAdmin.id) === targetId) {
    return res.status(400).json({ message: "자기 자신의 상태는 변경할 수 없습니다." })
  }

  const isActiveParsed = toTinyIntBool(req.body?.isActive)
  if (isActiveParsed === null) {
    return res.status(400).json({ message: "isActive 값이 올바르지 않습니다." })
  }

  let conn
  try {
    conn = await pool.getConnection()
    await conn.beginTransaction()

    // ✅ 대상 조회: 글로벌 슈퍼어드민은 tenant 고정 해제
    let targetQuery = `SELECT id, role, created_by FROM admins WHERE id = ?`
    const targetParams = [targetId]
    if (!req.isGlobalAdmin) {
      targetQuery += ` AND tenant_id = ?`
      targetParams.push(req.tenantId)
    }
    targetQuery += ` LIMIT 1`
    const [rows] = await conn.query(targetQuery, targetParams)

    if (!rows.length) {
      await conn.rollback()
      return res.status(404).json({ message: "Admin not found" })
    }

    const target = rows[0]

    // ✅ 다른 SUPER_ADMIN 수정 불가 (본인 제외)
    if (target.role === ROLES.SUPER_ADMIN && Number(target.id) !== Number(currentAdmin.id)) {
      await conn.rollback()
      return res.status(403).json({ message: "다른 SUPER_ADMIN 계정은 수정할 수 없습니다." })
    }

    // ✅ 계층형 권한: SUPER_ADMIN 제외하고는 본인이 만든 계정만
    if (!isSuper) {
      if (Number(target.created_by) !== Number(currentAdmin.id)) {
        await conn.rollback()
        return res.status(403).json({ message: "상태 수정 권한이 없습니다." })
      }
    }

    // ✅ UPDATE에도 tenant 조건을 넣어서 크로스테넌트 수정 차단
    const [u] = await conn.query(
      `
      UPDATE admins
      SET is_active = ?, updated_by = ?
      WHERE id = ?
        AND tenant_id = ?
      `,
      [isActiveParsed, currentAdmin.id, targetId, req.tenantId]
    )

    if (u.affectedRows === 0) {
      await conn.rollback()
      return res.status(404).json({ message: "Admin not found" })
    }

    await conn.commit()

    // ✅ 반환도 tenant 고정
    const updated = await dbQuery(
      `
      SELECT id, is_active AS isActive
      FROM admins
      WHERE id = ?
        AND tenant_id = ?
      LIMIT 1
      `,
      [targetId, req.tenantId]
    )

    return res.json(updated[0])
  } catch (err) {
    if (conn) {
      try { await conn.rollback() } catch (_) {}
    }
    console.error("updateAdminStatus error:", err)
    return res.status(500).json({ message: "Server error" })
  } finally {
    if (conn) conn.release()
  }
}

// 사용자 퍼센트(affinity) 변경 (멀티테넌트 + 계층형 Affinity 차단 방식 반영)
//
// 최종 정책(요약)
// - tenant는 항상 "현재 도메인(req.tenantId)"으로 고정 (SUPER_ADMIN 포함)
// - SUPER_ADMIN:
//   - 해당 tenant 내 누구든 변경 가능
//   - 단, "다른 SUPER_ADMIN"은 수정 불가(본인 제외)
//   - (권장) 계층 무결성 유지 위해 '하위 최대(max descendant) 차단'은 적용
// - 일반 관리자(슈퍼 제외):
//   - 본인 또는 "내가 만든 계정(created_by = 나)"만 수정 가능
//   - 상한 규칙(strict):
//       * 내가 만든 계정 수정: new_affinity < 내 affinity
//       * 내 계정 수정: new_affinity < (나를 만든 사람의 affinity)  (created_by가 있을 때)
//   - 차단 방식(역전 방지): new_affinity > (대상 하위 트리 최대 affinity)
//
// 전제: MySQL 8+ (WITH RECURSIVE 사용)

export async function updateAdminAffinity(req, res) {
  const targetId = Number(req.params.id)
  if (!Number.isFinite(targetId) || targetId <= 0) {
    return res.status(400).json({ message: "Invalid id" })
  }

  const currentAdmin = req.user
  if (!currentAdmin) {
    return res.status(401).json({ message: "Unauthorized" })
  }

  const isSuper = currentAdmin.role === ROLES.SUPER_ADMIN

  const newAffinity = parseNonNegativeInt(req.body?.affinityPercent)
  if (newAffinity === null || newAffinity < 0 || newAffinity > 100) {
    return res.status(400).json({ message: "affinityPercent 값이 올바르지 않습니다. (0~100 정수)" })
  }

  let conn
  try {
    conn = await pool.getConnection()
    await conn.beginTransaction()

    // ✅ 1) 대상 조회 + 잠금: 글로벌 슈퍼어드민은 tenant 고정 해제
    let targetQuery = `SELECT id, role, created_by, affinity_percent FROM admins WHERE id = ?`
    const targetParams = [targetId]
    if (!req.isGlobalAdmin) {
      targetQuery += ` AND tenant_id = ?`
      targetParams.push(req.tenantId)
    }
    targetQuery += ` LIMIT 1 FOR UPDATE`
    const [targetRows] = await conn.query(targetQuery, targetParams)
    if (!targetRows.length) {
      await conn.rollback()
      return res.status(404).json({ message: "Admin not found" })
    }

    const target = targetRows[0]

    // ✅ 2) 다른 SUPER_ADMIN 수정 불가(본인 제외) - 슈퍼/일반 공통
    if (target.role === ROLES.SUPER_ADMIN && Number(target.id) !== Number(currentAdmin.id)) {
      await conn.rollback()
      return res.status(403).json({ message: "다른 SUPER_ADMIN 계정은 수정할 수 없습니다." })
    }

    // ✅ 3) (일반 관리자) 수정 권한: 본인 또는 내가 만든 계정만
    if (!isSuper) {
      const isSelf = Number(target.id) === Number(currentAdmin.id)
      const isChild = Number(target.created_by) === Number(currentAdmin.id)

      if (!isSelf && !isChild) {
        await conn.rollback()
        return res.status(403).json({ message: "퍼센트 수정 권한이 없습니다." })
      }

      // ✅ 3-1) 상한(strict) 계산
      // - 내가 만든 계정: ceiling = 내 affinity
      // - 내 계정: ceiling = (나를 만든 사람의 affinity) (created_by 있을 때만)
      //   (created_by가 NULL이면 상한 없음으로 간주)
      let ceiling = null

      // 내 affinity 조회(토큰값 신뢰 X) + tenant 고정
      const [actorRows] = await conn.query(
        `
        SELECT id, created_by, affinity_percent
        FROM admins
        WHERE id = ?
          AND tenant_id = ?
        LIMIT 1
        FOR UPDATE
        `,
        [currentAdmin.id, req.tenantId]
      )
      if (!actorRows.length) {
        await conn.rollback()
        return res.status(401).json({ message: "Invalid session" })
      }
      const actor = actorRows[0]
      const actorAffinity = Number(actor.affinity_percent)

      if (isChild) {
        ceiling = actorAffinity
      } else {
        // self
        const parentId = actor.created_by
        if (parentId) {
          const [parentRows] = await conn.query(
            `
            SELECT affinity_percent
            FROM admins
            WHERE id = ?
              AND tenant_id = ?
            LIMIT 1
            `,
            [parentId, req.tenantId]
          )
          if (!parentRows.length) {
            await conn.rollback()
            return res.status(400).json({ message: "상위 관리자 정보를 찾을 수 없습니다." })
          }
          ceiling = Number(parentRows[0].affinity_percent)
        } else {
          ceiling = null // root(=created_by null)면 상한 없음
        }
      }

      if (ceiling !== null) {
        if (!Number.isFinite(ceiling) || ceiling < 0) {
          await conn.rollback()
          return res.status(500).json({ message: "Invalid ceiling affinity" })
        }
        // strict: new < ceiling
        if (newAffinity >= ceiling) {
          await conn.rollback()
          return res.status(400).json({
            message: `퍼센트는 상위(또는 본인) 퍼센트(${ceiling}%) 미만이어야 합니다.`,
          })
        }
      }
    }

    // ✅ 4) 차단 방식(역전 방지): 대상 하위 트리 최대 affinity 검사 (슈퍼 포함 적용)
    // - strict: new_affinity > max_descendant_affinity
    // - 하위가 없으면 max = -1
    const [maxRows] = await conn.query(
      `
      WITH RECURSIVE tree AS (
        SELECT id, affinity_percent
        FROM admins
        WHERE created_by = ?
          AND tenant_id = ?
        UNION ALL
        SELECT a.id, a.affinity_percent
        FROM admins a
        JOIN tree t ON a.created_by = t.id
        WHERE a.tenant_id = ?
      )
      SELECT COALESCE(MAX(affinity_percent), -1) AS max_affinity
      FROM tree
      `,
      [targetId, req.tenantId, req.tenantId]
    )

    const maxDesc = Number(maxRows?.[0]?.max_affinity ?? -1)
    if (Number.isFinite(maxDesc) && newAffinity <= maxDesc) {
      await conn.rollback()
      return res.status(409).json({
        message: `하위 계정 중 더 높은 퍼센트가 존재하여 이 값으로 변경할 수 없습니다. (하위 최대: ${maxDesc}%)`,
      })
    }

    // ✅ 5) 업데이트 (tenant 고정)
    const [u] = await conn.query(
      `
      UPDATE admins
      SET affinity_percent = ?, updated_by = ?
      WHERE id = ?
        AND tenant_id = ?
      `,
      [newAffinity, currentAdmin.id, targetId, req.tenantId]
    )

    if (u.affectedRows === 0) {
      await conn.rollback()
      return res.status(404).json({ message: "Admin not found" })
    }

    await conn.commit()

    const updated = await dbQuery(
      `
      SELECT id, affinity_percent AS affinityPercent
      FROM admins
      WHERE id = ?
        AND tenant_id = ?
      LIMIT 1
      `,
      [targetId, req.tenantId]
    )

    return res.json(updated[0])
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback()
      } catch (_) {}
    }
    console.error("updateAdminAffinity error:", err)
    return res.status(500).json({ message: "Server error" })
  } finally {
    if (conn) conn.release()
  }
}

// 테넌트 목록 조회 (SUPER_ADMIN 전용)
export async function getTenants(req, res) {
  const currentAdmin = req.user
  if (currentAdmin.role !== ROLES.SUPER_ADMIN) {
    return res.status(403).json({ message: "Forbidden" })
  }
  try {
    const rows = await dbQuery(`
  SELECT t.id, t.code, t.name, td.domain
  FROM tenants t
  LEFT JOIN tenant_domains td
    ON td.tenant_id = t.id
   AND td.is_primary = 1
   AND td.is_active = 1
  WHERE t.is_active = 1
  ORDER BY t.id ASC
`)
return res.json(rows)
  } catch (err) {
    console.error("getTenants error:", err)
    return res.status(500).json({ message: "Server error" })
  }
}


// 사용자 비밀번호 변경(리셋/변경)
// 정책:
// - tenant는 항상 현재 도메인(req.tenantId)으로 고정
// - SUPER_ADMIN: 테넌트 내 누구든 변경 가능
// - 그 외: (본인) 또는 (내가 만든 계정)만 변경 가능
// - 공통: 비밀번호 8자 이상

export async function resetAdminPassword(req, res) {
  const targetId = Number(req.params.id)
  if (!Number.isFinite(targetId) || targetId <= 0) {
    return res.status(400).json({ message: "Invalid id" })
  }

  const currentAdmin = req.user
  const isSuper = currentAdmin?.role === ROLES.SUPER_ADMIN

  const newPassword = String(req.body?.password || "")
  if (!newPassword) {
    return res.status(400).json({ message: "password는 필수입니다." })
  }

  if (newPassword.length < 8) {
    return res.status(400).json({ message: "비밀번호는 8자 이상이어야 합니다." })
  }

  let conn
  try {
    conn = await pool.getConnection()
    await conn.beginTransaction()

    // ✅ 대상 확인: 글로벌 슈퍼어드민은 tenant 고정 해제
    let targetQuery = `SELECT id, created_by FROM admins WHERE id = ?`
    const targetParams = [targetId]
    if (!req.isGlobalAdmin) {
      targetQuery += ` AND tenant_id = ?`
      targetParams.push(req.tenantId)
    }
    targetQuery += ` LIMIT 1`
    const [rows] = await conn.query(targetQuery, targetParams)

    if (!rows.length) {
      await conn.rollback()
      return res.status(404).json({ message: "Admin not found" })
    }

    const target = rows[0]

    // ✅ 권한 체크
    // - SUPER_ADMIN: 전부 가능(테넌트 내)
    // - 그 외: 본인 또는 내가 만든 계정만 가능
    if (!isSuper) {
      const isSelf = Number(currentAdmin.id) === Number(targetId)
      const isCreator = Number(target.created_by) === Number(currentAdmin.id)

      if (!isSelf && !isCreator) {
        await conn.rollback()
        return res.status(403).json({ message: "권한이 없습니다." })
      }
    }

    const passwordHash = await bcrypt.hash(newPassword, 10)

    // ✅ UPDATE에도 tenant 조건 포함
    const [u] = await conn.query(
      `
      UPDATE admins
      SET password_hash = ?, updated_by = ?
      WHERE id = ?
        AND tenant_id = ?
      `,
      [passwordHash, currentAdmin.id, targetId, req.tenantId]
    )

    if (u.affectedRows === 0) {
      await conn.rollback()
      return res.status(404).json({ message: "Admin not found" })
    }

    await conn.commit()
    return res.json({ ok: true })
  } catch (err) {
    if (conn) {
      try { await conn.rollback() } catch (_) {}
    }
    console.error("resetAdminPassword error:", err)
    return res.status(500).json({ message: "Server error" })
  } finally {
    if (conn) conn.release()
  }
}

// 슈퍼어드민이 총합 포인트 조회 (현재 도메인 테넌트 기준)
// - SUPER_ADMIN만 가능
// - 합계에 SUPER_ADMIN 포함
// - tenant는 항상 현재 도메인(req.tenantId)으로 고정

export async function getTotalPoints(req, res) {
  const currentAdmin = req.user

  if (!currentAdmin || currentAdmin.role !== ROLES.SUPER_ADMIN) {
    return res.status(403).json({ message: "접근 권한이 없습니다." })
  }

  try {
    const rows = await dbQuery(
      `
      SELECT COALESCE(SUM(points_balance), 0) AS total
      FROM admins
      WHERE tenant_id = ?
        AND role IN (?, ?, ?)
      `,
      [req.tenantId, ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.VIEWER]
    )

    return res.json({ total: Number(rows[0]?.total ?? 0) })
  } catch (err) {
    console.error("getTotalPoints error:", err)
    return res.status(500).json({ message: "Server error" })
  }
}

// 포인트 지급 및 수거 (멀티테넌트 + 권한 반영)
//
// 정책 요약:
export async function adjustPoints(req, res) {
  console.log("[tenant]", req.tenantId)
  console.log("[user]", req.user)
  console.log("[actor lookup keys]", { id: req.user?.id, adminId: req.user?.adminId })

  const targetAdminId = Number(req.params.id)
  if (!Number.isFinite(targetAdminId) || targetAdminId <= 0) {
    return res.status(400).json({ message: "Invalid id" })
  }

  const { type, amount } = req.body
  const currentAdmin = req.user
  const isSuper = currentAdmin?.role === ROLES.SUPER_ADMIN

  const pointAmount = toPositiveInt(amount)
  if (!["GIVE", "TAKE", "ADVANCE_PAYMENT"].includes(type) || pointAmount === null) {
    return res.status(400).json({
      message: "유효하지 않은 요청입니다. type=GIVE/TAKE/ADVANCE_PAYMENT, amount는 0보다 큰 숫자여야 합니다.",
    })
  }

  let conn
  try {
    conn = await pool.getConnection()
    await conn.beginTransaction()

    // 0) 행위자(현재 관리자) 잠금 조회
    // - SUPER_ADMIN: 전역(tenant_id 조건 없음)
    // - 그 외: tenant 고정
    let actorRows
    if (isSuper) {
      ;[actorRows] = await conn.query(
        `
        SELECT id, role, points_balance
        FROM admins
        WHERE id = ?
        FOR UPDATE
        `,
        [currentAdmin.id]
      )
    } else {
      ;[actorRows] = await conn.query(
        `
        SELECT id, role, points_balance
        FROM admins
        WHERE id = ?
          AND tenant_id = ?
        FOR UPDATE
        `,
        [currentAdmin.id, req.tenantId]
      )
    }

    if (!actorRows.length) {
      await conn.rollback()
      return res.status(401).json({ message: "Invalid session" })
    }
    const actor = actorRows[0]

    // 1) 대상 잠금 조회: 글로벌 슈퍼어드민은 tenant 고정 해제
    let targetQuery = `
      SELECT id, role, created_by, points_balance, affiliated_admin_id
      FROM admins
      WHERE id = ?
    `
    const targetParams = [targetAdminId]

    if (!req.isGlobalAdmin) {
      targetQuery += ` AND tenant_id = ?`
      targetParams.push(req.tenantId)
    }
    targetQuery += ` FOR UPDATE`

    const [targetRows] = await conn.query(targetQuery, targetParams)
    if (!targetRows.length) {
      await conn.rollback()
      return res.status(404).json({ message: "User not found" })
    }
    const target = targetRows[0]

    // ✅ 다른 SUPER_ADMIN 조작 금지(본인 제외)
    // (전역 슈퍼의 id와 target.id 비교는 그대로 유효)
    if (target.role === ROLES.SUPER_ADMIN && Number(target.id) !== Number(actor.id)) {
      await conn.rollback()
      return res.status(403).json({ message: "다른 최고 관리자의 포인트는 조작할 수 없습니다." })
    }

    // ✅ 권한 정책
    // - SUPER_ADMIN: OK
    // - 그 외: VIEWER만 + 내가 만든 계정만
        if (!isSuper) {
          // 일반 관리자 (ADMIN/VIEWER): 본인, 자신이 만든 계정, 또는 자신에게 소속된 계정만 조작 가능
          // 일반 관리자 (ADMIN/VIEWER): 본인, 자신이 만든 계정, 또는 자신에게 소속된 계정만 조작 가능
          const isSelf = Number(target.id) === Number(actor.id);
          const isCreator = Number(target.created_by) === Number(actor.id);
          const isAffiliated = (actor.role === ROLES.ADMIN && target.role === ROLES.VIEWER && Number(target.affiliated_admin_id) === Number(actor.id));

          // 부본사(ADMIN)는 자기 자신의 포인트를 조정할 수 없음
          if (actor.role === ROLES.ADMIN && isSelf) {
            await conn.rollback();
            return res.status(403).json({ message: "자신의 포인트는 조정할 수 없습니다." });
          }

          console.log("[adjustPoints Perm Check] currentAdmin:", { id: currentAdmin.id, role: currentAdmin.role });
          console.log("[adjustPoints Perm Check] target:", { id: target.id, role: target.role, affiliated_admin_id: target.affiliated_admin_id });
          console.log("[adjustPoints Perm Check] Conditions:", { isSelf, isAffiliated });

          // "누가 생성했는가"가 아닌 "어느 부본사 소속인가"를 기준으로 판단 (isCreator 조건 제거)
          if (!isSelf && !isAffiliated) {
              await conn.rollback();
              return res.status(403).json({ message: "포인트 조정 권한이 없습니다." });
          }
          // TODO: 다른 SUPER_ADMIN 조작 금지(본인 제외) 정책은 여전히 유효
          // (이 블록 위에 이미 해당 체크가 있음)
        }

    const previousPoints = Number(target.points_balance) || 0
    let newPoints = previousPoints

    if (type === "GIVE") {
      // 슈퍼어드민이 아닌 경우에만 보유 포인트 체크 및 차감
      if (!isSuper) {
        const actorPoints = Number(actor.points_balance) || 0
        if (actorPoints < pointAmount) {
          await conn.rollback()
          return res.status(400).json({ message: "보유 포인트가 부족합니다." })
        }

        const [dec] = await conn.query(
          `
          UPDATE admins
          SET points_balance = points_balance - ?, updated_by = ?
          WHERE id = ?
            AND tenant_id = ?
          `,
          [pointAmount, actor.id, actor.id, req.tenantId]
        )
        if (dec.affectedRows === 0) {
          await conn.rollback()
          return res.status(401).json({ message: "Invalid session" })
        }
      }
      // 슈퍼어드민은 무제한 지급 가능 (자기 포인트 차감 없음)
      newPoints = previousPoints + pointAmount
    } else if (type === "TAKE") { // type === "TAKE" (now "제거")
      // TAKE ("제거"): 대상 -pointAmount. actor에게 포인트 이동 없음 (소각).
      if (previousPoints < pointAmount) {
        await conn.rollback()
        return res.status(400).json({ message: "제거할 포인트가 잔여 포인트보다 많습니다." }) // Message updated for "제거"
      }
      newPoints = previousPoints - pointAmount;
    } else if (type === "ADVANCE_PAYMENT") { // "선지급"
      // ADVANCE_PAYMENT ("선지급"): 대상 -pointAmount. actor에게 포인트 이동 없음 (부채 발생/기록).
      // 특별한 잔고 부족 체크는 하지 않음 (마이너스 허용)
      newPoints = previousPoints - pointAmount;
    }

    // 3) 대상자 포인트 업데이트 (SUPER_ADMIN은 tenant 조건 해제)
    let updateQuery = `
      UPDATE admins
      SET points_balance = ?, updated_by = ?
      WHERE id = ?
    `;
    let updateParams = [newPoints, actor.id, targetAdminId];

    if (!req.isGlobalAdmin) {
      updateQuery += ` AND tenant_id = ?`;
      updateParams.push(req.tenantId);
    }

    const [u2] = await conn.query(updateQuery, updateParams);
    if (u2.affectedRows === 0) {
      await conn.rollback()
      return res.status(404).json({ message: "User not found" })
    }

    // 4) 노트 기록 (권장: tenant_id 컬럼 있으면 같이 저장)
    let note;
    let pointsDelta;

    if (type === "GIVE") {
      note = `포인트 ${pointAmount.toLocaleString()} 지급`;
      pointsDelta = pointAmount;
    } else if (type === "TAKE") {
      note = `포인트 ${pointAmount.toLocaleString()} 제거`;
      pointsDelta = -pointAmount;
    } else if (type === "ADVANCE_PAYMENT") {
      note = `포인트 ${pointAmount.toLocaleString()} 선지급`;
      pointsDelta = -pointAmount; // 선지급은 음수로 기록
    }

    await conn.query(
      `
      INSERT INTO admin_notes
        (admin_id, author_admin_id, points_delta, previous_points, new_points, note)
      VALUES
        (?, ?, ?, ?, ?, ?)
      `,
      [targetAdminId, actor.id, pointsDelta, previousPoints, newPoints, note]
    )

    await conn.commit()
    return res.json({ pointsBalance: newPoints })
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback()
      } catch (_) {}
    }
    console.error("adjustPoints error:", err)
    return res.status(500).json({ message: "Server error" })
  } finally {
    if (conn) conn.release()
  }
}


// 특정 관리자의 메모 목록 조회 (멀티테넌트 + 계층형 권한 반영)
//
// 정책:
// - tenant는 항상 현재 도메인(req.tenantId)으로 고정 (SUPER_ADMIN 포함)
// - SUPER_ADMIN: 테넌트 내 전체 조회 가능
// - 그 외: 본인 또는 내가 만든 계정만 조회 가능
//
// 주의: admin_notes는 tenant_id가 없으므로,
//      (1) 대상 admin이 현재 tenant인지 확인하고
//      (2) author(admin)도 같은 tenant로 제한해서 표시 누수 방지

export async function getAdminMemos(req, res) {
  const targetAdminId = Number(req.params.id)
  if (!Number.isFinite(targetAdminId) || targetAdminId <= 0) {
    return res.status(400).json({ message: "Invalid id" })
  }

  const currentAdmin = req.user
  if (!currentAdmin) {
    return res.status(401).json({ message: "Unauthorized" })
  }

  const isSuper = currentAdmin.role === ROLES.SUPER_ADMIN

  // ✅ 1) 대상 admin 조회 (role/tenant 확인용)
  const targetRows = await dbQuery(
    `
    SELECT id, created_by, role, tenant_id, affiliated_admin_id
    FROM admins
    WHERE id = ?
    LIMIT 1
    `,
    [targetAdminId]
  )

  if (!targetRows.length) {
    return res.status(404).json({ message: "Admin not found" })
  }

  const target = targetRows[0]

  // ✅ 2) 테넌트 범위 체크
  // - SUPER_ADMIN: (대상이 SUPER_ADMIN) OR (대상이 현재 tenant)
  // - 그 외: 대상은 무조건 현재 tenant
  if (!isSuper) {
    if (Number(target.tenant_id) !== Number(req.tenantId)) {
      return res.status(404).json({ message: "Admin not found" })
    }

    // ✅ 3) 권한: 일반은 본인/내가 만든 계정만
      const allowed =
        (Number(target.id) === Number(currentAdmin.id)) || // Self
        (currentAdmin.role === ROLES.ADMIN && target.role === ROLES.VIEWER && Number(target.affiliated_admin_id) === Number(currentAdmin.id)); // Affiliated (Creator removed)

    if (!allowed) {
      return res.status(403).json({ message: "접근 권한이 없습니다." })
    }
  }

  try {
    // ✅ 4) 메모 조회: author는 (현재 tenant) 또는 (SUPER_ADMIN)만 이름 표시
    const memos = await dbQuery(
      `
      SELECT
        n.id,
        n.note AS content,
        n.created_at AS createdAt,
        a.name AS createdByName
      FROM admin_notes n
      LEFT JOIN admins a
        ON n.author_admin_id = a.id
       AND (a.tenant_id = ? OR a.role = ?)
      WHERE n.admin_id = ?
        AND n.note IS NOT NULL
        AND n.note <> ''
      ORDER BY n.created_at DESC
      `,
      [req.tenantId, ROLES.SUPER_ADMIN, targetAdminId]
    )

    return res.json(memos)
  } catch (err) {
    console.error("getAdminMemos error:", err)
    return res.status(500).json({ message: "Server error" })
  }
}

// 특정 관리자에게 새 메모 작성 (멀티테넌트 + 계층형 권한 반영)
//
// 정책:
// - tenant는 항상 현재 도메인(req.tenantId)으로 고정 (SUPER_ADMIN 포함)
// - SUPER_ADMIN: 테넌트 내 전체 작성 가능
// - 그 외: 본인 또는 내가 만든 계정만 작성 가능
//
// 주의: admin_notes에 tenant_id가 없으므로,
//      (1) 대상 admin이 현재 tenant인지 확인하고
//      (2) 작성자도 현재 tenant인지 확인해서 크로스테넌트 기록을 막는다.

export async function addAdminMemo(req, res) {
  const targetAdminId = Number(req.params.id)
  if (!Number.isFinite(targetAdminId) || targetAdminId <= 0) {
    return res.status(400).json({ message: "Invalid id" })
  }

  const currentAdmin = req.user
  if (!currentAdmin) {
    return res.status(401).json({ message: "Unauthorized" })
  }

  const isSuper = currentAdmin.role === ROLES.SUPER_ADMIN

  const content = String(req.body?.content || "").trim()
  if (!content) {
    return res.status(400).json({ message: "메모 내용이 필요합니다." })
  }

  let conn
  try {
    conn = await pool.getConnection()
    await conn.beginTransaction()

    // ✅ 0) 작성자(현재 관리자) 조회 + 세션 유효성
    // - SUPER_ADMIN: tenant 조건 제외(tenant_id NULL)
    // - 그 외: tenant 고정
    const [authorRows] = await conn.query(
      `
      SELECT id, name, role
      FROM admins
      WHERE id = ?
        ${isSuper ? "" : "AND tenant_id = ?"}
      LIMIT 1
      `,
      isSuper ? [currentAdmin.id] : [currentAdmin.id, req.tenantId]
    )

    if (!authorRows.length) {
      await conn.rollback()
      return res.status(401).json({ message: "Invalid session" })
    }

    const authorName = authorRows[0]?.name || ""

    // ✅ 1) 대상 admin 조회: 글로벌 슈퍼어드민은 tenant 고정 해제
    let targetQuery = `SELECT id, created_by, role, tenant_id, affiliated_admin_id FROM admins WHERE id = ?`
    const targetParams = [targetAdminId]
    if (!req.isGlobalAdmin) {
      // 글로벌이 아니면, 현재 접속한 테넌트 내에서만 대상을 찾음
      targetQuery += ` AND tenant_id = ?`
      targetParams.push(req.tenantId)
    }
    targetQuery += ` LIMIT 1`
    const [targetRows] = await conn.query(targetQuery, targetParams)

    if (!targetRows.length) {
      await conn.rollback()
      return res.status(404).json({ message: "Admin not found" })
    }

    const target = targetRows[0]

    // ✅ 2) 권한: SUPER_ADMIN은 테넌트 전체 OK
    // 그 외는 본인/내가 만든 계정만
    if (!isSuper) {
      // 일반 관리자 (ADMIN/VIEWER): 본인, 자신이 만든 계정, 또는 자신에게 소속된 계정만 조작 가능
      const isSelf = Number(target.id) === Number(currentAdmin.id);
      const isCreator = Number(target.created_by) === Number(currentAdmin.id);
      // isAffiliated는 currentAdmin이 ADMIN이고 target이 VIEWER인 경우에만 의미가 있음 (부본사 -> 총판 관계)
      const isAffiliated = (currentAdmin.role === ROLES.ADMIN && target.role === ROLES.VIEWER && Number(target.affiliated_admin_id) === Number(currentAdmin.id));

      console.log("[addAdminMemo Perm Check] currentAdmin:", { id: currentAdmin.id, role: currentAdmin.role });
      console.log("[addAdminMemo Perm Check] target:", { id: target.id, role: target.role, affiliated_admin_id: target.affiliated_admin_id });
      console.log("[addAdminMemo Perm Check] Conditions:", { isSelf, isAffiliated });
      // "누가 생성했는가"가 아닌 "어느 부본사 소속인가"를 기준으로 판단 (isCreator 조건 제거)
      if (!isSelf && !isAffiliated) {
          await conn.rollback();
          return res.status(403).json({ message: "메모 작성 권한이 없습니다." });
      }
      // TODO: 다른 SUPER_ADMIN 조작 금지(본인 제외) 정책은 여전히 유효
      // (이 블록 위에 이미 해당 체크가 있음)
    }

    // ✅ 3) 메모 작성
    const [result] = await conn.query(
      `
      INSERT INTO admin_notes (admin_id, author_admin_id, note)
      VALUES (?, ?, ?)
      `,
      [targetAdminId, currentAdmin.id, content]
    )

    await conn.commit()

    return res.status(201).json({
      id: result.insertId,
      content,
      createdAt: new Date().toISOString(),
      createdByName: authorName,
    })
  } catch (err) {
    if (conn) {
      try { await conn.rollback() } catch (_) {}
    }
    console.error("addAdminMemo error:", err)
    return res.status(500).json({ message: "Server error" })
  } finally {
    if (conn) conn.release()
  }
}

export async function deleteAdminMemo(req, res) {
  console.log('--- ENTERING deleteAdminMemo ---');
  console.log('Request Params:', req.params);

  // Permission is already checked by `requireRole(ROLES.SUPER_ADMIN)` middleware
  const { memoId } = req.params;
  const memoIdNum = Number(memoId);

  if (!Number.isFinite(memoIdNum) || memoIdNum <= 0) {
    console.log('Invalid memoId:', memoId);
    return res.status(400).json({ message: "Invalid memo id" });
  }
  
  console.log(`Attempting to delete memo with id: ${memoIdNum}`);

  try {
    const result = await dbQuery(
      `DELETE FROM admin_notes WHERE id = ?`,
      [memoIdNum]
    );

    console.log('DB query result:', result);

    if (result.affectedRows === 0) {
      console.log(`Memo with id ${memoIdNum} not found in DB.`);
      return res.status(404).json({ message: "Memo not found" });
    }

    console.log(`Successfully deleted memo with id: ${memoIdNum}`);
    // Successfully deleted
    return res.status(200).json({ ok: true, message: "Memo deleted successfully" });

  } catch (err) {
    console.error("deleteAdminMemo error:", err);
    return res.status(500).json({ message: "Server error" });
  }
}

// 소속 부본사 변경 (SUPER_ADMIN 전용)
export async function updateAdminAffiliation(req, res) {
  const targetId = Number(req.params.id)
  if (!Number.isFinite(targetId) || targetId <= 0) {
    return res.status(400).json({ message: "유효하지 않은 관리자 ID입니다." })
  }

  const { newAffiliatedAdminId } = req.body
  const newParentId = Number(newAffiliatedAdminId)
  if (!Number.isFinite(newParentId) || newParentId <= 0) {
    return res.status(400).json({ message: "유효하지 않은 새 부본사 ID입니다." })
  }

  const currentAdmin = req.user
  if (currentAdmin.role !== ROLES.SUPER_ADMIN) {
    return res.status(403).json({ message: "권한이 없습니다." })
  }

  let conn
  try {
    conn = await pool.getConnection()
    await conn.beginTransaction()

    // 1. 대상이 총판(VIEWER)인지 확인
    const [targetRows] = await conn.query(
      `SELECT id, role, tenant_id FROM admins WHERE id = ? FOR UPDATE`,
      [targetId]
    )
    if (targetRows.length === 0) {
      await conn.rollback()
      return res.status(404).json({ message: "변경할 총판 계정을 찾을 수 없습니다." })
    }
    if (targetRows[0].role !== ROLES.VIEWER) {
      await conn.rollback()
      return res.status(400).json({ message: "총판(VIEWER) 계정의 소속만 변경할 수 있습니다." })
    }
    
    const targetTenantId = targetRows[0].tenant_id

    // 2. 새로운 부모가 부본사(ADMIN)인지, 그리고 대상과 같은 테넌트인지 확인
    const [parentRows] = await conn.query(
      `SELECT id, role, tenant_id FROM admins WHERE id = ?`,
      [newParentId]
    )
    if (parentRows.length === 0) {
      await conn.rollback()
      return res.status(404).json({ message: "새로 소속될 부본사 계정을 찾을 수 없습니다." })
    }
    if (parentRows[0].role !== ROLES.ADMIN) {
      await conn.rollback()
      return res.status(400).json({ message: "소속될 상위 계정은 부본사(ADMIN)여야 합니다." })
    }
    if (parentRows[0].tenant_id !== targetTenantId) {
      await conn.rollback()
      return res.status(400).json({ message: "총판과 부본사는 동일한 테넌트 소속이어야 합니다." })
    }

    // 3. 업데이트 실행
    const [updateResult] = await conn.query(
      `UPDATE admins SET affiliated_admin_id = ?, updated_by = ? WHERE id = ?`,
      [newParentId, currentAdmin.id, targetId]
    )

    if (updateResult.affectedRows === 0) {
      await conn.rollback()
      // 이 경우는 거의 발생하지 않음 (위에서 이미 조회했으므로)
      return res.status(404).json({ message: "총판 계정 정보 업데이트에 실패했습니다." })
    }

    await conn.commit()

    const updatedAdmin = await dbQuery(
        `
        SELECT
            a.id,
            a.affiliated_admin_id AS affiliatedAdminId,
            aff.username as affiliatedAdminUsername
        FROM admins a
        LEFT JOIN admins aff ON a.affiliated_admin_id = aff.id
        WHERE a.id = ?
        `,
        [targetId]
    )

    return res.json(updatedAdmin[0])

  } catch (err) {
    if (conn) {
      try { await conn.rollback() } catch (_) {}
    }
    console.error("updateAdminAffiliation error:", err)
    return res.status(500).json({ message: "서버 오류가 발생했습니다." })
  } finally {
    if (conn) conn.release()
  }
}
