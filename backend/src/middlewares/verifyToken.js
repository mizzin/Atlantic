// backend/src/middlewares/verifyToken.js
import jwt from "jsonwebtoken"

export function verifyToken(req, res, next) {
  try {
    const auth = req.headers.authorization || ""
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : null

    if (!token) {
      return res.status(401).json({ ok: false, message: "Unauthorized" })
    }

    const secret = process.env.JWT_SECRET
    if (!secret) {
      console.error("[verifyToken] Missing JWT_SECRET")
      return res.status(500).json({ ok: false, message: "Server misconfigured" })
    }

    const decoded = jwt.verify(token, secret)
    req.user = decoded // { adminId, role, name, username, type ... }
    return next()
  } catch (err) {
    return res.status(401).json({ ok: false, message: "Unauthorized" })
  }
}
