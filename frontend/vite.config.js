import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { defineConfig, loadEnv } from 'vite'

const backendEnvDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../backend')

export default defineConfig(({ mode }) => {
  const { PORT: backendPort = '4000' } = loadEnv(mode, backendEnvDirectory, 'PORT')

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': `http://127.0.0.1:${backendPort}`,
      },
    },
  }
})
