import { Router } from "express"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { getTotalPoints } from "../controllers/admin.controller.js"

const router = Router()

router.get("/total-points", authMiddleware, getTotalPoints)

export default router
