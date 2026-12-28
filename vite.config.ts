import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // A production bundle without an API address would silently call 127.0.0.1 from users' phones.
  if (command === 'build' && mode === 'production' && !env.VITE_API_URL) {
    throw new Error('VITE_API_URL is required for production builds (e.g. https://api.twual.com/api/v1)')
  }
  const apiOrigin = new URL(env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1').origin
  const brandGreen = '#184d38'; const paper = '#f3efe5'

  return {
    plugins: [
      react(),
      VitePWA({
        strategies: 'generateSW',
        registerType: 'prompt',
        injectRegister: false, // registered from src/landing/PwaPrompts.tsx via virtual:pwa-register
        includeAssets: [],
        includeManifestIcons: false, // the globPatterns below already precache them
        manifest: {
          id: '/app',
          name: 'Twual',
          short_name: 'Twual',
          description: 'Your personalised feed of scholarships, jobs, fellowships, grants and internships you can actually win.',
          start_url: '/app',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait',
          background_color: paper,
          theme_color: brandGreen,
          lang: 'en-NG',
          categories: ['education', 'productivity'],
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          shortcuts: [
            { name: 'The Line', short_name: 'Line', url: '/app', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
            { name: 'Reels', url: '/reels', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
            { name: 'Locker', url: '/app/locker', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,ico,woff2}', 'icons/*.png', 'apple-touch-icon.png'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          runtimeCaching: [
            // Never cache the API: responses are per-user and authenticated. (Patterns are serialised into sw.js,
            // so they must be RegExps or closure-free functions.)
            { urlPattern: new RegExp(`^${escape(apiOrigin)}/`), handler: 'NetworkOnly' },
            { urlPattern: /\/api\//, handler: 'NetworkOnly' },
            // YouTube players and thumbnails are left to the browser.
            { urlPattern: /^https:\/\/([a-z0-9-]+\.)*(youtube|youtube-nocookie|ytimg|googlevideo)\.com\//, handler: 'NetworkOnly' },
            { urlPattern: ({ request }) => request.destination === 'image', handler: 'CacheFirst', options: { cacheName: 'twual-images', expiration: { maxEntries: 120, maxAgeSeconds: 30 * 24 * 60 * 60, purgeOnQuotaError: true }, cacheableResponse: { statuses: [0, 200] } } },
          ],
        },
        devOptions: { enabled: false },
      }),
    ],
  }
})
