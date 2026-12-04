import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const backend = {
  "/health": "http://127.0.0.1:3001",
  "/api": "http://127.0.0.1:3001",
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Truy cập qua tên miền tunnel (vd si.phipham.dev) — Vite chặn host lạ nếu không khai báo
    allowedHosts: ["si.phipham.dev"],
    proxy: backend,
  },
  preview: { allowedHosts: ["si.phipham.dev"], proxy: backend },
});
