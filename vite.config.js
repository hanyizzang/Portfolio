import { defineConfig } from 'vite';

export default defineConfig({
  base: '/Portfolio/',
  test: { include: ['tests/unit/**/*.test.js'] },
});
