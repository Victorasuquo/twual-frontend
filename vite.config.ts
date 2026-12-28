import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // A production bundle without an API address would silently call 127.0.0.1 from users' phones.
  if (command === 'build' && mode === 'production' && !env.VITE_API_URL) {
    throw new Error('VITE_API_URL is required for production builds (e.g. https://api.twual.com/api/v1)')
  }
  return { plugins: [react()] }
})
