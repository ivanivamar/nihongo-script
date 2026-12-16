import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // Relative paths, so the same build works on Firebase Hosting and inside the Capacitor APK.
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
})
