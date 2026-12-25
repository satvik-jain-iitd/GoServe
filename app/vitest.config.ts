import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "node:test": resolve(import.meta.dirname, "tests/nodeTest.ts") } },   // only src/brain asks for it
  test: {
    include: ["tests/unit/**/*.test.ts", "src/brain/**/*.test.ts"],
    environment: "node",
  },
});
