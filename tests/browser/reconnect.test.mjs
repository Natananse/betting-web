import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { createApp } from '../../server/app.mjs'
import { makeRng } from '../../server/fairness.mjs'

test(
  'Lost replies recover one wager, then consecutive Crash flights reconnect',
  { timeout: 45000 },
  async () => {
    const app = createApp(),
      db = app.db
    app.server.listen(0, '127.0.0.1')
    await once(app.server, 'listening')
    const url = 'http://127.0.0.1:' + app.server.address().port
    const executablePath =
      process.env.EAT_CHROMIUM_PATH ||
      (existsSync(chromium.executablePath())
        ? undefined
        : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync))
    let browser
    try {
      browser = await chromium.launch({ executablePath })
      const context = await browser.newContext({ serviceWorkers: 'block' })
      const page = await context.newPage()
      page.setDefaultTimeout(7000)
      await page.goto(url + '/#/game/dice')
      await page.locator('[data-act="agree"]').click()
      await page.locator('[data-start]:enabled').waitFor()
      let first
      await page.route(
        '**/api/rounds',
        async (route) => {
          const res = await route.fetch()
          first = (await res.json()).round
          await route.abort('failed')
        },
        { times: 1 },
      )
      await page.locator('[data-start]').click()
      await page.locator('[data-retry]').waitFor()
      await page.reload()
      await page.locator('[data-nav="verify/' + first.id + '"]').waitFor()
      assert.equal(db.prepare('SELECT count(*) n FROM rounds').get().n, 1)
      assert.equal(
        await page.evaluate((id) => localStorage.getItem('eat.commit.' + id), first.id),
        first.serverSeedHash,
      )
      await context.setOffline(true)
      await page.waitForFunction(() => document.querySelector('[data-start]')?.disabled)
      await context.setOffline(false)
      await page.goto(url + '/#/game/crash')
      await page.locator('[data-start]:enabled').waitFor()
      await page.locator('[data-proof]').click()
      // Use fixed survival conditions in this private test database so manual cash-out is reproducible.
      async function chooseFlight() {
        const commitment = db.prepare('SELECT * FROM fairness_commits WHERE used=0').get()
        let n = 0
        while (makeRng(commitment.seed, 'crash', String(n), commitment.nonce).float() < 0.7) n++
        await page.locator('[data-seed]').fill(String(n))
      }
      async function start() {
        const [r] = await Promise.all([
          page.waitForResponse((r) => r.url().endsWith('/api/rounds')),
          page.locator('[data-start]:enabled').click(),
        ])
        return (await r.json()).round
      }
      await chooseFlight()
      await page.locator('[data-field="autoCashout"]').fill('')
      const manual = await start()
      await page.waitForFunction(
        () => parseFloat(document.querySelector('.gb-mult')?.textContent) > 1.01,
      )
      await page.locator('[data-action="cashout"]:enabled').click()
      await page.locator('[data-nav="verify/' + manual.id + '"]').waitFor()
      await chooseFlight()
      await page.locator('[data-field="autoCashout"]').fill('1.05')
      const next = await start()
      await page.locator('[data-nav="verify/' + next.id + '"]').waitFor()
      assert.equal(db.prepare('SELECT payout FROM rounds WHERE id=?').get(next.id).payout, 105)
    } finally {
      await browser?.close()
      await app.close()
    }
  },
)
