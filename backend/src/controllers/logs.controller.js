import { dbQuery } from "../config/db.js"
import { ROLES } from "../config/roles.js"

function toIntSafe(value, fallback) {
  const n = Number.parseInt(value, 10)
  return Number.isFinite(n) ? n : fallback
}

function normalizeRange(range) {
  const r = String(range || "7d").trim()
  if (["7d", "30d", "90d", "all"].includes(r)) return r
  return "7d"
}

function normalizeIsSuccess(v) {
  // 프론트에서 success / fail 같은 값 들어오는 형태 기준
  if (!v) return null
  const s = String(v).trim().toLowerCase()
  if (s === "success") return 1
  if (s === "fail" || s === "failure") return 0
  return null
}

export async function getAdminLoginLogs(req, res) {
  const currentAdmin = req.user
  if (!currentAdmin) {
    return res.status(401).json({ message: "Unauthorized" })
  }

  // ✅ 권장: SUPER_ADMIN만 조회 가능
  if (currentAdmin.role !== ROLES.SUPER_ADMIN) {
    return res.status(403).json({ message: "접근 권한이 없습니다." })
  }

  const page = Math.max(toIntSafe(req.query.page, 1), 1)
  const pageSize = Math.min(Math.max(toIntSafe(req.query.pageSize, 20), 1), 100)
  const offset = (page - 1) * pageSize

  const keyword = req.query.keyword ? String(req.query.keyword).trim() : ""
  const isSuccess = normalizeIsSuccess(req.query.isSuccess)
  const range = normalizeRange(req.query.range)

  try {
    const whereClauses = []
    const params = []

    // 1) 키워드
    if (keyword) {
      whereClauses.push(`(l.username LIKE ? OR a.name LIKE ?)`)
      const searchTerm = `%${keyword}%`
      params.push(searchTerm, searchTerm)
    }

    // 2) 성공 여부
    if (isSuccess !== null) {
      whereClauses.push(`l.is_success = ?`)
      params.push(isSuccess)
    }

    // 3) 기간
    if (range !== "all") {
      let interval = "7 DAY"
      if (range === "30d") interval = "30 DAY"
      if (range === "90d") interval = "90 DAY"
      // interval은 상수 문자열로만(케이스문) 결정 -> SQL Injection 방지
      whereClauses.push(`l.login_at >= DATE_SUB(NOW(), INTERVAL ${interval})`)
    }

    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(" AND ")}` : ""
    const fromJoinSql = `FROM admin_login_logs l LEFT JOIN admins a ON l.admin_id = a.id`

    // total
    const countRows = await dbQuery(
      `SELECT COUNT(l.id) AS total ${fromJoinSql} ${whereSql}`,
      params
    )
    const total = Number(countRows?.[0]?.total ?? 0)

    // items
    const items = await dbQuery(
      `
      SELECT
        l.id,
        l.login_at AS loginAt,
        l.username,
        a.name,
        l.ip_address AS ipAddress,
        l.is_success AS isSuccess,
        l.failure_reason AS failureReason,
        l.user_agent AS userAgent
      ${fromJoinSql}
      ${whereSql}
      ORDER BY l.login_at DESC
      LIMIT ? OFFSET ?
      `,
      [...params, pageSize, offset]
    )

    return res.json({ items, total })
  } catch (err) {
    console.error("getAdminLoginLogs error:", err)
    return res.status(500).json({ message: "Server error" })
  }
}
