import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    clearMocks: true,
    globals: true,
    // Prisma di-mock di semua tes; alamat ini tidak pernah dihubungi.
    env: { DATABASE_URL: "postgresql://test:test@127.0.0.1:1/test" },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
