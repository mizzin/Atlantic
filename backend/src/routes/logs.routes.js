import { Router } from "express"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { getAdminLoginLogs } from "../controllers/logs.controller.js"

const router = Router()

router.get("/", authMiddleware, getAdminLoginLogs)

export default router
