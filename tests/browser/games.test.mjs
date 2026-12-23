import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { once } from 'node:events'
import test from 'node:test'
import { chromium } from '@playwright/test'
import { createApp } from '../../server/app.mjs'

const games = [
  'dice',
  'mines',
  'hen-road',
  'crash',
  'plinko',
  'keno',
  'slots',
  'roulette',
  'blackjack',
  'limbo',
  'hilo',
  'wheel',
  'coinflip',
]

async function place(page, selector, endpoint) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (r) => new URL(r.url()).pathname === endpoint && r.request().method() === 'POST',
    ),
    page.locator(selector).first().click(),
  ])
  const payload = await response.json()
  assert.equal(response.status(), 200, JSON.stringify(payload))
  return payload.round
}

async function settle(page, game, round) {
  const action = (type) => place(page, type, '/api/rounds/' + round.id + '/actions')
  if (game === 'mines') {
    round = await action('[data-action="reveal"][data-index="0"]')
    if (round.status === 'active') round = await action('[data-action="cashout"]')
  }
  if (game === 'hen-road') {
    assert.equal(round.status, 'active')
    round = await action('[data-action="hop"]')
    if (round.status === 'active') {
      assert.equal(round.view.cleared, 1)
      round = await action('[data-action="cashout"]')
      assert.ok(round.payout > 0)
    } else {
      assert.equal(round.view.hit, true)
      assert.equal(round.payout, 0)
    }
  }
  if (game === 'blackjack' && round.status === 'active') round = await action('[data-action="stand"]')
  if (game === 'hilo') {
    round = await action(
      round.view.actions.includes('higher') ? '[data-action="higher"]' : '[data-action="lower"]',
    )
    if (round.status === 'active') round = await action('[data-action="cashout"]')
  }
  // Crash may finish immediately or send its settlement over the live stream.
  await page.locator('[data-nav="verify/' + round.id + '"]').waitFor()
  return round.id
}

test(
  'all individual games place and verify a play-coin bet on desktop and mobile',
  { timeout: 120_000 },
  async (t) => {
    assert.ok(existsSync('dist/index.html'), 'Run npm run build first.')
    const service = createApp({ rateLimit: 1500 })
    service.server.listen(0, '127.0.0.1')
    await once(service.server, 'listening')
    const origin = 'http://127.0.0.1:' + service.server.address().port
    const executablePath =
      process.env.EAT_CHROMIUM_PATH ||
      (existsSync(chromium.executablePath())
        ? undefined
        : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync))
    let browser
    try {
      browser = await chromium.launch({ executablePath })
      for (const [name, viewport] of [
        ['mobile', { width: 360, height: 800 }],
        ['desktop', { width: 1280, height: 820 }],
      ]) {
        const context = await browser.newContext({ viewport })
        const page = await context.newPage()
        const errors = []
        page.on('pageerror', (error) => errors.push(error.message))
        page.setDefaultTimeout(9000)
        await page.goto(origin)
        await page.locator('[data-view-all="originals"]').click()
        await page.getByRole('link', { name: 'Neon Dice', exact: true }).click()
        await page.locator('#modal [data-act="agree"]').click()
        await page.locator('.game-dice').waitFor()
        for (const game of games) {
          await t.test(name + ' ' + game, async () => {
            await page.goto(origin + '/#/game/' + game)
            await page.locator('.game-' + game).waitFor()
            await page.locator('[data-start]:enabled').waitFor()
            await page.locator('[data-quick="10"]').click()
            await page.locator('[data-sound]').click()
            assert.match(await page.locator('.game-notice').innerText(), /no cash value/i)
            if (game === 'crash') await page.locator('[data-field="autoCashout"]').fill('1.07')
            if (game === 'keno') {
              await page.locator('[data-pick="22"]').click()
              assert.ok(await page.locator('.gb-table').count(), 'Keno shows its pre-bet paytable')
            }
            if (game === 'roulette') {
              await page.locator('[data-field="type"]').selectOption('straight')
              await page.locator('[data-roulette-number="0"]').click()
            }
            if (game === 'slots')
              assert.ok(await page.locator('.gb-slottable').count(), 'Slots shows its pre-bet paytable')
            if (game === 'wheel') assert.equal(await page.locator('.gb-prizewheel span').count(), 20)
            const round = await place(page, '[data-start]', '/api/rounds')
            assert.equal(round.game, game)
            assert.equal(round.bet, 10)
            const id = await settle(page, game, round)
            const response = await context.request.get(origin + '/api/rounds/' + id + '/verify')
            assert.equal((await response.json()).valid, true)
            assert.equal(await page.locator('.game-error').innerText(), '')
            const { documentWidth, windowWidth } = await page.evaluate(() => ({
              documentWidth: document.documentElement.scrollWidth,
              windowWidth: window.innerWidth,
            }))
            assert.ok(
              documentWidth <= windowWidth + 1,
              game + ' viewport overflows by ' + (documentWidth - windowWidth) + 'px',
            )
          })
        }
        assert.deepEqual(errors, [])
        await context.close()
      }
    } finally {
      await browser?.close()
      await service.close()
    }
  },
)
