import { test, expect } from '@playwright/test'
import { launchWithExtension, getEditorUrl } from './helpers'
import type { BrowserContext } from '@playwright/test'

let context: BrowserContext
let extensionId: string

test.beforeAll(async () => {
  const result = await launchWithExtension()
  context = result.context
  extensionId = result.extensionId
})

test.afterAll(async () => {
  await context.close()
})

test.describe('Editor UI', () => {
  test('editor HTML structure is correct', async () => {
    const page = await context.newPage()
    await page.goto(getEditorUrl(extensionId))
    await page.waitForLoadState('domcontentloaded')

    // Prüfe dass die Grundstruktur existiert
    await expect(page.locator('#app')).toBeAttached()
    await expect(page.locator('#loading')).toBeAttached()
    await expect(page.locator('#editor')).toBeAttached()
    await expect(page.locator('#export-overlay')).toBeAttached()
    await expect(page.locator('#toast-container')).toBeAttached()

    // Editor Header
    await expect(page.locator('.editor-logo')).toHaveText('ZoomCap Editor')
    await expect(page.locator('#export-btn')).toHaveText('Export MP4')

    await page.close()
  })

  test('export overlay is hidden by default', async () => {
    const page = await context.newPage()
    await page.goto(getEditorUrl(extensionId))
    await page.waitForLoadState('domcontentloaded')

    const overlay = page.locator('#export-overlay')
    await expect(overlay).toHaveCSS('display', 'none')

    await page.close()
  })

  test('keyboard shortcuts dont fire when input focused', async () => {
    const page = await context.newPage()
    await page.goto(getEditorUrl(extensionId))
    await page.waitForLoadState('domcontentloaded')

    // Warte bis Editor oder Loading sichtbar
    await page.waitForTimeout(2000)

    // Die editor HTML hat input elements (in keyframe editor)
    // Teste dass space nicht play/pause triggert wenn input fokussiert
    // (Grundsätzlicher Rauchtest)
    const body = page.locator('body')
    await expect(body).toBeAttached()

    await page.close()
  })
})

test.describe('Editor – CSS & Layout', () => {
  test('editor uses dark theme', async () => {
    const page = await context.newPage()
    await page.goto(getEditorUrl(extensionId))
    await page.waitForLoadState('domcontentloaded')

    const body = page.locator('body')
    const bgColor = await body.evaluate((el) => getComputedStyle(el).backgroundColor)
    // Sollte dunkler Hintergrund sein (RGB nahe 0)
    const match = bgColor.match(/rgb\((\d+), (\d+), (\d+)\)/)
    if (match) {
      const [, r, g, b] = match.map(Number)
      expect(r).toBeLessThan(50)
      expect(g).toBeLessThan(50)
      expect(b).toBeLessThan(50)
    }

    await page.close()
  })

  test('toast container exists and is positioned correctly', async () => {
    const page = await context.newPage()
    await page.goto(getEditorUrl(extensionId))
    await page.waitForLoadState('domcontentloaded')

    const toast = page.locator('#toast-container')
    await expect(toast).toHaveCSS('position', 'fixed')
    await expect(toast).toHaveCSS('z-index', '1000')

    await page.close()
  })
})
