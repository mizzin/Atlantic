import { fileURLToPath, URL } from "node:url"
import { defineConfig } from "vite"
import vue from "@vitejs/plugin-vue"

export default defineConfig({
  plugins: [vue()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
    allowedHosts: ["a.lvh.me", "b.lvh.me", "c.lvh.me", "d.lvh.me"],

    proxy: {
      "/api": {
        target: "http://127.0.0.1:3001",
        changeOrigin: false, // 중요: Host 헤더를 a.lvh.me로 유지
        rewrite: (path) => path.replace(/^\/api/, ""), // /api 제거해서 백엔드로 전달
      },
    },
  },
})
