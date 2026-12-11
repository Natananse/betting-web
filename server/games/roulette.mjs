import { integer, requireRule } from './math.mjs'
const red = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]
const board = Array.from({ length: 36 }, (_, i) => i + 1)
const outside = {
  red,
  black: board.filter((n) => !red.includes(n)),
  odd: board.filter((n) => n % 2 === 1),
  even: board.filter((n) => n % 2 === 0),
  low: board.slice(0, 18),
  high: board.slice(18),
}
const inside = { straight: 1, split: 2, street: 3, corner: 4, sixline: 6, trio: 3, firstfour: 4 }
function covers({ type, numbers, index }) {
  requireRule(typeof type === 'string', 'Choose a roulette position')
  if (Object.hasOwn(outside, type)) return outside[type]
  if (type === 'dozen' || type === 'column') {
    requireRule(integer(index, 1, 3), 'Choose 1, 2 or 3')
    return board.filter((n) =>
      type === 'dozen' ? Math.ceil(n / 12) === index : ((n - 1) % 3) + 1 === index,
    )
  }
  requireRule(
    Object.hasOwn(inside, type) &&
      Array.isArray(numbers) &&
      numbers.length === inside[type] &&
      numbers.every((n) => integer(n, 0, 36)) &&
      new Set(numbers).size === numbers.length,
    'Select valid roulette numbers',
  )
  const cells = [...numbers].sort((a, b) => a - b),
    [a, b, c, d] = cells
  let valid = false
  switch (type) {
    case 'straight':
      valid = true
      break
    case 'split':
      valid = a === 0 ? b <= 3 : b === a + 3 || (a % 3 !== 0 && b === a + 1)
      break
    case 'street':
      valid = a % 3 === 1 && b === a + 1 && c === a + 2
      break
    case 'trio':
      valid = a === 0 && (b === 1 || b === 2) && c === b + 1
      break
    case 'corner':
      valid = a > 0 && a % 3 !== 0 && b === a + 1 && c === a + 3 && d === a + 4
      break
    case 'firstfour':
      valid = cells.join(',') === '0,1,2,3'
      break
    case 'sixline':
      valid = a % 3 === 1 && cells.every((n, i) => n === a + i)
      break
  }
  requireRule(valid, 'The selected numbers must form a valid table position')
  return cells
}
export default {
  id: 'roulette',
  rtp: 36 / 37,
  description:
    'A single-zero wheel. Cover an inside table position or an outside group. Zero loses all outside bets.',
  rules: {
    red,
    inside,
    returns: {
      straight: 36,
      split: 18,
      street: 12,
      trio: 12,
      corner: 9,
      firstfour: 9,
      sixline: 6,
      dozen: 3,
      column: 3,
      red: 2,
      black: 2,
      even: 2,
      odd: 2,
      low: 2,
      high: 2,
    },
  },
  start({ bet, rng, options }) {
    const covered = covers(options),
      number = rng.int(37),
      win = covered.includes(number)
    const multiplier = win ? 36 / covered.length : 0
    const color = number === 0 ? 'green' : red.includes(number) ? 'red' : 'black'
    return {
      state: {},
      view: { number, color, win, covered, multiplier },
      done: true,
      payout: bet * multiplier,
    }
  },
}
