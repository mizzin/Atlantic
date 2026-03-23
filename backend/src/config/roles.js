// src/config/roles.js
export const ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  ADMIN: "ADMIN",
  VIEWER: "VIEWER",
}

export const ROLE_LEVEL = {
  SUPER_ADMIN: 1,
  ADMIN: 2,
  VIEWER: 3,
}

// UI 표시/로그용 (원하면 한글로 바꿔도 됨)
export const ROLE_NAMES = {
  [ROLES.SUPER_ADMIN]: "본사",
  [ROLES.ADMIN]: "부본사",
  [ROLES.VIEWER]: "총판",
}
