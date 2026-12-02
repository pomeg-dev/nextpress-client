import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Only the package's own tests; `.refs/` symlinks to consumer checkouts.
    include: ["test/**/*.test.ts"],
  },
});
