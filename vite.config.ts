import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base: works on GitHub Pages under any repo name.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1400 },
})
