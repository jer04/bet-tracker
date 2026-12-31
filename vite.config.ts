import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves the app from /bet-tracker/
  base: '/bet-tracker/',
  plugins: [react(), tailwindcss()],
})
