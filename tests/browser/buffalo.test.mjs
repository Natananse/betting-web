import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { chromium, expect } from '@playwright/test'
import { createApp } from '../../server/app.mjs'
import buffalo from '../../server/games/buffalo.mjs'
import { fixedRng } from '../rtp/fixtures.mjs'

test('Buffalo verifies a skipped spin and plays HOLD respins with one wager', async (t) => {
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
  const desktop = { width: 1857, height: 860 }
  const page = await browser.newPage({ viewport: desktop, serviceWorkers: 'block' })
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
  const dir = process.env.BUFFALO_QA_DIR
  if (dir) mkdirSync(dir, { recursive: true })
  async function capture(name) {
    if (!dir) return
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, (img) => img.decode()))
    })
    await page.screenshot({ path: join(dir, name + '.png') })
  }

  const guest = await page.request.post(url + '/api/auth/guest', { data: { ageConfirmed: true } })
  assert.ok(guest.ok())
  const { balance: initial } = await guest.json()
  const game = page.locator('.game-buffalo')
  const intro = game.locator('.bf-intro')
  const cells = game.locator('.bf-cell')
  const spin = game.locator('[data-start]')
  const skip = game.locator('[data-skip]')
  const stake = game.locator('[data-stake]')
  const sound = game.locator('[data-sound]')
  const increase = game.locator('[data-step="1"]')
  const decrease = game.locator('[data-step="-1"]')
  async function startSpin() {
    const [response] = await Promise.all([
      page.waitForResponse((r) => isSpin(r.request())),
      spin.click(),
    ])
    assert.ok(response.ok())
    await expect(skip).toBeVisible()
    await expect(stake).toBeDisabled()
    return response.json()
  }
  async function checkResult({ round, balance }, before) {
    assert.equal(round.game, 'buffalo')
    assert.equal(round.status, 'settled')
    assert.equal(round.bet, 10)
    assert.equal(balance, before - round.bet + round.payout)
    await expect(spin).toBeVisible({ timeout: 15000 })
    await expect(spin).toBeEnabled()
    await expect(skip).toBeHidden()
    await expect(stake).toBeEnabled()
    await expect(game.locator('.bf-error')).toHaveText('')
    await expect(game.locator('.bf-win strong')).toHaveText(round.payout.toLocaleString('en-US'))
    await expect(page.locator('#top-balance')).toHaveText(balance.toLocaleString('en-US'))
    const { coins, respins } = round.view
    const held = [...coins, ...respins.map((step) => step.coin).filter(Boolean)]
    await expect(game.locator('.bf-cell .bf-coin')).toHaveCount(held.length)
    for (const { cell, value } of held) {
      const coin = cells.nth(cell).locator('.bf-coin')
      await expect(coin).toBeVisible()
      await expect(coin).toHaveAttribute('data-value', String(value))
    }
    const angle = await game.locator('.bf-disc').evaluate(el => el.style.transform)
    assert.equal(angle, `rotate(${(360 - round.view.index * 30) % 360}deg)`)
  }

  await page.goto(url + '/#/game/buffalo')
  await expect(intro).toBeVisible()
  await capture('opening')
  await expect(intro).toBeHidden()
  await expect(game.locator('.bf-machine')).toBeVisible()
  await expect(game.locator('.bf-disc')).toBeVisible()
  await expect(cells).toHaveCount(60)
  await expect(spin).toBeEnabled()
  await capture('machine')
  for (const [name, width, height] of [
    ['laptop', 1366, 768],
    ['mobile', 390, 844],
    ['narrow', 320, 640],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(spin).toBeInViewport({ ratio: 1 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await capture(name)
  }
  await page.setViewportSize(desktop)
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await game.locator('[data-help]').click()
  await expect(page.locator('#modal')).toContainText(/hold/i)
  await page.locator('#modal summary').click()
  await expect(page.locator('#modal tbody tr')).toHaveCount(buffalo.rules.weights.length)
  await capture('paytable')
  await page.keyboard.press('Escape')
  await expect(page.locator('#modal')).toBeHidden()
  await game.locator('[data-fair]').click()
  await game.locator('[data-seed]').fill('buffalo-test-seed')
  await page.keyboard.press('Escape')
  await stake.fill('1.5')
  await expect(spin).toBeDisabled()
  await expect(game.locator('.bf-error')).toContainText('whole coins')
  await stake.fill('10000')
  await expect(increase).toBeDisabled()
  await stake.fill('1')
  await expect(decrease).toBeDisabled()
  await stake.fill('10')
  await increase.click()
  await expect(stake).toHaveValue('11')
  await decrease.click()
  await expect(stake).toHaveValue('10')

  const result = await startSpin()
  await skip.click()
  assert.equal(result.round.clientSeed, 'buffalo-test-seed')
  await checkResult(result, initial)
  await capture('result')
  await game.locator('[data-history]').click()
  await page.locator(`#modal a[href="#/verify/${result.round.id}"]`).click()
  await expect(page.locator('.valid')).toBeVisible()
  assert.equal(posts, 1, 'Skipping the animation must not submit another wager')

  await page.goto(url + '/#/lobby')
  await page.locator('a[href="#/game/buffalo"]').first().click()
  await intro.click()
  await expect(intro).toBeHidden()
  await expect(spin).toBeEnabled()
  await stake.fill('10')
  // Land on HOLD with a 2, miss once, add a Mini jackpot, then miss three times.
  const originalStart = buffalo.start
  t.mock.method(buffalo, 'start', (args) =>
    originalStart({ ...args, rng: fixedRng([3, 0, 5, 0, 1, 0, 5, 999438, 1, 2, 3]) }))
  const bonus = await startSpin()
  assert.deepEqual(bonus.round.view.respins.map((step) => step.remaining), [2, 3, 2, 1, 0])
  assert.equal(bonus.round.payout, 251)
  await expect(game.locator('.bf-status')).toContainText(/hold|respin/i, { timeout: 8000 })
  await capture('hold')
  await checkResult(bonus, result.balance)
  assert.equal(posts, 2, 'The entire HOLD sequence must use a single wager')
  await game.locator('[data-act="lang"]').click()
  await page.locator('[data-language="am"]').click()
  await expect(spin).toHaveText('አሽከርክር')
  await intro.click()
  await stake.fill('10000')
  for (const [width, height] of [[768, 1024], [844, 390], [320, 568], [390, 844]]) {
    await page.setViewportSize({ width, height })
    await expect(spin).toBeInViewport({ ratio: 1 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await capture(`am-${width}`)
  }
  await stake.fill('10')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const [fast] = await Promise.all([page.waitForResponse(r => isSpin(r.request())), spin.click()])
  const { round } = await fast.json()
  await expect(game.locator('.bf-win strong')).toHaveText(round.payout.toLocaleString('am-ET'))
  await expect(spin).toBeEnabled()
  await expect(skip).toBeHidden()
  await capture('am-result')
  assert.equal(posts, 3)
  assert.deepEqual(errors, [])
})
