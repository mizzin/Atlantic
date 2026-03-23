import { dbQuery } from "../config/db.js"
import { ROLES } from "../config/roles.js"

function toIntSafe(value, fallback) {
  const n = Number.parseInt(value, 10)
  return Number.isFinite(n) ? n : fallback
}

export async function getPointHistory(req, res) {
  const currentAdmin = req.user

  // ✅ SUPER_ADMIN만 조회 가능
  if (!currentAdmin || currentAdmin.role !== ROLES.SUPER_ADMIN) {
    return res.status(403).json({ message: "접근 권한이 없습니다." })
  }

  const page = toIntSafe(req.query.page, 1)
  const pageSize = toIntSafe(req.query.pageSize, 10)
  const offset = (Math.max(page, 1) - 1) * Math.max(pageSize, 1)

  const keyword = req.query.keyword ? String(req.query.keyword).trim() : ""
  const type = req.query.type ? String(req.query.type).trim() : ""

  try {
    const whereClauses = ["n.points_delta != 0"]
    const params = []

    if (keyword) {
      whereClauses.push(
        `(actor.username LIKE ? OR actor.name LIKE ? OR target.username LIKE ? OR target.name LIKE ?)`
      )
      const searchTerm = `%${keyword}%`
      params.push(searchTerm, searchTerm, searchTerm, searchTerm)
    }

    if (type === "GIVE") {
      whereClauses.push(`n.points_delta > 0`)
    } else if (type === "TAKE") {
      whereClauses.push(`n.points_delta < 0`)
    }

    const fromJoinSql = `
      FROM admin_notes n
      LEFT JOIN admins actor ON n.author_admin_id = actor.id
      LEFT JOIN admins target ON n.admin_id = target.id
    `
    const whereSql = `WHERE ${whereClauses.join(" AND ")}`

    // 1) total count
    const countRows = await dbQuery(
      `SELECT COUNT(n.id) AS total ${fromJoinSql} ${whereSql}`,
      params
    )
    const total = Number(countRows?.[0]?.total ?? 0)

    // 2) items
    const items = await dbQuery(
      `
      SELECT
        n.id,
        n.created_at AS createdAt,
        ABS(n.points_delta) AS amount,
        n.new_points AS targetBalance,
        IF(n.points_delta > 0, 'GIVE', 'TAKE') AS type,
        actor.name AS actorName,
        actor.username AS actorUsername,
        target.name AS targetName,
        target.username AS targetUsername
      ${fromJoinSql}
      ${whereSql}
      ORDER BY n.created_at DESC
      LIMIT ? OFFSET ?
      `,
      [...params, Math.max(pageSize, 1), Math.max(offset, 0)]
    )

    return res.json({ items, total })
  } catch (err) {
    console.error("getPointHistory error:", err)
    return res.status(500).json({ message: "Server error" })
  }
}
