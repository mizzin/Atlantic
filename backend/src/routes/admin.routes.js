// src/routes/admin.routes.js
import { Router } from "express"
import { body } from "express-validator"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { requireRole } from "../middlewares/requireRole.js"
import { ROLES } from "../config/roles.js"

import {
  listAdmins,
  createAdmin,
  getAdminById,
  deleteAdmin,
  checkUsername,
  updateAdminStatus,
  updateAdminAffinity,
  resetAdminPassword,
  adjustPoints,
  getAdminMemos,
  addAdminMemo,
  deleteAdminMemo,
  getTenants, // 있으면 추가
  updateAdminAffiliation,
} from "../controllers/admin.controller.js"

const router = Router()

// 로그인한 관리자만 아래 라우트 접근
router.use(authMiddleware)

// 테넌트 목록: SUPER_ADMIN만
router.get("/tenants", requireRole(ROLES.SUPER_ADMIN), getTenants)

// 아이디 중복검사: ADMIN 이상(= SUPER_ADMIN 포함)
router.post(
  "/check-username",
  [body("username").trim().notEmpty().isLength({ min: 2, max: 50 })],
  requireRole(ROLES.ADMIN),
  checkUsername
)

// 목록/생성: VIEWER도 접근 가능 (스코프는 컨트롤러에서 제한)
router.get("/", requireRole(ROLES.VIEWER), listAdmins)
router.post("/", requireRole(ROLES.VIEWER), createAdmin)

// 상세조회: VIEWER도 접근 가능 (스코프는 컨트롤러에서 제한)
router.get("/:id", requireRole(ROLES.VIEWER), getAdminById)

// 메모: VIEWER도 가능 (정책상 막고 싶으면 ROLES.ADMIN으로 바꾸면 됨)
router.get("/:id/memos", requireRole(ROLES.VIEWER), getAdminMemos)
router.post("/:id/memos", requireRole(ROLES.VIEWER), addAdminMemo)
router.delete("/:id/memos/:memoId", requireRole(ROLES.SUPER_ADMIN), deleteAdminMemo)

// 삭제/상태/권한성 작업은 ADMIN 이상(= SUPER_ADMIN 포함)
router.delete("/:id", requireRole(ROLES.ADMIN), deleteAdmin)
router.patch("/:id/status", requireRole(ROLES.ADMIN), updateAdminStatus)
router.patch("/:id/affinity", requireRole(ROLES.ADMIN), updateAdminAffinity)
router.patch("/:id/password", requireRole(ROLES.ADMIN), resetAdminPassword)

// 소속 변경: SUPER_ADMIN만 가능
router.patch("/:id/affiliation", requireRole(ROLES.SUPER_ADMIN), updateAdminAffiliation)

// 포인트: VIEWER도 가능 (스코프/상대 role 제한은 컨트롤러에서)
router.post("/:id/points", requireRole(ROLES.VIEWER), adjustPoints)

export default router
