export function requireRule(valid, message) {
  if (!valid) throw Object.assign(new Error(message), { status: 400 })
}
export function integer(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max
}
export function coins(amount, rng) {
  const whole = Math.floor(amount),
    remainder = amount - whole
  return whole + Number(remainder > 0 && rng.float() < remainder)
}
export function choose(n, k) {
  if (k < 0 || k > n) return 0
  let value = 1
  for (let i = 1; i <= Math.min(k, n - k); i++) value = (value * (n + 1 - i)) / i
  return Math.round(value)
}
// Forward partial Fisher–Yates. Values are drawn without replacement.
export function sample(n, count, rng, offset = 0) {
  const bag = new Array(n)
  for (let i = 0; i < n; i++) bag[i] = i + offset
  for (let i = 0; i < count; i++) {
    const j = i + rng.int(n - i)
    ;[bag[i], bag[j]] = [bag[j], bag[i]]
  }
  return bag.slice(0, count)
}
export function targetHundredths(value, max = 1000) {
  requireRule(typeof value === 'number' && Number.isFinite(value), 'Enter a numeric multiplier')
  const cents = Math.round(value * 100)
  requireRule(
    Math.abs(value * 100 - cents) < 1e-7 && cents >= 101 && cents <= max * 100,
    `Choose a multiplier from 1.01 to ${max} in 0.01 increments`,
  )
  return cents
}
