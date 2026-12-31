import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
// @ts-ignore plain JS module shared with Cloudflare
import { explain } from './server/explain.js'
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '')
  return {
    base: './',
    plugins: [react(), {
      name: 'ai-route',
      configureServer(server) {
        server.middlewares.use('/api/explain', (req, res) => {
          let body = ''
          req.on('data', d => body += d)
          req.on('end', async () => {
            const out = await explain(JSON.parse(body || '{}'), env).catch(() => ({}))
            res.setHeader('content-type', 'application/json')
            res.end(JSON.stringify(out))
          })
        })
      },
    }],
  }
})
