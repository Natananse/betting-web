import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { chromium, expect } from '@playwright/test'
import { createApp } from '../../server/app.mjs'
import { makeRng } from '../../server/fairness.mjs'

test('Hen Road resumes a safe hop, verifies collection and settles a hit', async (t) => {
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
    viewport: { width: 390, height: 844 },
    serviceWorkers: 'block',
  })
  page.setDefaultTimeout(7000)
  const medium = page.locator('input[data-field="difficulty"][value="medium"]')
  const stake = page.locator('[data-stake]')
  const balance = page.locator('#top-balance')
  const hop = page.locator('[data-action="hop"]:enabled').first()
  const collect = page.locator('[data-action="cashout"]:enabled')

  async function start(outcome) {
    await page.locator('[data-start]:enabled').waitFor()
    await medium.check()
    await expect(page.locator('.hr-chance')).toContainText('80%')
    await page.locator('[data-quick="50"]').click()
    await page.locator('[data-proof]').click()
    // Use the private test database to exercise each outcome deterministically.
    const { seed, nonce } = app.db
      .prepare('SELECT seed,nonce FROM fairness_commits WHERE used=0')
      .get()
    let n = 0
    for (; ; n++) {
      const rng = makeRng(seed, 'hen-road', String(n), nonce)
      if (outcome === 'finish') {
        if (Array.from({ length: 12 }, () => rng.int(5)).every((draw) => draw < 4)) break
        continue
      }
      const collision = rng.int(5) === 4
      // Select a hit or a safe crossing with 60.625 coins rounded up to 61.
      if (outcome === 'hit' ? collision : !collision && rng.float() < 0.625) break
    }
    await page.locator('[data-seed]').fill(String(n))
    const [response] = await Promise.all([
      page.waitForResponse((r) => r.url().endsWith('/api/rounds')),
      page.locator('[data-start]').click(),
    ])
    const { round } = await response.json()
    assert.equal(round.options.difficulty, 'medium')
    assert.equal(round.bet, 50)
    await hop.waitFor()
    await expect(collect).toHaveCount(0)
    return round.id
  }

  await page.goto(url)
  await page.route('**/api/games/hen-road/rules', (route) => route.abort(), { times: 1 })
  await page.locator('[data-local-game="hen-road"] a').first().click()
  await page.locator('#modal [data-act="agree"]').click()
  await page.locator('[data-retry]').click()
  await expect(page.locator('.hr-next')).toHaveText('1.08×')
  const safe = await start('safe')
  await expect(balance).toHaveText('9,950')
  await page.locator('[data-state="next"] .hr-token').click()
  await collect.waitFor()
  await page.reload()
  await collect.waitFor()
  await expect(balance).toHaveText('9,950')
  await expect(medium).toBeChecked()
  await expect(medium).toBeDisabled()
  await expect(stake).toHaveValue('50')
  await expect(stake).toBeDisabled()
  await expect(page.locator('[data-quick="50"]')).toBeDisabled()
  await collect.click()
  await expect(balance).toHaveText('10,011')
  await page.locator(`[data-nav="verify/${safe}"]`).click()
  await page.locator('.valid').waitFor()

  await page.goto(url + '/#/game/hen-road')
  const loss = await start('hit')
  await hop.click()
  await page.locator(`[data-nav="verify/${loss}"]`).waitFor()
  await expect(balance).toHaveText('9,961')
  await expect(collect).toHaveCount(0)
  await expect(page.locator('[data-start]')).toBeEnabled()
  await expect(page.locator('.hr-banner')).toContainText('Hit on lane 1')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  const finish = await start('finish')
  for (let i = 1; i <= 12; i++) {
    await hop.click()
    await expect(page.locator('.hr-position')).toHaveText(i + ' / 12')
  }
  await expect(page.locator('.hr-bird')).toBeInViewport()
  await expect(page.locator('.hr-banner')).toContainText('Road cleared!')
  await expect(collect).toHaveCount(0)
  const verified = await page.request.get(url + '/api/rounds/' + finish + '/verify')
  const { valid, computedPayout } = await verified.json()
  assert.equal(valid, true)
  await expect(balance).toHaveText((9961 - 50 + computedPayout).toLocaleString('en-US'))
})
