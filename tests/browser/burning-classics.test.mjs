import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { chromium, expect } from '@playwright/test'
import { createApp } from '../../server/app.mjs'
import fruit from '../../server/games/burning-classics.mjs'
import { fixedRng } from '../rtp/fixtures.mjs'

test('Burning Classics settles one skipped spin and verifies it from history', async (t) => {
  const app = createApp()
  t.after(() => app.close())
  app.server.listen(0, '127.0.0.1')
  await once(app.server, 'listening')
  const url = 'http://127.0.0.1:' + app.server.address().port
  const executablePath =
    process.env.EAT_CHROMIUM_PATH ||
    [
      chromium.executablePath(),
      '/usr/bin/google-chrome',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
    ].find(existsSync)
  const browser = await chromium.launch({ executablePath })
  t.after(() => browser.close())
  const page = await browser.newPage({
    viewport: { width: 1857, height: 930 },
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const isSpin = (request) => request.method() === 'POST' && request.url() === url + '/api/rounds'
  let posts = 0
  page.on('request', (request) => {
    if (isSpin(request)) posts++
  })
  const dir = process.env.BC_QA_DIR
  if (dir) mkdirSync(dir, { recursive: true })
  async function capture(name) {
    if (!dir) return
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: join(dir, name + '.png') })
  }

  const guest = await page.request.post(url + '/api/auth/guest', { data: { ageConfirmed: true } })
  assert.ok(guest.ok())
  const { balance: initial } = await guest.json()
  const game = page.locator('.game-burning-classics')
  const intro = game.locator('.bc-intro')
  const symbols = game.locator('.bc-reel img')
  const spin = game.locator('[data-start]')
  const sound = page.locator('[data-sound]')
  const stake = game.locator('[data-stake]')
  await page.goto(url + '/#/game/burning-classics')
  await intro.waitFor()
  await intro.locator('img').evaluateAll((images) => Promise.all(images.map((img) => img.decode())))
  await capture('opening')
  await expect(intro).toBeHidden()
  await expect(game.locator('.bc-machine')).toBeVisible()
  await expect(spin).toBeEnabled()
  await expect(symbols).toHaveCount(15)
  await symbols.evaluateAll((images) => Promise.all(images.map((img) => img.decode())))
  await capture('machine')

  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await game.locator('[data-help]').click()
  await expect(page.locator('#modal .bc-paytable')).toBeVisible()
  await capture('paytable')
  await page.keyboard.press('Escape')
  await expect(page.locator('#modal')).toBeHidden()

  await game.locator('[data-fair]').click()
  await game.locator('[data-seed]').fill('my-test-seed')
  await page.keyboard.press('Escape')
  await stake.fill('10000')
  await expect(game.locator('[data-step="1"]')).toBeDisabled()
  for (const [width, height] of [[1366, 768], [768, 1024], [844, 390], [320, 568]]) {
    await page.setViewportSize({ width, height })
    await expect(spin).toBeInViewport({ ratio: 1 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await capture(`screen-${width}`)
  }
  await game.locator('[data-quick="100"]').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(spin).toBeInViewport({ ratio: 1 })
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await capture('mobile')
  await stake.fill('25')
  await expect(stake).toHaveValue('25')
  await game.locator('[data-quick="10"]').click()
  await expect(stake).toHaveValue('10')

  const [response] = await Promise.all([
    page.waitForResponse((r) => isSpin(r.request())),
    spin.click(),
  ])
  await game.locator('[data-skip]').click()
  const { round, balance } = await response.json()
  assert.equal(round.game, 'burning-classics')
  assert.equal(round.status, 'settled')
  assert.equal(round.bet, 10)
  assert.equal(round.clientSeed, 'my-test-seed')
  assert.equal(balance, initial - round.bet + round.payout)
  await expect(spin).toBeVisible()
  await expect(spin).toBeEnabled()
  await expect(game.locator('.game-error')).toHaveText('')
  await expect(game.locator('[data-win]')).toHaveText(round.payout.toLocaleString('en-US'))
  await expect(page.locator('#top-balance')).toHaveText(balance.toLocaleString('en-US'))
  await expect(symbols).toHaveCount(15)
  const stops = await symbols.evaluateAll((images) => images.map((img) => img.dataset.symbol))
  const lastSpin = round.view.bonusSpins.at(-1) ?? round.view
  assert.deepEqual(stops, lastSpin.reels.flat())

  await game.locator('[data-history]').click()
  await page.locator(`#modal a[href="#/verify/${round.id}"]`).click()
  await expect(page.locator('.valid')).toBeVisible()
  assert.equal(posts, 1, 'Skipping the reels must not submit another bet')
  await page.goto(url + '/#/lobby')
  await page.locator('a[href="#/game/burning-classics"]').first().click()
  await intro.click()
  await expect(spin).toBeEnabled()
  // Supply a deterministic bonus in this in-memory test after verifying a real round.
  const originalStart = fruit.start
  const draws = [97, 0, 27, 27, 97, 0, 49, 27, 97, 85, 49, 69, 69, 27, 0]
  const free = [0, 49, 27, 0, 27, 85, 0, 69, 27, 49, 27, 85, 69, 49, 27]
  t.mock.method(fruit, 'start', (args) =>
    originalStart({ ...args, rng: fixedRng([...draws, ...Array(8).fill(free).flat()]) }))
  await sound.click()
  const [bonus] = await Promise.all([
    page.waitForResponse((r) => isSpin(r.request())),
    spin.click(),
  ])
  const { round: award } = await bonus.json()
  assert.equal(award.view.bonusSpins.length, 8)
  await expect(game.locator('.bc-message')).toContainText('8 free spins awarded')
  await expect(game.locator('.bc-message')).toContainText('Free spin 1 / 8')
  await expect(stake).toBeDisabled()
  await game.locator('[data-skip]').click()
  await expect(game.locator('.bc-message')).toContainText('8 free spins')
  await expect(game.locator('[data-win]')).toHaveText(award.payout.toLocaleString('en-US'))
  await expect(game.locator('.bc-match')).toHaveCount(8)
  assert.equal(posts, 2, 'Free spins and skips must use the original settlement')
  await capture('bonus')
  await spin.click()
  await expect(game.locator('.bc-message')).toContainText('Free spin 8 / 8', { timeout: 20000 })
  await expect(spin).toBeEnabled()
  await expect(game.locator('.bc-message')).toContainText('8 free spins')
  assert.equal(posts, 3, 'Playing all eight animations still requires just one request')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('[data-act="lang"]').click()
  await page.locator('[data-language="am"]').click()
  await intro.click()
  await expect(spin).toBeEnabled()
  await stake.fill('10000')
  await capture('amharic')
  await stake.fill('1')
  await spin.click()
  await expect(game.locator('.bc-message')).toContainText('8 ነጻ ዙሮች')
  await expect(game.locator('[data-skip]')).toBeHidden()
  assert.equal(posts, 4)
  assert.deepEqual(errors, [])
})
