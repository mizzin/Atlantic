import express from "express"
import cors from "cors"
import cookieParser from "cookie-parser"

import adminRoutes from "./routes/admin.routes.js"
import authRoutes from "./routes/auth.routes.js"
import statsRoutes from "./routes/stats.routes.js"
import pointsRoutes from "./routes/points.routes.js"
import logsRoutes from "./routes/logs.routes.js"
import { tenantResolver } from "./middlewares/tenantResolver.js"


const app = express()


app.set("trust proxy", 1) // Nginx/프록시 환경이면 권장

// [수정] 로컬 테스트(lvh.me) 및 개발 환경 호환을 위한 CORS 설정
const allowedOrigins = [
  process.env.CORS_ORIGIN,
  "http://a.lvh.me:5173",
  "http://b.lvh.me:5173",
  "http://c.lvh.me:5173",
  "http://d.lvh.me:5173",
  "https://oceanmeadowplain.com",
  "https://pacificgrasshorizon.com",
  "https://vintageapplehue.com",
  "https://yellowelephantpocket.com",
  "https://www.oceanmeadowplain.com",
  "https://www.pacificgrasshorizon.com",
  "https://www.vintageapplehue.com",
  "https://www.yellowelephantpocket.com",
]

app.use(cors({
  origin: (origin, callback) => {
    // origin이 없거나(서버 간 통신), 허용 리스트에 있거나, localhost 계열이면 허용
    if (!origin || allowedOrigins.includes(origin) || origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1")) {
      return callback(null, true)
    }
    callback(new Error("Not allowed by CORS"))
  },
  credentials: true
}))

app.use(express.json())
app.use(cookieParser())
app.use(tenantResolver)

const apiRouter = express.Router()
apiRouter.use("/admin/auth", authRoutes)
apiRouter.use("/auth", authRoutes)
apiRouter.use("/admin/users", adminRoutes)
apiRouter.use("/admin/stats", statsRoutes)
apiRouter.use("/admin/points", pointsRoutes)
apiRouter.use("/admin/logs", logsRoutes)

// [수정] /api 프리픽스가 붙은 요청과 붙지 않은 요청 모두 처리
app.use("/api", apiRouter)
app.use(apiRouter)


app.get("/health", (req, res) => res.json({ ok: true }))

// [추가] 루트 접속 시 안내 메시지 (Cannot GET / 방지)
app.get("/", (req, res) => {
  res.send(`Admin API Server Running. Tenant: ${req.headers.host}`)
})

// [DEBUG] 운영 환경 테넌트 판별 검증용 (배포 후 확인하고 필요 시 주석 처리/삭제)
app.get("/health/tenant", (req, res) => {
  res.json({
    host: req.headers.host,
    x_forwarded_host: req.headers["x-forwarded-host"],
    tenant: req.tenant || null,
    tenantId: req.tenantId || null,
  })
})

app.use((err, req, res, next) => {
  console.error("[ERROR]", {
    path: req.originalUrl,
    method: req.method,
    message: err?.message,
    stack: err?.stack,
  })
  res.status(500).json({ ok: false, message: "Server error" })
})

export default app
