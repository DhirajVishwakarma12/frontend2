import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { defineConfig, loadEnv } from 'vite'

const backendEnvDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../backend')
const frontendEnvDirectory = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig(({ mode }) => {
  const { PORT: backendPort = '4000' } = loadEnv(mode, backendEnvDirectory, 'PORT')
  const { VITE_API_PROXY_TARGET: apiProxyTarget } = loadEnv(mode, frontendEnvDirectory, 'VITE_')
  const apiProxy = apiProxyTarget
    ? {
        target: apiProxyTarget,
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest) => proxyRequest.removeHeader('origin'))
        },
      }
    : `http://127.0.0.1:${backendPort}`

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': apiProxy,
      },
    },
  }
})
