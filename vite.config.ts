import { defineConfig } from 'vite';
// base './' keeps every asset path relative, so the build works from a
// GitHub Pages project subpath (user.github.io/repo/) as well as a root domain.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 2000, sourcemap: true } });
