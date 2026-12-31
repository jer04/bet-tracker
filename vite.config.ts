import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the app from /bet-tracker/
  base: '/bet-tracker/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // A new version waits until the user taps "Reload", so it never
      // interrupts someone halfway through entering a session.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/bet-tracker/',
        name: 'Bet Tracker',
        short_name: 'Bets',
        description: 'Track money bets with friends.',
        start_url: '/bet-tracker/',
        scope: '/bet-tracker/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#fafafa',
        theme_color: '#16a34a',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          // The chip sits inside the safe zone, so Android can crop it to any shape.
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The whole app is cached for offline use. Requests to GitHub
        // aren't matched by anything here, so sync always hits the network.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        navigateFallback: '/bet-tracker/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
