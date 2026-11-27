import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';

/** Base path is configurable for GitHub Pages (e.g. BASE_PATH=/omubala-studio/). */
function normaliseBase(raw: string | undefined): string {
  if (!raw || raw === '/') return '/';
  return `/${raw.replace(/^\/+|\/+$/g, '')}/`;
}
const base = normaliseBase(process.env.BASE_PATH);

export const THEME_COLOR = '#0b0818';

export const manifest = {
  name: 'Omubala Studio',
  short_name: 'Omubala',
  description: 'Play, learn and record traditional Ugandan instruments, offline.',
  display: 'standalone' as const,
  start_url: base,
  scope: base,
  background_color: THEME_COLOR,
  theme_color: THEME_COLOR,
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};

export default defineConfig({
  base,
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest,
      workbox: {
        // Precache the app shell and every lazy chunk (incl. the 3D Stage) so the app works offline.
        // glb/txt: Dancer_Assets and their licence. No manualChunks: Stage code and three.js stay one lazy chunk.
        globPatterns: ['**/*.{js,css,html,svg,png,json,webmanifest,glb,txt}'],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
});
