// src/middlewares/requireRole.js
import { ROLE_LEVEL } from "../config/roles.js"
import { ROLES } from "../config/roles.js" // SUPER_ADMIN 상수 사용하려면 import

/**
 * 사용 예:
 * 1) 레벨 기반(기존)
 *    requireRole(ROLES.ADMIN)  // SUPER_ADMIN + ADMIN 통과
 *
 * 2) allowRoles 옵션 기반
 *    requireRole(null, { allowRoles: [ROLES.ADMIN, ROLES.VIEWER] })
 *
 * 3) 배열을 첫 인자로 주는 간편형(너가 지금 라우터에서 쓰는 방식)
 *    requireRole([ROLES.ADMIN, ROLES.VIEWER])
 *
 * 옵션:
 * - allowSuper: boolean (default true)
 *    true  -> SUPER_ADMIN은 항상 통과
 *    false -> allowRoles/레벨 체크에 따라 결정
 */
export function requireRole(minRoleOrRoles, options = {}) {
  const {
    allowRoles = null,
    allowSuper = true,
  } = options

  // ✅ 1) 첫 인자가 배열이면 allowRoles로 해석
  const normalizedAllowRoles =
    Array.isArray(minRoleOrRoles) ? minRoleOrRoles : allowRoles

  // ✅ 2) 첫 인자가 문자열이면 레벨 기반 minRole로 해석
  const minRole =
    typeof minRoleOrRoles === "string" ? minRoleOrRoles : null

  return (req, res, next) => {
    const userRole = req.user?.role
    if (!userRole) {
      return res.status(401).json({ ok: false, message: "Unauthorized" })
    }

    // ✅ SUPER_ADMIN 우선 통과(정책상 기본)
    if (allowSuper && userRole === ROLES.SUPER_ADMIN) {
      return next()
    }

    // ✅ allowRoles가 있으면 목록 기반 허용
    if (Array.isArray(normalizedAllowRoles)) {
      if (!normalizedAllowRoles.includes(userRole)) {
        return res.status(403).json({ ok: false, message: "Forbidden" })
      }
      return next()
    }

    // ✅ minRole(레벨 기반)가 없으면 정책 설정 오류
    if (!minRole) {
      return res.status(500).json({
        ok: false,
        message: "Role policy is not configured",
      })
    }

    const userLevel = ROLE_LEVEL[userRole]
    const minLevel = ROLE_LEVEL[minRole]

    if (!userLevel || !minLevel) {
      return res.status(403).json({ ok: false, message: "Forbidden" })
    }

    // 숫자가 낮을수록 높은 권한
    // 예: SUPER_ADMIN(1)은 ADMIN(2) 이상 조건을 통과
    if (userLevel > minLevel) {
      return res.status(403).json({ ok: false, message: "Forbidden" })
    }

    return next()
    
  }

}
