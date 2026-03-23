import jwt from "jsonwebtoken"
import bcrypt from "bcryptjs"
import { validationResult } from "express-validator"
import { dbQuery,pool } from "../config/db.js"



async function insertLoginLog({
  adminId = null,
  username = null,
  ipAddress,
  userAgent = null,
  isSuccess,
  failureReason = null,
}) {
  try {
    const conn = await pool.getConnection()
    try {
      await conn.query(
        `
        INSERT INTO admin_login_logs
          (admin_id, username, ip_address, user_agent, login_at, is_success, failure_reason)
        VALUES
          (?, ?, ?, ?, NOW(), ?, ?)
        `,
        [adminId, username, ipAddress, userAgent, isSuccess ? 1 : 0, failureReason]
      )
    } finally {
      conn.release()
    }
  } catch (e) {
    // 로그인 흐름을 깨면 안 되므로 로깅 실패는 swallow
    console.error("insertLoginLog failed:", e)
  }
}

function signAccessToken(payload) {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error("JWT_SECRET is missing. Set it in .env")

  return jwt.sign(payload, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || "2h",
  })
}

function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"]
  if (typeof xff === "string" && xff.length > 0) return xff.split(",")[0].trim()
  return req.ip || req.connection?.remoteAddress || "unknown"
}

// ✅ 여기 추가됨: findByUsername
async function findByUsername(username, tenantId) {
  const rows = await dbQuery(
    `SELECT * FROM admins 
     WHERE username = ? 
       AND (role = 'SUPER_ADMIN' OR tenant_id = ?)
     LIMIT 1`,
    [username, tenantId]
  )
  return rows?.[0] || null
}

async function updateLastLogin(adminId) {
  await dbQuery(`UPDATE admins SET last_login_at = NOW() WHERE id = ?`, [adminId])
}

async function writeLoginLog({ adminId, username, req, isSuccess, failureReason }) {
  const ipAddress = getClientIp(req)
  const userAgent = req.get("user-agent") || null

  await dbQuery(
    `
    INSERT INTO admin_login_logs
      (admin_id, username, ip_address, user_agent, login_at, is_success, failure_reason)
    VALUES
      (?, ?, ?, ?, NOW(), ?, ?)
    `,
    [
      adminId ?? null,
      username ?? null,
      String(ipAddress).slice(0, 45),
      userAgent ? String(userAgent).slice(0, 255) : null,
      isSuccess ? 1 : 0,
      failureReason ? String(failureReason).slice(0, 100) : null,
    ]
  )
}

export async function login(req, res) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    // ✅ 입력 오류도 실패 로그로 기록
    await insertLoginLog({
      adminId: null,
      username: req.body?.username ?? null,
      ipAddress: req.ip,
      userAgent: req.get("user-agent") || null,
      isSuccess: false,
      failureReason: "INVALID_INPUT",
    })
    return res.status(400).json({ message: "Invalid input", errors: errors.array() })
  }

  const { username, password } = req.body
  const ipAddress = req.ip
  const userAgent = req.get("user-agent") || null

  try {
    const admin = await findByUsername(username, req.tenantId)

    if (!admin) {
      await insertLoginLog({
        adminId: null,
        username,
        ipAddress,
        userAgent,
        isSuccess: false,
        failureReason: "INVALID_CREDENTIALS",
      })
      return res.status(401).json({ message: "아이디 또는 비밀번호 확인해주세요." })
    }

    if (!admin.is_active) {
      await insertLoginLog({
        adminId: admin.id,
        username: admin.username,
        ipAddress,
        userAgent,
        isSuccess: false,
        failureReason: "ACCOUNT_DISABLED",
      })
      return res.status(403).json({ message: "Account is disabled" })
    }

    const ok = await bcrypt.compare(password, admin.password_hash)
    if (!ok) {
      await insertLoginLog({
        adminId: admin.id,
        username: admin.username,
        ipAddress,
        userAgent,
        isSuccess: false,
        failureReason: "INVALID_CREDENTIALS",
      })
      return res.status(401).json({ message: "아이디 또는 비밀번호 확인해주세요." })
    }

    await updateLastLogin(admin.id)

    const token = signAccessToken({
      adminId: admin.id,
      role: admin.role,
      type: "admin",
      name: admin.name,
      tenantId: admin.tenant_id,
    })

    // ✅ 성공 로그 기록
    await insertLoginLog({
      adminId: admin.id,
      username: admin.username,
      ipAddress,
      userAgent,
      isSuccess: true,
      failureReason: null,
    })

    return res.json({
      token,
      admin: {
        id: admin.id,
        username: admin.username,
        name: admin.name,
        nickname: admin.nickname,
        role: admin.role,
        affinityPercent: admin.affinity_percent,
      },
    })
  } catch (err) {
    console.error("Login Error:", err)

    // ✅ 서버 에러도 실패 로그(가능한 정보만)
    await insertLoginLog({
      adminId: null,
      username,
      ipAddress,
      userAgent,
      isSuccess: false,
      failureReason: "SERVER_ERROR",
    })

    return res.status(500).json({ message: "Server error", error: err.toString() })
  }
}

//---

export async function me(req, res) {
  try {
    const adminId = Number(req.user.id)

    const rows = await dbQuery(
      `
      SELECT
        id, tenant_id, username, name, nickname, role, is_active,
        affinity_percent, points_balance,
        last_login_at, created_at, updated_at
      FROM admins
      WHERE id = ?
      LIMIT 1
      `,
      [adminId]
    )

    if (!rows?.length) {
      return res.status(401).json({ ok: false, message: "Unauthorized" })
    }

    const admin = rows[0]
    if (!admin.is_active) {
      return res.status(403).json({ ok: false, message: "Account is disabled" })
    }

    // password_hash 절대 반환 금지
    return res.json({
      ok: true,
      data: {
        admin: {
          id: admin.id,
          tenantId: admin.tenant_id,
          username: admin.username,
          name: admin.name,
          nickname: admin.nickname,
          role: admin.role,
          affinity_percent: admin.affinity_percent,
          points_balance: admin.points_balance,
          last_login_at: admin.last_login_at,
          created_at: admin.created_at,
          updated_at: admin.updated_at,
        },
      },
    })
  } catch (err) {
    console.error("ME Error:", err)
    return res.status(500).json({ ok: false, message: "Server error" })
  }
}