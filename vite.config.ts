import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // Relative by default so the build works under any GitHub Pages subpath.
  base: process.env.VITE_BASE_PATH ?? './',
  test: { include: ['src/**/*.test.ts'] },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: false,
      injectManifest: { globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,json}'] },
      manifest: {
        // Absolute path, not './': every app on joeking8787.github.io would otherwise share the id
        // https://joeking8787.github.io/, and Windows would install them as one app.
        id: '/travel-hub/',
        name: 'Travel Planner',
        short_name: 'Travel Planner',
        description: 'Offline trip planner that keeps your data on your device.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#0B1120',
        theme_color: '#111827',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        share_target: {
          action: './share-target',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: { files: [{ name: 'screenshots', accept: ['image/*', 'application/pdf'] }] },
        },
      },
    }),
  ],
})
