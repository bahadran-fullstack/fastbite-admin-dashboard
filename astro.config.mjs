// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// انتشار روی GitHub Pages در مسیر /fastbite-admin-dashboard
export default defineConfig({
  site: 'https://bahadran-fullstack.github.io',
  base: '/fastbite-admin-dashboard',
  output: 'static',
  vite: { // @ts-ignore plugin typing mismatch
    plugins: [tailwindcss()],
  },
});
