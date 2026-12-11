import { readFileSync } from 'node:fs'
import { games } from '../server/games/registry.mjs'
import { verifyReplay, protocol } from '../server/fairness.mjs'

try {
  const saved = JSON.parse(readFileSync(process.argv[2] || 0, 'utf8'))
  const proof = saved.proof ?? saved
  if (proof.protocol !== protocol || !Object.hasOwn(games, proof.game))
    throw Error('Unknown protocol or game')
  const expectedHash = process.argv[3]
  if (expectedHash && expectedHash !== proof.serverSeedHash)
    throw Error('Hash differs from your saved commitment')
  if (!/^[0-9a-f]{64}$/.test(proof.serverSeed)) throw Error('Invalid server seed')
  const result = verifyReplay(games[proof.game], proof)
  console.log(JSON.stringify(result, null, 2))
  if (!result.valid) process.exitCode = 1
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
