import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

/**
 * Base path.
 * The app uses hash-based routing, so a relative base ('./') works on a custom
 * domain, on https://<user>.github.io/<repo>/ and inside a future Electron/Tauri
 * shell (file://). Override with VITE_BASE_PATH if you need an absolute base.
 */
const base = process.env.VITE_BASE_PATH || './'

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registered in src/main.tsx (skipped inside the desktop app)
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Cookflow Studio',
        short_name: 'Cookflow',
        description: 'Personal creative studio for food content creators.',
        theme_color: '#F7F5F0',
        background_color: '#F7F5F0',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,woff,woff2}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: 'index.html',
        // a new release takes over right away instead of waiting for every tab to close
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
})
