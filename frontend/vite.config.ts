import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Optional: proxy if you want to avoid CORS during local dev
    proxy: {
      '/game': {
        target: 'http://127.0.0.1:8787',
        ws: true
      }
    }
  }
})