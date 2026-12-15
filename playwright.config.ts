import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4389'
export default defineConfig({
  testDir: 'tests',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: (['chromium', 'firefox', 'webkit'] as const).map((browserName) => ({
    name: browserName,
    use: { browserName },
  })),
  webServer: { command: 'pnpm preview --ignore-lock --host 127.0.0.1 --port 4389', url: baseURL },
})
