import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { once } from 'node:events'
import test from 'node:test'
import { chromium } from '@playwright/test'
import { createApp } from '../../server/app.mjs'
import { games } from '../../server/games/registry.mjs'
import { verifyReplay } from '../../server/fairness.mjs'

test(
  'Bilingual lobby, bonus, verification, account upgrade, administration and offline shell',
  { timeout: 60000 },
  async () => {
    let delivered = ''
    const service = createApp({
      accountOptions: {
        adminIdentities: ['email:arcade@example.test'],
        sendOtp: async ({ code }) => {
          delivered = code
        },
      },
    })
    service.server.listen(0, '127.0.0.1')
    await once(service.server, 'listening')
    const url = 'http://127.0.0.1:' + service.server.address().port
    const executablePath =
      process.env.EAT_CHROMIUM_PATH ||
      (existsSync(chromium.executablePath())
        ? undefined
        : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync))
    let browser
    try {
      browser = await chromium.launch({ executablePath })
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
      const page = await context.newPage()
      page.setDefaultTimeout(7500)
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.goto(url)
      await page.locator('.hero').waitFor()
      await page.evaluate(() => navigator.serviceWorker.ready)
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
      const gameAssets = await page.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .map((x) => x.name)
          .filter((n) => /\/assets\/(game|dice|slots|crash)-/.test(n)),
      )
      assert.equal(gameAssets.length, 0)
      await page.locator('[data-act="age"]:visible').first().click()
      await page.locator('[data-act="agree"]').click()
      await page.waitForFunction(
        () => !document.querySelector('dialog').open && localStorage.getItem('eat.age') === '18+',
      )
      await page.locator('[data-act="lang"]:visible').click()
      await page.locator('[data-language="am"]').click()
      await page.waitForFunction(() => document.documentElement.lang === 'am')
      assert.match(await page.locator('.hero h1').innerText(), /[\u1200-\u137f]/u)
      await page.locator('[data-act="lang"]:visible').click()
      await page.locator('[data-language="en"]').click()
      await page.locator('[data-fav="dice"]').click()
      await page.goto(url + '/#/favorites')
      await page.locator('.game-card a[href="#/game/dice"]').first().waitFor()
      await page.goto(url + '/#/wallet')
      await page.locator('[data-do="bonus"]').click()
      await page.waitForFunction(() =>
        document.querySelector('.big-balance')?.textContent?.includes('11,000'),
      )
      await page.goto(url + '/#/responsible')
      await page.locator('input[name="minutes"]').fill('25')
      await Promise.all([
        page.waitForResponse(
          (r) => r.url().endsWith('/responsible-play') && r.request().method() === 'POST',
        ),
        page.locator('[data-form="limit"] button').click(),
      ])
      assert.equal(
        (await (await context.request.get(url + '/api/responsible-play')).json()).limitMinutes,
        25,
      )
      await page.goto(url + '/#/game/dice')
      const [start] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith('/api/rounds')),
        page.locator('[data-start]:enabled').click(),
      ])
      const { round } = await start.json()
      await page.locator('[data-nav="verify/' + round.id + '"]').click()
      await page.locator('.valid').waitFor()
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('[data-do="download"]').click(),
      ])
      const proof = JSON.parse(readFileSync(await download.path(), 'utf8'))
      assert.equal(verifyReplay(games.dice, proof).valid, true)
      await page.goto(url + '/#/account')
      await page.locator('[name="identifier"]').fill('arcade@example.test')
      await page.locator('[data-form="otpRequest"] button.primary').click()
      await page.locator('[name="code"]').waitFor()
      await page.locator('[name="code"]').fill(delivered)
      await page.locator('[data-form="otpVerify"] button.primary').click()
      await page.locator('[data-do="logout"]').waitFor()
      await page.goto(url + '/#/admin')
      await page.locator('[data-do="reports"]').click()
      await page.waitForFunction(() => document.querySelectorAll('.tool-table tbody tr').length === 12)
      await page.locator('[data-do="stats"]').click()
      await page.getByText('Neon Dice', { exact: true }).waitFor()
      await page.goto(url + '/#/lobby')
      await context.setOffline(true)
      await page.reload()
      await page.locator('.hero').waitFor()
      assert.equal(await page.locator('.game-card').count(), 12)
      assert.ok(await page.locator('.offline').isVisible())
      await page.goto(url + '/#/game/dice')
      assert.equal(await page.locator('[data-start]:enabled').count(), 0)
      assert.deepEqual(errors, [])
    } finally {
      await browser?.close()
      await service.close()
    }
  },
)
