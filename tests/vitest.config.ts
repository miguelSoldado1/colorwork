import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      { find: "@/env", replacement: fileURLToPath(new URL("../env.ts", import.meta.url)) },
      { find: "@/env.server", replacement: fileURLToPath(new URL("../env.server.ts", import.meta.url)) },
      { find: "@", replacement: fileURLToPath(new URL("../src", import.meta.url)) },
    ],
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
