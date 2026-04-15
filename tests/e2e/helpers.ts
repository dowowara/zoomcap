import { type BrowserContext, chromium } from '@playwright/test'
import path from 'path'

const DIST_PATH = path.resolve(__dirname, '../../dist')

/**
 * Startet einen Chrome-Browser mit geladener ZoomCap Extension.
 * Gibt den BrowserContext zurück.
 */
export async function launchWithExtension(): Promise<{
  context: BrowserContext
  extensionId: string
}> {
  const context = await chromium.launchPersistentContext('', {
    headless: false,
    args: [
      `--disable-extensions-except=${DIST_PATH}`,
      `--load-extension=${DIST_PATH}`,
      '--no-first-run',
      '--disable-gpu',
      '--auto-select-tab-capture-source-by-title=*',
    ],
  })

  // Extension ID ermitteln
  let extensionId = ''

  // Warten auf Service Worker
  let serviceWorker = context.serviceWorkers()[0]
  if (!serviceWorker) {
    serviceWorker = await context.waitForEvent('serviceworker')
  }

  const swUrl = serviceWorker.url()
  const match = swUrl.match(/chrome-extension:\/\/([a-z]+)\//)
  if (match) {
    extensionId = match[1]
  }

  return { context, extensionId }
}

/**
 * Öffnet das Extension-Popup in einem eigenen Tab.
 * (Playwright kann echte Popups nicht öffnen, also als Tab)
 */
export function getPopupUrl(extensionId: string): string {
  return `chrome-extension://${extensionId}/popup.html`
}

export function getEditorUrl(extensionId: string): string {
  return `chrome-extension://${extensionId}/editor.html`
}
