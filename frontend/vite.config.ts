import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// In dev, Vite serves the UI on :5173 and proxies the API to the Express backend.
const backend = process.env.VITE_BACKEND_URL ?? "http://localhost:3001";

export default defineConfig({
  plugins: [react()],
  define: { global: "globalThis" },
  server: {
    port: 5173,
    proxy: { "/api": backend, "/metadata": backend },
  },
});
