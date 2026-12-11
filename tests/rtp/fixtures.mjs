import assert from 'node:assert/strict'

export function fixedRng(ints = [], floats = []) {
  let i = 0,
    f = 0
  return {
    int(n) {
      const value = ints[i++] ?? 0
      assert.ok(value >= 0 && value < n)
      return value
    },
    float() {
      const value = floats[f++] ?? 0
      assert.ok(value >= 0 && value < 1)
      return value
    },
  }
}
export const start = (engine, options = {}, rng = fixedRng(), bet = 100, now = 0) =>
  engine.start({ bet, options, rng, now })
export const act = (engine, prior, action, rng = fixedRng(), bet = 100, now = 0) =>
  engine.act({ bet, state: prior.state, action, rng, now })
