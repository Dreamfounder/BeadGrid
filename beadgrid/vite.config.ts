import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 8787,
    watch: {
      ignored: ['**/.edge-cdp*/**', '**/*.tmpdir/**', '**/*.tmp'],
    },
  },
})
