import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiPort = process.env.API_PORT || env.API_PORT || 3001
  const database = resolve(process.env.EAT_DB || env.EAT_DB || 'data/eat-bet.sqlite')
  return {
    build: { rollupOptions: { input: { lobby: resolve("index.html"), artwork: resolve("cover-art/index.html") } } },
    server: {
      host: '0.0.0.0',
      fs: {
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/data/**', '**/*.sqlite*',
          '**/*.db*', '**/server/**', database, database+'-wal', database+'-shm']
      },
      proxy: {
        '/api': { target: 'http://127.0.0.1:' + apiPort, changeOrigin: false },
        '/ws': { target: 'ws://127.0.0.1:' + apiPort, changeOrigin: false, ws: true }
      }
    },
    plugins: [{
      name: 'offline-shell-version',
      apply: 'build',
      writeBundle(output,bundle) {
        const path = resolve(output.dir,'sw.js')
        const worker = readFileSync(path,'utf8')
        const version = createHash('sha256').update(worker).update(Object.keys(bundle).sort().join('\n')).digest('hex').slice(0,16)
        writeFileSync(path,worker.replace('eat-arcade-shell-v1','eat-arcade-shell-'+version))
      }
    }]
  }
})
