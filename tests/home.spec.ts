import { expect, test } from '@playwright/test'
import { writingFiles } from './writing-files'
import AxeBuilder from '@axe-core/playwright'

test('production exposes the featured project and only published writing', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('response', (response) => {
    if (response.status() >= 400) errors.push(response.url())
  })
  await page.goto('/')
  await expect(page.locator('h1')).toHaveText('I am Kylir')
  const hasWriting = writingFiles().some((entry) => !entry.draft)
  await expect(page.locator('#writing')).toHaveCount(hasWriting ? 1 : 0)
  await expect(page.locator('header a[href="/writing/"]')).toHaveCount(hasWriting ? 1 : 0)
  await expect(page.locator('.dither canvas')).toHaveCSS('image-rendering', 'pixelated')
  await expect(page.locator('.play')).toHaveAttribute('href', 'https://darkwar.kylir.com/')
  await expect(page.getByText('Behind the Game')).toHaveCount(0)
  await expect(page.locator('.project .entry-title a')).toHaveAttribute(
    'href',
    '/projects/dark-war/',
  )
  await page.locator('.project .frame').click({ position: { x: 20, y: 25 }, force: true })
  await expect(page.locator('h1')).toHaveText('Dark War')
  await page.getByRole('link', { name: 'Kylir Horton' }).click()
  await expect(page.locator('h1')).toHaveText('I am Kylir')
  expect(errors).toEqual([])
})

test('keyboard reveals one branch at a time without removing other choices', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const intro = page.locator('h1')
  await intro.getByRole('button', { name: 'Kylir' }).press('Enter')
  await expect(intro).toHaveText('I am Kylir. I like to write software and build games.')
  for (const word of ['games', 'Dark War', 'software', 'web', 'Mission Thunderbolt', 'roguelike']) {
    const button = intro.getByRole('button', { name: word, exact: true })
    await button.press('Space')
    await expect(button).toHaveCount(0)
  }
  await expect(intro).toHaveText(
    'I am Kylir. I like to write software for the web in TypeScript and build games. Right now I’m working on Dark War, a roguelike about making a ruined world feel like home. It started as a love letter to Mission Thunderbolt, a game I loved as a kid.',
  )
  await expect(page.locator('[role=status]')).toHaveText((await intro.textContent())!)
  await expect(intro.locator('button')).toHaveCount(0)
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test('theme follows the system until overridden and persists across reloads', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  const root = page.locator('html')
  await expect(root).toHaveCSS('color-scheme', 'dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(root).toHaveCSS('color-scheme', 'light')
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await page.reload()
  await expect(root).toHaveCSS('color-scheme', 'dark')
})

test('mobile menu, glass surfaces and expanded introduction fit narrow screens', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const menu = page.getByRole('button', { name: 'Menu' })
  await menu.press('Enter')
  await expect(page.getByRole('link', { name: 'Projects' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await page.getByRole('button', { name: 'Kylir' }).click()
  await page.locator('h1').evaluate((h) => {
    for (let i = 0; i < 6; i++) h.querySelector('button')?.click()
  })
  for (const width of [320, 390, 740, 741, 820, 1360]) {
    await page.setViewportSize({ width, height: 800 })
    await expect.poll(() => page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true)
  }
  await page.evaluate(() => window.scrollTo(0, 250))
  await expect(page.locator('header')).toHaveCSS('position', 'fixed')
  await expect(page.locator('footer')).toHaveCSS('position', 'static')
  await expect
    .poll(() => page.locator('.dither').evaluate((el) => el.getBoundingClientRect().top))
    .toBeLessThan(0)
})

test('automated accessibility checks in both themes', async ({ page }) => {
  await page.goto('/')
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    const report = await new AxeBuilder({ page }).analyze()
    expect(
      report.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) })),
    ).toEqual([])
  }
})
test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 360, height: 720 } })
  test('full introduction and navigation are available', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('h1')).toContainText('Mission Thunderbolt')
    await expect(page.getByRole('link', { name: 'Projects' })).toBeVisible()
  })
})

test('the play row stays independent and the social links fit on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const frame = () =>
    page.locator('.dither canvas').evaluate((el) => (el as HTMLCanvasElement).toDataURL())
  const first = await frame()
  await expect.poll(frame).not.toBe(first)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const still = await frame()
  await page.waitForTimeout(200)
  expect(await frame()).toBe(still)
  await expect(page.locator('.social a')).toHaveCount(8)
  await expect(page.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
    'href',
    'https://www.linkedin.com/in/kylir/',
  )
  const fits = await page.evaluate(() => {
    const root = document.documentElement
    return root.scrollWidth <= root.clientWidth
  })
  expect(fits).toBe(true)
  await page.locator('.links').click({ position: { x: 240, y: 20 } })
  await expect(page).toHaveURL('/')
  await page.route('https://darkwar.kylir.com/', (route) => route.fulfill({ body: 'Dark War' }))
  await page.getByRole('link', { name: 'Play the Game' }).click()
  await expect(page).toHaveURL('https://darkwar.kylir.com/')
})
