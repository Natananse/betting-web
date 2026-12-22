import assert from 'node:assert/strict'
import { once } from 'node:events'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { chromium } from '@playwright/test'
import catalog from '../../artwork/covers.json' with { type: 'json' }
import { createApp } from '../../server/app.mjs'

test('lobby thumbnails, gallery posters and the collection download resolve in production', async () => {
  const service = createApp()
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
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
    page.setDefaultTimeout(7500)
    await page.goto(origin, { waitUntil: 'networkidle' })
    const thumbnails = await page.locator('[data-local-game] img').evaluateAll(async (images) =>
      Promise.all(images.map(async (img) => {
        img.loading = 'eager'
        await img.decode()
        return new URL(img.currentSrc).pathname
      })),
    )
    const playable = catalog.filter((cover) => cover.game)
    assert.deepEqual([...new Set(thumbnails)].sort(), playable.map((cover) => '/art/thumbs/' + cover.id + '.webp').sort())

    await page.locator('.cover-art-link').click()
    const posters = page.locator('.poster')
    await posters.first().waitFor()
    const downloaded = await posters.evaluateAll(async (cards) =>
      Promise.all(cards.map(async (card) => {
        const link = card.querySelector('a[download]')
        const img = card.querySelector('img')
        img.loading = 'eager'
        await img.decode()
        const response = await fetch(link.href)
        const bytes = await response.arrayBuffer()
        const fourCC = new TextDecoder('ascii')
        return {
          filename: link.download,
          title: img.alt,
          size: [img.naturalWidth, img.naturalHeight],
          sameImage: img.currentSrc === link.href,
          signature: fourCC.decode(bytes.slice(0, 4)) + fourCC.decode(bytes.slice(8, 12)),
        }
      })),
    )
    assert.deepEqual(downloaded, catalog.map((cover) => ({
      filename: cover.id + '.webp',
      title: cover.title,
      size: [640, 640],
      sameImage: true,
      signature: 'RIFFWEBP',
    })))

    await page.getByRole('button', { name: 'Flight', exact: true }).click()
    assert.equal(await posters.count(), catalog.filter((cover) => cover.group === 'flight').length)
    await page.getByRole('searchbox').fill('Aviator')
    assert.deepEqual(await posters.locator('h3').allTextContents(), ['Highland Flight'])

    const [archive] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: /Download collection/i }).click(),
    ])
    assert.equal(archive.suggestedFilename(), 'eat-bet-cover-art.zip')
    const contents = readFileSync(await archive.path())
    assert.equal(contents.readUInt32LE(0), 0x04034b50, 'Expected a ZIP local file header')
    assert.ok(contents.equals(readFileSync('public/downloads/eat-bet-cover-art.zip')))
  } finally {
    await browser?.close()
    await service.close()
  }
})
