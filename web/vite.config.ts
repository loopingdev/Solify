import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  publicDir: false,
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    outDir: path.resolve(__dirname, "../public"),
    emptyOutDir: false,
    assetsDir: "assets",
  },
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:4200",
      "/pay": "http://localhost:4200",
      "/demo": "http://localhost:4200",
      "/embed.js": "http://localhost:4200",
      "/coingecko-logo.png": "http://localhost:4200",
      "/favicon.svg": "http://localhost:4200",
      "/wallets": "http://localhost:4200",
    },
  },
});
