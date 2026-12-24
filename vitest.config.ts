import { defineConfig } from "vitest/config";

// Reads the "@/" import path from tsconfig.json.
export default defineConfig({ resolve: { tsconfigPaths: true } });
