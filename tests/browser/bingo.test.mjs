import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { chromium, expect, request } from '@playwright/test'
import { createApp } from '../../server/app.mjs'
import { hashSeed } from '../../server/fairness.mjs'

test('Bingo shares the draw and chat, resumes tickets and verifies a settled win', async t => {
  let now = Date.now()
  const seed = '3'.repeat(64)
  const app = createApp({
    bingoOptions: { now: () => now, newSeed: () => ({ seed, hash: hashSeed(seed) }) },
  })
  t.after(() => app.close())
  app.server.listen(0, '127.0.0.1')
  await once(app.server, 'listening')
  const url = 'http://127.0.0.1:' + app.server.address().port
  const executablePath = process.env.EAT_CHROMIUM_PATH ||
    [chromium.executablePath(), '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync)
  const browser = await chromium.launch({ executablePath })
  t.after(() => browser.close())
  const desktop = { width: 1857, height: 860 }
  const page = await browser.newPage({ viewport: desktop, serviceWorkers: 'block' })
  const other = await browser.newPage({ viewport: desktop, serviceWorkers: 'block' })
  const errors = []
  const dir = process.env.BINGO_QA_DIR
  if (dir) mkdirSync(dir, { recursive: true })
  async function capture(name, fullPage = false) {
    if (!dir) return
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, img => img.complete && img.naturalWidth ? img.decode() : null))
    })
    await page.screenshot({ path: join(dir, name + '.png'), fullPage })
  }
  async function post(client, path, data) {
    const response = await client.post(url + '/api/' + path, { data })
    assert.ok(response.ok(), `${path} returned ${response.status()}`)
    return response.json()
  }
  for (const tab of [page, other]) {
    tab.setDefaultTimeout(8000)
    tab.on('pageerror', e => errors.push(e.message))
    tab.on('console', e => { if (e.type() === 'error') errors.push(e.text()) })
    await post(tab.request, 'auth/guest', { ageConfirmed: true })
  }

  const game = page.locator('.game-bingo')
  const board = game.locator('.bi-board')
  const cell = n => board.locator(`button[data-number="${n}"]`)
  const selected = board.locator('button[data-number][aria-pressed="true"]')
  const balance = page.locator('#top-balance')
  const mine = game.locator('[data-filter="mine"]')
  const cancel = game.locator('[data-cancel-ticket]')
  const stake = game.locator('[data-stake]')
  const place = game.locator('[data-place]')
  const clear = game.locator('[data-clear]')
  const sound = game.locator('[data-sound]')
  const updates = []
  page.on('websocket', socket => {
    if (socket.url().endsWith('/ws/bingo'))
      socket.on('framereceived', ({ payload }) => updates.push(JSON.parse(payload)))
  })
  await page.goto(url)
  await page.locator('a[href="#/game/bingo"]').first().click()
  await game.waitFor()
  if (dir && await game.locator('.bi-loading').isVisible()) await capture('loading')
  await expect(game.locator('.bi-loading')).toBeHidden()
  await expect(cell(2)).toBeEnabled()
  await expect(board.locator('button[data-number]')).toHaveCount(80)
  await expect(balance).toHaveText('10,000')
  await expect(game.locator('[data-chat-count]')).toContainText('1 online')
  await capture('empty')
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'true')
  await sound.click()
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  await game.locator('[data-help]').click()
  await expect(page.locator('#modal')).toBeVisible()
  await page.keyboard.press('Escape')

  await game.locator('[data-quick-pick]').click()
  await expect(selected).toHaveCount(5)
  await clear.click()
  await expect(selected).toHaveCount(0)
  for (let i = 1; i <= 10; i++) await cell(i).click()
  if (await cell(11).isEnabled()) await cell(11).click()
  await expect(selected).toHaveCount(10)
  await expect(cell(11)).toHaveAttribute('aria-pressed', 'false')
  await stake.fill('25')
  await place.click()
  await expect(balance).toHaveText('9,975')
  await mine.click()
  await cancel.click()
  await expect(balance).toHaveText('10,000')
  await expect(cancel).toHaveCount(0)

  if (await selected.count()) await clear.click()
  await cell(2).click()
  await stake.fill('100')
  await place.click()
  await expect(balance).toHaveText('9,900')
  await page.reload()
  await expect(game.locator('.bi-loading')).toBeHidden()
  await mine.click()
  await expect(cancel).toBeVisible()
  await expect(balance).toHaveText('9,900')
  await capture('ticket')
  await game.locator('[data-filter="all"]').click()

  // Two independent sessions exercise the public room before the dense reference scene.
  await other.goto(url + '/#/game/bingo')
  await expect(other.locator('.bi-board [data-number="2"]')).toBeEnabled()
  await expect(other.locator('[data-cancel-ticket]')).toHaveCount(0)
  await expect(other.locator('#top-balance')).toHaveText('10,000')
  const input = game.locator('[data-chat-input]')
  await input.fill('Hello Bingo! ')
  await game.locator('[data-reaction]').first().click()
  await expect(input).toHaveValue('Hello Bingo! 😀')
  await input.press('Enter')
  await expect(input).toHaveValue('')
  await expect(other.locator('[data-chat-message]')).toContainText('Hello Bingo! 😀', { timeout: 8000 })
  await other.locator('[data-chat-like]').click()
  await expect(other.locator('[data-chat-like]')).toHaveAttribute('aria-pressed', 'true')
  await expect(game.locator('[data-chat-like]')).toHaveText('1', { timeout: 8000 })
  await expect(game.locator('[data-chat-like]')).toHaveAttribute('aria-pressed', 'false')

  // Extra players exist only in this isolated, in-memory app.
  const tickets = [
    [177, [24, 63], 'ሰላም ለሁላችሁም!'],
    [164, [5, 11, 21, 26, 34, 35, 38, 52, 61, 63], 'Which numbers did you pick?'],
    [120, [17, 25, 26, 33, 37, 54, 63, 75], '17 and 25'],
    [181, [22, 48, 66], 'መልካም ዕድል!'],
    [162, [40, 70, 80], 'Hi everyone 👋'],
    [57, [1, 10, 11, 48, 65], 'ሰላም እንዴት ናችሁ?'],
    [125, [2, 17, 37, 43, 47, 73], 'Here we go!'],
  ]
  for (const [bet, picks, text] of tickets) {
    const player = await request.newContext()
    try {
      await post(player, 'auth/guest', { ageConfirmed: true })
      await post(player, 'bingo', { type: 'bet', roundId: 1, bet, picks, requestId: randomUUID() })
      await post(player, 'bingo-chat', { text })
    } finally {
      await player.dispose()
    }
  }
  await expect(game.locator('[data-chat-message]')).toHaveCount(tickets.length + 1, { timeout: 8000 })
  now += 23000
  for (const tab of [page, other]) {
    await expect(tab.locator('[data-ball]')).toHaveText('47', { timeout: 8000 })
  }
  assert.ok(updates.some(packet => packet.draw?.length === 4))
  await expect(cancel).toHaveCount(0)
  await game.locator('[data-ball]').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)))
  await capture('drawing')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => window.scrollTo(0, 0))
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await capture('mobile', true)
  await cell(80).click()
  await expect(place).toBeDisabled()
  await expect(cell(80)).toHaveAttribute('aria-pressed', 'true')
  await clear.click()
  await cell(80).scrollIntoViewIfNeeded()
  await expect(cell(80)).toBeInViewport()
  await page.setViewportSize(desktop)
  await page.evaluate(() => window.scrollTo(0, 0))

  now += 17000
  await expect(balance).toHaveText('10,288', { timeout: 8000 })
  await expect(other.locator('#top-balance')).toHaveText('10,000')
  await game.locator('[data-section="history"]').click()
  await expect(game).toContainText('388')
  await capture('history')
  await game.locator('[data-section="results"]').click()
  const verify = game.locator('a[href="#/verify/bingo-1"]').first()
  await expect(verify).toBeVisible()
  await capture('results')
  await verify.click()
  await expect(page.locator('.valid')).toBeVisible()
  await page.goto(url + '/#/wallet')
  await page.locator('a[href="#/verify/bingo-1"]').waitFor()
  now += 5000
  await page.goto(url + '/#/game/bingo')
  await expect(game.locator('.bi-loading')).toBeHidden()
  await game.locator('[data-act="lang"]').click()
  await page.locator('[data-language="am"]').click()
  await expect(game.locator('.bi-loading')).toBeHidden()
  await expect(game.locator('h1')).toHaveText('ቢንጎ')
  await game.locator('[data-quick-pick]').click()
  await stake.fill('10000')
  await expect(place).toBeEnabled()
  for (const [width, height] of [[1366,768], [768,1024], [320,640]]) {
    await page.setViewportSize({ width, height })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await capture(`am-${width}`, true)
  }
  await game.locator('[data-rates]').click()
  await game.locator('[data-size="10"]').click()
  await expect(game.locator('.bi-rates-panel .bi-rates > div')).toHaveCount(11)
  assert.deepEqual(errors, [])
})
