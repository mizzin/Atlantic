import { Router } from "express"
import { body } from "express-validator"
import { login, me } from "../controllers/auth.controller.js"
import { authMiddleware } from "../middlewares/auth.middleware.js"

const router = Router()

router.post(
  "/login",
  [
    body("username").trim().notEmpty(),
    body("password").notEmpty(),
  ],
  login
)

// (선택) 내 정보 확인용
router.get("/me", authMiddleware, me)



export default router
