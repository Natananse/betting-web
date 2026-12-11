import test from 'node:test'
import assert from 'node:assert/strict'
import mines from '../server/games/mines.mjs'
import { start, act, fixedRng } from './rtp/fixtures.mjs'

test('Mines hides the board, requires distinct gem reveals, and settles an exact collection', () => {
  const board = start(mines, { mines: 5 })
  assert.deepEqual(board.view.revealed, [])
  assert.equal(board.view.minefield, undefined)
  assert.throws(() => act(mines, board, { type: 'cashout' }))
  const next = act(mines, board, { type: 'reveal', index: 24 })
  assert.deepEqual(next.view.revealed, [24])
  assert.equal(next.done, false)
  assert.throws(() => act(mines, next, { type: 'reveal', index: 24 }))
  assert.throws(() => act(mines, next, { type: 'reveal', index: 25 }))
  const end = act(mines, next, { type: 'cashout' }, fixedRng([], [0.99]))
  assert.equal(end.payout, 121)
  assert.deepEqual(end.view.minefield, [0, 1, 2, 3, 4])
})
test('Mines loses on an explosive tile and automatically collects after the last safe tile', () => {
  assert.equal(act(mines, start(mines, { mines: 1 }), { type: 'reveal', index: 0 }).payout, 0)
  assert.equal(act(mines, start(mines, { mines: 24 }), { type: 'reveal', index: 24 }).payout, 2425)
  for (const count of [0, 25, 2.5]) assert.throws(() => start(mines, { mines: count }))
})
