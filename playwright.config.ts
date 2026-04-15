import { defineConfig } from '@playwright/test'
import path from 'path'

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  retries: 0,
  use: {
    headless: false, // Chrome Extensions brauchen headed mode
  },
  projects: [
    {
      name: 'chrome-extension',
      use: {
        // Chrome mit Extension laden
        launchOptions: {
          args: [
            `--disable-extensions-except=${path.resolve(__dirname, 'dist')}`,
            `--load-extension=${path.resolve(__dirname, 'dist')}`,
            '--no-first-run',
            '--disable-gpu',
          ],
        },
        channel: undefined, // Eigenen Chromium nutzen
      },
    },
  ],
})
