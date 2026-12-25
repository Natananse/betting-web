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
  async (t) => {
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
      await page.getByRole('heading', { name: 'RECENT BIG WINS' }).waitFor()
      await page.evaluate(() => navigator.serviceWorker.ready)
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
      const gameAssets = await page.evaluate(() =>
        performance
          .getEntriesByType('resource')
          .map((x) => x.name)
          .filter((n) => /\/assets\/(game|dice|slots|crash|hen-road)-/.test(n)),
      )
      assert.equal(gameAssets.length, 0)
      await t.test('search and category filters distinguish previews from playable originals', async () => {
        const shelves = page.locator('#lobby-shelves')
        const categories = page.locator('.category-track')
        const search = page.getByRole('searchbox', { name: 'Find a Game' })
        async function checkPreview(title, localName, href) {
          await shelves.getByRole('button', { name: title, exact: true }).click()
          const modal = page.locator('#modal')
          await modal.getByRole('heading', { name: title }).waitFor()
          assert.match(await modal.innerText(), /preview/i)
          assert.equal(await modal.getByRole('link', { name: localName }).getAttribute('href'), href)
          assert.equal(await modal.locator('[data-start]').count(), 0)
          await page.keyboard.press('Escape')
          await modal.waitFor({ state: 'hidden' })
        }
        await shelves.locator('[data-view-all="hot"]').click()
        assert.equal(await categories.getByRole('button', { name: 'Hot', pressed: true }).count(), 1)
        await search.fill('road')
        const captions = await shelves.locator('.shelf-caption').allTextContents()
        assert.deepEqual(captions.sort(), ['Chicken Road 2', 'Fish Road', 'Hen Road'])
        await shelves.locator('a[href="#/game/hen-road"]').waitFor()
        await checkPreview('Chicken Road 2', /Hen Road/, '#/game/hen-road')
        await search.fill('Aviator')
        await shelves.locator('a[href="#/game/skybound"]').waitFor()
        await search.fill('Highland Flight')
        await shelves.getByRole('heading', { name: 'No games found' }).waitFor()
        await shelves.getByRole('button', { name: 'Clear filters' }).click()
        await search.fill('Aviator')
        const aviator = shelves.getByRole('link', { name: 'Aviator', exact: true })
        assert.equal(await aviator.getAttribute('href'), '#/game/aviator')
        const flight = shelves.getByRole('link', { name: 'Highland Flight' })
        assert.equal(await flight.getAttribute('href'), '#/game/crash')
        await categories.getByRole('button', { name: 'Originals' }).click()
        assert.equal(await shelves.locator('[data-local-game]').count(), 15)
        assert.equal(await search.inputValue(), '')
        await categories.getByRole('button', { name: 'Lobby' }).click()
      })
      await t.test('menu is keyboard accessible and the coupon opens its promotion', async () => {
        const menu = page.getByRole('button', { name: 'Menu', exact: true })
        await menu.focus()
        await page.keyboard.press('Enter')
        const drawer = page.getByRole('dialog', { name: 'Menu', exact: true })
        await drawer.getByRole('link', { name: 'My wallet' }).waitFor()
        await page.keyboard.press('Tab')
        assert.ok(await drawer.evaluate(el => el.contains(document.activeElement)))
        await page.keyboard.press('Escape')
        await drawer.waitFor({ state: 'hidden' })
        assert.ok(await menu.evaluate(el => el === document.activeElement))
        await page.locator('[data-promo="coupon"]').click()
        const modal = page.locator('#modal')
        await modal.getByRole('heading', { name: 'COUPON' }).waitFor()
        await modal.getByRole('button', { name: 'Daily bonus' }).waitFor()
        await page.keyboard.press('Escape')
        await modal.waitFor({ state: 'hidden' })
      })
      await page.locator('[data-act="age"]:visible').first().click()
      await page.locator('[data-act="agree"]').click()
      await page.waitForFunction(
        () => !document.querySelector('#modal').open && localStorage.getItem('eat.age') === '18+',
      )
      await page.locator('[data-act="lang"]:visible').click()
      await page.locator('[data-language="am"]').click()
      await page.waitForFunction(() => document.documentElement.lang === 'am')
      assert.match(await page.locator('#wins-title').innerText(), /[\u1200-\u137f]/u)
      await page.getByRole('link', { name: 'የዶሮ መንገድ' }).first().waitFor()
      await page.locator('[data-act="lang"]:visible').click()
      await page.locator('[data-language="en"]').click()
      await page.locator('[data-fav="dice"]').click()
      await page.locator('[data-fav="dice"][aria-pressed="true"]').waitFor()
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
      await page.waitForFunction(() => document.querySelectorAll('.tool-table tbody tr').length === 15)
      await page.locator('[data-do="stats"]').click()
      await page.getByText('Neon Dice', { exact: true }).waitFor()
      await page.goto(url + '/#/lobby')
      await context.setOffline(true)
      await page.reload()
      await page.locator('#wins-title').waitFor()
      const ids = await page.locator('[data-local-game]').evaluateAll(cards => cards.map(card => card.dataset.localGame))
      assert.equal(new Set(ids).size, 15)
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
