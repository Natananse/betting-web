import { spawn } from 'node:child_process'
const env = { ...process.env, PORT: process.env.API_PORT || '3001', NODE_ENV: 'development' }
const children = [
  spawn(process.execPath, ['--watch', '--env-file-if-exists=.env', 'server/main.mjs'], {
    env,
    stdio: 'inherit',
  }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js', ...process.argv.slice(2)], {
    stdio: 'inherit',
  }),
]
let closing = false
function close(code) {
  if (closing) return
  closing = true
  children.forEach((p) => p.kill('SIGTERM'))
  process.exitCode = code
}
children.forEach((p) => p.on('exit', (code) => close(code ?? 0)))
process.on('SIGTERM', () => close(0))
process.on('SIGINT', () => close(0))
