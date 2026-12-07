import path from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { chunkSizeWarningLimit: 1200 },
  // In development, /api goes to the local server, so VITE_API_URL can stay empty
  server: { proxy: { '/api': 'http://localhost:4000' } },
  resolve: {
    alias: { '@': path.resolve(dirname, './src') },
  },
})
