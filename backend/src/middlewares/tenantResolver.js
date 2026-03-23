// backend/src/middlewares/tenantResolver.js
import { pool } from "../config/db.js"

function extractHost(req) {
  const xfHost = req.headers["x-forwarded-host"]
  const host = (xfHost || req.headers.host || "").toString().toLowerCase().trim()
  return host.split(",")[0].split(":")[0]
}

export async function tenantResolver(req, res, next) {
  try {
    const host = extractHost(req)
    if (!host) {
      // 호스트가 없는 경우, 슈퍼어드민 검증을 위해 null로 설정하고 통과
      req.tenant = null
      req.tenantId = null
      return next()
    }

    const [rows] = await pool.query(
      `SELECT t.id AS tenant_id, t.code, t.name
       FROM tenant_domains d
       JOIN tenants t ON t.id = d.tenant_id
       WHERE d.domain = ? AND d.is_active = 1 AND t.is_active = 1
       LIMIT 1`,
      [host]
    )

    if (rows.length === 0) {
      // 테넌트를 찾지 못해도 슈퍼어드민일 수 있으므로 일단 통과시킴
      // authMiddleware에서 SUPER_ADMIN이 아니면 tenantId를 요구하므로 거기서 걸러짐
      req.tenant = null
      req.tenantId = null
      return next()
    }

    req.tenant = rows[0]
    req.tenantId = rows[0].tenant_id
    next()
  } catch (err) {
    next(err)
  }
}
