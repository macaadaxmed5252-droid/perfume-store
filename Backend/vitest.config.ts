import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { globalSetup: './tests/global.ts', testTimeout: 20_000, hookTimeout: 40_000, maxWorkers: 4 } });
