// src/middlewares/auth.middleware.js
import jwt from "jsonwebtoken";

function getTokenFromRequest(req) {
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) return auth.slice(7).trim();

  const cookieName = process.env.COOKIE_NAME || "access_token";
  if (req.cookies?.[cookieName]) return req.cookies[cookieName];

  return null;
}

export function authMiddleware(req, res, next) {
  console.log('[DEBUG] authMiddleware started for path:', req.originalUrl);
  const debug = process.env.DEBUG_AUTH === "true";

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      if (debug) console.error("[AUTH] JWT_SECRET missing");
      return res.status(500).json({ ok: false, message: "Server misconfigured" });
    }

    const token = getTokenFromRequest(req);
    if (!token) {
      if (debug) console.warn("[AUTH] Missing token", { path: req.originalUrl });
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }

    const payload = jwt.verify(token, secret);

    // ✅ 핵심: payload.id 또는 payload.adminId 둘 중 하나로 통일
    const id = payload?.id ?? payload?.adminId;

    if (!id || payload?.type !== "admin") {
      if (debug) console.warn("[AUTH] Invalid payload", { payload });
      return res.status(401).json({ ok: false, message: "Unauthorized" });
    }

    // ✅ 컨트롤러들이 req.user.id를 쓰니까 id를 보장해줌
    req.user = { ...payload, id };

    // ✅ 글로벌 슈퍼어드민인지 확인하여 플래그 설정
    // tenantId가 null인 SUPER_ADMIN을 글로벌 관리자로 간주
    if (req.user.role === "SUPER_ADMIN" && req.user.tenantId === null) {
      req.isGlobalAdmin = true;
    } else {
      req.isGlobalAdmin = false;
    }

    // ✅ 4-1. 테넌트 일치 체크 (SUPER_ADMIN 제외)
    if (req.user.role !== "SUPER_ADMIN") {
      if (req.user.tenantId !== req.tenantId) {
        if (debug) console.warn("[AUTH] Tenant mismatch", { tokenTenant: req.user.tenantId, reqTenant: req.tenantId });
        return res.status(403).json({ ok: false, message: "Tenant mismatch" });
      }
    }

    if (debug) {
      console.log("[AUTH] OK", { id: req.user.id, role: req.user.role, path: req.originalUrl });
    }

    next();
  } catch (err) {
    if (debug) console.error("[AUTH] Verify failed", { error: err?.message });
    return res.status(401).json({ ok: false, message: "Invalid token" });
  }
}