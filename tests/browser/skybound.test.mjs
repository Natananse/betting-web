import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { chromium, expect } from '@playwright/test'
import { createApp } from '../../server/app.mjs'
import { hashSeed } from '../../server/fairness.mjs'

test('Skybound shares a live flight, resumes both bets, and verifies the result from the wallet', async (t) => {
  let now = Date.now()
  const seeds = ['3', '4', '5', '6']
  const service = createApp({
    skyboundOptions: {
      now: () => now,
      newSeed: () => {
        const seed = seeds.shift().repeat(64)
        return { seed, hash: hashSeed(seed) }
      },
    },
  })
  t.after(() => service.close())
  service.server.listen(0, '127.0.0.1')
  await once(service.server, 'listening')
  const url = 'http://127.0.0.1:' + service.server.address().port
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
  const page = await browser.newPage({ viewport: { width: 360, height: 760 } })
  const other = await browser.newPage({ viewport: { width: 1366, height: 820 } })
  const errors = []
  for (const tab of [page, other]) {
    tab.on('pageerror', (e) => errors.push(e.message))
    tab.setDefaultTimeout(6000)
  }
  await page.goto(url)
  await page.locator('[data-local-game="skybound"] a').first().click()
  await page.locator('#modal [data-act="agree"]').click()
  await page.locator('.sb-stage[data-phase="betting"]').waitFor()
  await other.goto(url)
  await other.locator('.shelf-card a[href="#/game/aviator"]').first().click()
  await other.waitForURL('**/#/game/aviator')
  await other.locator('#modal [data-act="agree"]').click()
  await other.locator('.sb-stage[data-phase="betting"]').waitFor()
  for (const tab of [page, other]) {
    assert.ok(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await tab.locator('.sb-plane').evaluate((img) => img.decode())
    const box = await tab.locator('[data-slot="2"] .sb-submit').boundingBox()
    assert.ok(box.y + box.height <= tab.viewportSize().height)
  }
  const one = page.locator('[data-slot="1"]')
  const two = page.locator('[data-slot="2"]')
  await expect(other.locator('.sb-plane')).toHaveAttribute('src', '/art/skybound-racer.webp')
  await other.locator('[data-scenery]').click()
  await expect(other.locator('.sb-stage')).toHaveClass(/sb-mountains/)
  await other.locator('[data-scenery]').click()
  await other.locator('.sb-fold').click()
  await expect(other.locator('[data-slot="2"]')).toBeHidden()
  await other.locator('.sb-fold').click()
  await expect(other.locator('[data-slot="2"]')).toBeVisible()
  await expect(one.locator('[name="stake"]')).toHaveValue('4.00')
  await one.locator('[data-amount="40"]').click()
  await one.locator('[data-delta="1"]').click()
  await expect(one.locator('[name="stake"]')).toHaveValue('41.00')
  await one.locator('[name="stake"]').fill('50')
  await one.locator('.sb-submit').click()
  await expect(page.locator('#top-balance')).toHaveText('9,950')
  await two.locator('[data-amount="100"]').click()
  await two.getByRole('radio', { name: 'Auto cash-out' }).check()
  await two.locator('[name="target"]').fill('1.30')
  await two.locator('.sb-submit').click()
  await expect(page.locator('#top-balance')).toHaveText('9,850')
  await expect(other.locator('.sb-rows tbody tr')).toHaveCount(2)
  await expect(other.locator('.sb-rows tbody td').first()).toHaveText(/^\d\*\*\d$/)
  await expect(other.locator('#top-balance')).toHaveText('10,000')
  await page.reload()
  await expect(two.getByRole('radio', { name: 'Auto cash-out' })).toBeChecked()
  await expect(one.locator('[name="stake"]')).toHaveValue('50.00')
  await expect(page.locator('.sb-fold')).toBeDisabled()
  now += 13000
  await expect(page.locator('.sb-number')).toHaveText('1.64')
  await expect(other.locator('.sb-number')).toHaveText('1.64')
  await expect(two.locator('.sb-submit')).toContainText('Collected')
  await one.getByRole('button', { name: /Cash out/ }).click()
  await expect(page.locator('#top-balance')).toHaveText('10,062')
  await expect(other.locator('.sb-rows .sb-paid')).toHaveCount(2)

  await one.getByRole('button', { name: /Next flight/ }).click()
  await expect(one.locator('.sb-submit.sb-queued small')).toBeVisible()
  await one.locator('.sb-submit').click()
  await expect(one.locator('.sb-submit')).toContainText('Cancel next bet')
  await expect(page.locator('#top-balance')).toHaveText('10,012')
  await one.locator('.sb-submit').click()
  await expect(page.locator('#top-balance')).toHaveText('10,062')

  const queue = other.locator('[data-slot="1"] .sb-submit')
  await queue.click()
  await expect(queue).toContainText('Cancel next bet')
  await expect(other.locator('#top-balance')).toHaveText('9,996')
  await queue.click()
  await expect(other.locator('#top-balance')).toHaveText('10,000')

  now += 3000
  await expect(page.locator('.sb-stage')).toHaveAttribute('data-phase', 'ended')
  await page.locator('[data-history]').click()
  await expect(page.locator('[data-history]')).toHaveAttribute('aria-expanded', 'true')
  await page.locator('.sb-results [data-flight="1"]').click()
  await expect(page.locator('.sb-proof .sb-paid')).toContainText('verified')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'My bets' }).click()
  await expect(page.locator('.sb-rows tbody tr')).toHaveCount(2)
  await page.locator('.sb-wallet').click()
  await page.locator('a[href="#/verify/skybound-1"]').first().click()
  await page.locator('.valid').waitFor()
  await expect(page.locator('.data-list')).toContainText('2.13×')
  await other.locator('[data-tab="top"]').click()
  await expect(other.locator('.sb-rows tbody tr')).toHaveCount(2)
  await expect(other.locator('.sb-summary strong')).toHaveText('212.00')
  now += 3000
  await expect(other.locator('.sb-stage')).toHaveAttribute('data-phase', 'betting')
  await other.locator('[data-tab="previous"]').click()
  await expect(other.locator('.sb-rows tbody tr')).toHaveCount(2)
  await expect(other.locator('.sb-summary')).toContainText('2/2 Bets')
  await other.locator('[data-tab="live"]').click()
  await expect(other.locator('.sb-rows tbody tr')).toHaveCount(0)
  await other.locator('[data-act="lang"]').click()
  await other.locator('[data-language="am"]').click()
  await expect(other.locator('.sb-phase')).toHaveText('ለመነሳት')
  await expect(other.locator('[data-slot="1"] .sb-submit')).toContainText('ውርርድ አስገባ')
  assert.deepEqual(errors, [])
})
