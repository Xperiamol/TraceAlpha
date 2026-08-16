import { defineConfig } from "vitest/config";
import path from "node:path";

/**
 * Unit tests live exclusively in ./tests (never colocated with app code),
 * mirroring the project convention of separating test code from logic.
 */
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, ".") },
  },
});
