/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  server: { port: 8080 },
  build: {
    rollupOptions: {
      // The Londis site plus the Western Local and NRP Agro sites (served on their own web addresses by the Worker)
      input: {
        main: path.resolve(__dirname, "index.html"),
        western: path.resolve(__dirname, "sites/western/index.html"),
        nrp: path.resolve(__dirname, "sites/nrp/index.html"),
      },
    },
  },
  test: { environment: "node", env: { TZ: "Europe/London" } },
});
