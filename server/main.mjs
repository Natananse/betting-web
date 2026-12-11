import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createApp } from './app.mjs'
import { openDatabase } from './wallet.mjs'
process.umask(0o077)
const file = resolve(process.env.EAT_DB || 'data/eat-bet.sqlite')
mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
const service = createApp({ db: openDatabase(file) })
const port = Number(process.env.PORT || 3001)
service.server.listen(port, process.env.HOST || '0.0.0.0', () =>
  console.log('eat.bet listening on port ' + port),
)
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => void service.close())
