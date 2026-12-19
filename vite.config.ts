import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages serves the app from https://<user>.github.io/trip-passport/
export default defineConfig({
  base: '/trip-passport/',
  plugins: [react()],
})
