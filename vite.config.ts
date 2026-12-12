import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths, so the built app works when hosted as an artifact.
  base: './',
  server: { port: 5175, strictPort: true },
});
