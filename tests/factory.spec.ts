import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
const snapshot = JSON.parse(readFileSync('public/factory-snapshot.json', 'utf8'))
test('public saved report fits a phone, filters jobs and links only to public work', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.route('**/factory-source.json', (r) => r.fulfill({ json: { url: '' } }))
  await page.goto('/factory/')
  await expect(page.locator('#signal')).toHaveText('Saved snapshot')
  await expect(page.locator('#providers .meters')).toHaveCount(4)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Attention' }).click()
  await page.locator('#jobs summary').filter({ hasText: 'Atmospheric lighting' }).click()
  await expect(page.getByText(/checkout changed/)).toBeVisible()
  await expect(page.getByRole('link', { name: /Issue #48/ })).toHaveAttribute(
    'href',
    'https://github.com/kylirh/dark-war/issues/48',
  )
  await page.getByRole('button', { name: 'Merged' }).click()
  await page.locator('#jobs summary').first().click()
  await expect(page.getByRole('link', { name: /Commit / }).first()).toHaveAttribute(
    'href',
    /^https:\/\/github.com\/kylirh\/dark-war\/commit\/[a-f0-9]{40}$/,
  )
})
test('live updates ignore older snapshots and unsafe payloads', async ({ page }) => {
  const url = 'https://demo-factory.firebaseio.com'
  await page.route('**/factory-source.json', (r) => r.fulfill({ json: { url } }))
  const live = {
    ...snapshot,
    generatedAt: Math.max(Date.now(), snapshot.generatedAt + 1),
    jobs: [{ ...snapshot.jobs[0], title: 'Live task', status: 'active' }],
  }
  await page.route(url + '/**', (r) =>
    r.fulfill({ json: live, headers: { 'access-control-allow-origin': '*' } }),
  )
  await page.addInitScript(() => {
    class Events extends EventTarget {
      constructor() {
        super()
        window.addEventListener('report', (e) =>
          this.dispatchEvent(
            new MessageEvent('put', {
              data: JSON.stringify({ path: '/', data: (e as CustomEvent).detail }),
            }),
          ),
        )
        document.documentElement.dataset.connected = 'true'
      }
      close() {}
    }
    Object.defineProperty(window, 'EventSource', { value: Events })
  })
  await page.goto('/factory/')
  await expect(page.locator('html')).toHaveAttribute('data-connected', 'true')
  const send = (data: unknown) =>
    page.evaluate((d) => window.dispatchEvent(new CustomEvent('report', { detail: d })), data)
  await send(live)
  await expect(page.locator('#signal')).toHaveText('Live updates')
  await send(snapshot)
  await expect(page.locator('#jobs strong')).toHaveText('Live task')
  await send({
    ...live,
    generatedAt: live.generatedAt + 1,
    jobs: [{ ...live.jobs[0], title: '<img onerror=alert(1)>' }],
  })
  await expect(page.locator('#jobs img')).toHaveCount(0)
  await expect(page.locator('#jobs strong')).toHaveText('Live task')
})
test('Scriptable package runs with cached, offline and fresh reports', async () => {
  const script = readFileSync('public/Dark-Factory.js', 'utf8')
  expect(JSON.parse(readFileSync('public/Dark-Factory.scriptable', 'utf8')).script).toBe(script)
  let cache = ''
  for (const mode of ['offline', 'live', 'cached']) {
    const lines: string[] = []
    class Box {
      addText(s: string) {
        lines.push(s)
        return {}
      }
      addStack() {
        return new Box()
      }
      addSpacer() {}
      setPadding() {}
      layoutVertically() {}
    }
    await runInNewContext('(async()=>{' + script + '})()', {
      FileManager: {
        local: () => ({
          joinPath: () => '',
          documentsDirectory: () => '',
          readString: () => cache,
          writeString: (_: string, s: string) => (cache = s),
        }),
      },
      Request: class {
        url: string
        constructor(url: string) {
          this.url = url
        }
        async loadJSON() {
          if (mode !== 'live') throw Error()
          return this.url.endsWith('source.json')
            ? { url: 'https://demo.firebaseio.com' }
            : { ...snapshot, generatedAt: Date.now() }
        }
      },
      ListWidget: Box,
      Color: class {},
      Font: { systemFont: () => '', boldSystemFont: () => '' },
      Script: { setWidget: () => {}, complete: () => {} },
      config: { runsInWidget: true, widgetFamily: mode === 'cached' ? 'large' : 'medium' },
    })
    expect(lines).toContain(mode === 'offline' ? 'Open dashboard for status' : 'Codex')
  }
})
