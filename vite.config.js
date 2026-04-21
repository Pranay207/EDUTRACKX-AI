import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) {
            return undefined;
          }

          if (id.includes("@radix-ui") || id.includes("lucide-react") || id.includes("vaul") || id.includes("cmdk")) {
            return "ui-vendor";
          }

          if (id.includes("@supabase") || id.includes("@tanstack")) {
            return "data-vendor";
          }

          if (id.includes("recharts")) {
            return "charts-vendor";
          }

          if (id.includes("framer-motion") || id.includes("canvas-confetti")) {
            return "motion-vendor";
          }

          if (id.includes("react-hook-form") || id.includes("@hookform") || id.includes("zod")) {
            return "forms-vendor";
          }

          if (
            id.includes("html2canvas") ||
            id.includes("jspdf") ||
            id.includes("react-markdown") ||
            id.includes("react-quill")
          ) {
            return "content-vendor";
          }

          if (id.includes("date-fns") || id.includes("moment") || id.includes("lodash")) {
            return "utils-vendor";
          }

          return "vendor";
        },
      },
    },
  },
  server: {
    proxy: {
      "/api/ai": {
        target: "http://localhost:8787",
        changeOrigin: true,
      },
      "/api/payments": {
        target: "http://localhost:8787",
        changeOrigin: true,
      },
      "/api/integrations": {
        target: "http://localhost:8787",
        changeOrigin: true,
      },
      "/api/live-classes": {
        target: "http://localhost:8787",
        changeOrigin: true,
      },
    },
  },
});
