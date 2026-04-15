import { test, expect } from '@playwright/test'
import { launchWithExtension, getPopupUrl, getEditorUrl } from './helpers'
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

test.describe('Extension Loading', () => {
  test('extension loads with valid service worker', async () => {
    expect(extensionId).toBeTruthy()
    expect(extensionId.length).toBeGreaterThan(10)
  })

  test('popup page renders correctly', async () => {
    const page = await context.newPage()
    await page.goto(getPopupUrl(extensionId))
    await page.waitForLoadState('domcontentloaded')

    // Logo vorhanden
    const logo = page.locator('.logo')
    await expect(logo).toHaveText('ZoomCap')

    // Status anzeigt "Ready"
    const status = page.locator('#status-text')
    await expect(status).toContainText('Ready')

    // Start Recording Button vorhanden
    const recordBtn = page.locator('#record-btn')
    await expect(recordBtn).toBeVisible()
    await expect(recordBtn).toHaveText('Start Recording')

    await page.close()
  })

  test('popup has all settings controls', async () => {
    const page = await context.newPage()
    await page.goto(getPopupUrl(extensionId))
    await page.waitForLoadState('domcontentloaded')

    // FPS Select
    const fpsSelect = page.locator('#fps-select')
    await expect(fpsSelect).toBeVisible()
    const fpsOptions = await fpsSelect.locator('option').allTextContents()
    expect(fpsOptions).toContain('30 fps')
    expect(fpsOptions).toContain('60 fps')

    // Resolution Select
    const resSelect = page.locator('#resolution-select')
    await expect(resSelect).toBeVisible()

    // Quality Select
    const qualitySelect = page.locator('#quality-select')
    await expect(qualitySelect).toBeVisible()

    // Audio Toggle (checkbox ist hidden, toggle-slider ist sichtbar)
    const audioToggle = page.locator('.toggle').first()
    await expect(audioToggle).toBeVisible()

    // Webcam Toggle
    const webcamToggle = page.locator('#webcam-toggle')
    await expect(webcamToggle).toBeAttached()

    // Zoom Factor Slider
    const zoomSlider = page.locator('#zoom-factor')
    await expect(zoomSlider).toBeVisible()

    // Trigger Mode Select
    const triggerSelect = page.locator('#trigger-mode')
    await expect(triggerSelect).toBeVisible()

    await page.close()
  })

  test('popup settings persist after reload', async () => {
    const page = await context.newPage()
    await page.goto(getPopupUrl(extensionId))
    await page.waitForLoadState('domcontentloaded')

    // FPS auf 30 setzen
    await page.locator('#fps-select').selectOption('30')
    // Warten bis Settings gespeichert
    await page.waitForTimeout(500)

    // Seite neu laden
    await page.reload()
    await page.waitForLoadState('domcontentloaded')

    // FPS sollte immer noch 30 sein
    const fpsValue = await page.locator('#fps-select').inputValue()
    expect(fpsValue).toBe('30')

    // Zurücksetzen
    await page.locator('#fps-select').selectOption('60')
    await page.waitForTimeout(200)
    await page.close()
  })

  test('editor page loads with "no recording" message', async () => {
    const page = await context.newPage()
    await page.goto(getEditorUrl(extensionId))
    await page.waitForLoadState('domcontentloaded')

    // Ohne Aufnahme sollte eine Meldung erscheinen
    const loading = page.locator('#loading')
    // Warten bis entweder "No recording" oder Editor sichtbar
    await page.waitForTimeout(2000)

    const loadingText = await loading.textContent()
    const editorVisible = await page.locator('#editor').isVisible()

    // Entweder "No recording found" ODER Editor ist sichtbar (falls alte Aufnahme da)
    expect(loadingText?.includes('No recording') || editorVisible).toBeTruthy()

    await page.close()
  })
})

test.describe('Popup State Management', () => {
  test('settings sections are properly grouped', async () => {
    const page = await context.newPage()
    await page.goto(getPopupUrl(extensionId))
    await page.waitForLoadState('domcontentloaded')

    const sections = page.locator('.settings-section')
    const count = await sections.count()
    expect(count).toBeGreaterThanOrEqual(3) // Recording, Audio, Zoom

    const labels = await page.locator('.settings-label').allTextContents()
    expect(labels.map(l => l.toLowerCase())).toEqual(
      expect.arrayContaining(['recording', 'audio & webcam', 'zoom'])
    )

    await page.close()
  })

  test('zoom slider updates display value', async () => {
    const page = await context.newPage()
    await page.goto(getPopupUrl(extensionId))
    await page.waitForLoadState('domcontentloaded')

    const slider = page.locator('#zoom-factor')
    const display = page.locator('#zoom-value')

    // Initial Value (kann "2x" oder "2.0x" sein)
    const initialValue = await display.textContent()
    expect(initialValue).toMatch(/\d+(\.\d+)?x/)

    // Slider ändern (range inputs brauchen evaluate statt fill)
    await slider.evaluate((el: HTMLInputElement) => {
      el.value = '3.0'
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })

    const newValue = await display.textContent()
    expect(newValue).toContain('3')

    await page.close()
  })
})
