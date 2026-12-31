import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  const base = env.VITE_BASE || '/hafezi-mushaf/';

  return {
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      devOptions: {
        enabled: false,
      },
      includeAssets: [
        'fonts/indopak-nastaleeq.woff2',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/apple-touch-icon.png',
        'assets/mushaf/*.webp',
        'assets/mushaf/ayah-rosette.svg',
      ],
      manifest: {
        name: 'হাফেজী মুসহাফ — ১৫ লাইন ইন্দোপাক',
        short_name: 'হাফেজী মুসহাফ',
        description: '১৫ লাইনের ইন্দো-পাক হাফেজি কুরআন, মুতাশাবিহাত, তারাবীহ ও তাফসির কম্প্যানিয়ন',
        lang: 'bn',
        theme_color: '#0F5C7A',
        background_color: '#F8FAFC',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        // Precache app shell, fonts, WebP ornaments, and icons ONLY (excludes ~32MB raw fallback PNGs & data chunks)
        globPatterns: ['**/*.{js,css,html,woff2,svg}'],
        globIgnores: ['**/data/**', '**/assets/mushaf/*.png'],
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            // External CDN study APIs (translations & tafsirs) — matched BEFORE local data rule
            urlPattern: /^https:\/\/(?:cdn\.jsdelivr\.net|raw\.githubusercontent\.com)\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'study-cdn-cache-v1',
              expiration: {
                maxEntries: 400,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // Quranpedia v2 study API (Gharib, I'rab, Qira'at, Reflections)
            urlPattern: /^https:\/\/api\.quranpedia\.net\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'quranpedia-api-cache-v1',
              networkTimeoutSeconds: 6,
              expiration: {
                maxEntries: 300,
                maxAgeSeconds: 60 * 60 * 24 * 60,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // Google Fonts (Amiri & Noto Sans Bengali)
            urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-cache-v1',
              expiration: {
                maxEntries: 40,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // Local 610-page Mushaf & 30-Para Mutashabihat JSON / GZ / DB chunks
            urlPattern: /\/data\/|\.(?:json|json\.gz|db)(?:\?.*)?$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'mushaf-offline-data-v1',
              expiration: {
                maxEntries: 120,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            // WebP ornaments (already fast & tiny ~148 KB total)
            urlPattern: /\/assets\/mushaf\/.*\.webp(?:\?.*)?$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'mushaf-ornaments-webp-v1',
              expiration: {
                maxEntries: 24,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
  server: {
    headers: {
      'Cache-Control': 'no-store',
    },
  },
  };
});
