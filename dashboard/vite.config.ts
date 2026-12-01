import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // `npm run dev` in relay/ serves the API on 8787
    proxy: { '/api': 'http://localhost:8787' },
  },
})
