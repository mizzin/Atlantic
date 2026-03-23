import { Router } from "express"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { getPointHistory } from "../controllers/points.controller.js"

const router = Router()

router.get("/history", authMiddleware, getPointHistory)

export default router
