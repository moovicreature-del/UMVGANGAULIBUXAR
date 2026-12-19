import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const APP_BUILD_ID =
  process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ||
  process.env.BUILD_ID ||
  `umvg-${Date.now()}`;
const APP_BUILT_AT = new Date().toISOString();

function emitVersionJsonPlugin(): Plugin {
  const versionPayload = JSON.stringify({
    buildId: APP_BUILD_ID,
    builtAt: APP_BUILT_AT,
  });

  return {
    name: 'umvg-emit-version-json',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: versionPayload,
      });
    },
    configureServer(server) {
      server.middlewares.use('/version.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
        res.end(versionPayload);
      });
    },
  };
}

export default defineConfig(() => {
  return {
    define: {
      __APP_BUILD_ID__: JSON.stringify(APP_BUILD_ID),
      __APP_BUILT_AT__: JSON.stringify(APP_BUILT_AT),
    },
    plugins: [
      react(),
      tailwindcss(),
      emitVersionJsonPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeManifestIcons: false,
        manifest: {
          id: '/',
          name: 'UCHCH MADHYAMIK VIDYALAYA GANGAULI SIMRI BUXAR',
          short_name: 'UMV Gangauli',
          description:
            'Official School Portal of Uchch Madhyamik Vidyalaya Gangauli, Simri, Buxar (Bihar) — Admissions, ID Cards, Marksheets, Certificates, Notices & Timings.',
          theme_color: '#1E3A8A',
          background_color: '#FBF9F5',
          display: 'standalone',
          display_override: ['standalone', 'minimal-ui'],
          orientation: 'portrait-primary',
          lang: 'hi',
          dir: 'ltr',
          start_url: '/',
          scope: '/',
          prefer_related_applications: false,
          categories: ['education', 'productivity'],
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          skipWaiting: true,
          clientsClaim: true,
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [
            /^\/api\//,
            /^\/__\//,
            /^\/version\.json/,
            /^\/sw\.js/,
            /^\/manifest\.webmanifest/,
          ],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          globPatterns: [
            'index.html',
            'favicon.ico',
            'favicon.png',
            'apple-touch-icon.png',
            'pwa-*.png',
            'assets/*.{js,css,woff,woff2}',
          ],
          globIgnores: ['**/assets/aistudio/**', '**/*.map', 'version.json'],
          runtimeCaching: [
            {
              urlPattern: /\/version\.json(\?.*)?$/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /\/manifest\.webmanifest(\?.*)?$/i,
              handler: 'NetworkFirst',
              options: {
                cacheName: 'manifest-cache',
                networkTimeoutSeconds: 3,
              },
            },
            {
              urlPattern: /\/assets\/aistudio\/.*\.(png|jpg|jpeg|webp|svg)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'school-media-assets',
                expiration: {
                  maxEntries: 40,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
          navigateFallback: 'index.html',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
