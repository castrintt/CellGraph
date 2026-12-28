import { defineConfig } from 'vitest/config';
export default defineConfig({
  testTimeout: 60000,
  reporter: ['default'],
  isolate: false,
});