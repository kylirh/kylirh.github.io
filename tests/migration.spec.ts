import { expect, test } from '@playwright/test'
import { readFile, readdir } from 'node:fs/promises'

test('the build preserves archive files, domain and verification', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'Static output is shared by all browsers')
  const entries = await readdir('archive', { recursive: true, withFileTypes: true })
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.parentPath + '/' + entry.name)
  for (const file of [...files, 'CNAME', 'keybase.txt']) {
    expect((await readFile('dist/' + file)).equals(await readFile(file)), file).toBe(true)
  }
})

test('public pages omit unlisted links and the archive index works', async ({ page, request }) => {
  for (const route of ['/', '/projects/', '/projects/dark-war/']) {
    await page.goto(route)
    await expect(page.locator('a[href^="/archive"],a[href^="/wishlist"]')).toHaveCount(0)
  }
  await page.goto('/archive/')
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
  const links = await page
    .locator('main a')
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href')!))
  expect(links.length).toBeGreaterThan(0)
  for (const link of links) expect((await request.get(link)).status(), link).toBe(200)
})

test('wishlist filters work on a small screen with a keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/wishlist/')
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
  for (const [name, count] of Object.entries({
    Books: 3,
    Tech: 4,
    Photography: 3,
    Outdoors: 2,
    All: 12,
  })) {
    const filter = page.getByRole('button', { name, exact: true })
    await filter.press('Enter')
    await expect(filter).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('status')).toHaveText(count + ' items')
    await expect(page.locator('main li:visible')).toHaveCount(count)
  }
  const fits = await page.evaluate(() => {
    const root = document.documentElement
    return root.scrollWidth <= root.clientWidth
  })
  expect(fits).toBe(true)
})

test('error screen handles missing nested URLs with a dedicated 404 bitmap', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/error/')
  await expect(page.locator('h1')).toContainText('Something broke')
  const response = await page.goto('/no/such/page/')
  expect(response?.status()).toBe(404)
  await expect(page.locator('main')).toContainText('404')
  await expect(page.locator('main img')).toHaveJSProperty('naturalWidth', 32)
  await expect(page.locator('h1')).toHaveText('Dang! Page not found.')
  await expect(page.locator('.pixels span')).toHaveCount(75)
  await expect(page.locator('main a')).toHaveCount(0)
})

test('browser navigation reaches nested archive files and legacy assets', async ({ page }) => {
  await page.goto('/archive/bworld/')
  await page.getByRole('link', { name: /Eat A Meal/i }).click()
  await expect(page).toHaveURL('/archive/bworld/meal.html')
  await expect(page).toHaveTitle('Eat Yer Bacon!')
  await expect
    .poll(() =>
      page.evaluate(() => Array.from(document.images).every((img) => img.naturalWidth > 0)),
    )
    .toBe(true)
  await page.goto('/archive/beginning/02.html')
  await page.locator('a[href="03.html"]').click()
  await expect(page).toHaveURL('/archive/beginning/03.html')
  await page.goto('/dropbox.html')
  await expect(page.locator('main a')).toHaveAttribute('href', 'mailto:hello@kylir.com')
})
