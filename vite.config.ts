import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// On GitHub Pages the site lives under /secure-chat-messenger/; locally it's at /.
export default defineConfig({
  base: process.env.PAGES_BASE ?? '/',
  plugins: [react()],
})
