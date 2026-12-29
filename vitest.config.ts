import { defineConfig } from "vitest/config";

// The tests in test/, each running many of the engine's commands: a limit far over vitest's 5 s, which the longest pass only when the others run beside them.
export default defineConfig({
    test: { include: ["test/**/*.test.ts"], testTimeout: 120_000, hookTimeout: 120_000 },
});
