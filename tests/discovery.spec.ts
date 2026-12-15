import { expect, test } from '@playwright/test'
import { writingFiles } from './writing-files'

test('public identity, canonical links and discovery files agree', async ({ page, request }) => {
  await page.goto('/')
  const graph = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText())[
    '@graph'
  ]
  expect(
    graph.find((entry: { '@type': string }) => entry['@type'] === 'Person').sameAs,
  ).toHaveLength(8)
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'https://kylir.com/')
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    'https://kylir.com/share/home.png',
  )
  await expect(page.locator('link[type="application/rss+xml"]')).toHaveAttribute('href', '/rss.xml')
  for (const path of ['/sitemap.xml', '/rss.xml']) {
    const response = await request.get(path)
    expect(response.ok()).toBe(true)
    const xml = await response.text()
    const root = await page.evaluate(
      (source) =>
        new DOMParser().parseFromString(source, 'application/xml').documentElement.tagName,
      xml,
    )
    expect(root).toBe(path === '/sitemap.xml' ? 'urlset' : 'rss')
    expect(xml).not.toMatch(/wishlist|archive|dropbox|transitions/)
    for (const { file, draft } of writingFiles()) {
      const slug = file.replace(/\.md$/, '')
      expect(xml.includes('/writing/' + slug + '/')).toBe(!draft)
    }
    if (root === 'urlset') expect(xml).toContain('https://kylir.com/projects/dark-war/')
  }
})

test('unlisted pages omit analytics and rich previews', async ({ page }) => {
  for (const path of ['/archive/', '/wishlist/', '/error/', '/dropbox/', '/missing-article/']) {
    await page.goto(path)
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
    await expect(
      page.locator('meta[property="og:url"],script[type="application/ld+json"],script[data-code]'),
    ).toHaveCount(0)
  }
})

test('social labels expand on hover and fit on narrow screens with keyboard focus', async ({
  page,
}) => {
  await page.goto('/')
  const link = page.getByRole('link', { name: 'Instagram' })
  const label = link.locator('.label')
  await expect(label).toHaveCSS('opacity', '0')
  await link.hover()
  await expect(label).toHaveCSS('opacity', '1')
  await expect(label).toHaveText('Instagram')
  await page.mouse.move(0, 0)
  await page.setViewportSize({ width: 320, height: 700 })
  await page.keyboard.press('Tab')
  const linkedin = page.getByRole('link', { name: 'LinkedIn' })
  await linkedin.focus()
  await expect(linkedin.locator('.label')).toHaveCSS('opacity', '1')
  await expect
    .poll(() => linkedin.locator('.label span').evaluate((el) => el.clientWidth >= el.scrollWidth))
    .toBe(true)
  const fits = await page.evaluate(() => {
    const root = document.documentElement
    return root.scrollWidth <= root.clientWidth
  })
  expect(fits).toBe(true)
})

test('the production build ships the staircase wipe without the demo', async ({
  page,
  request,
}) => {
  const masks = await request.get('/pixels.css')
  expect(masks.headers()['content-type']).toContain('text/css')
  const css = await masks.text()
  expect(css).toContain('@keyframes stairs')
  expect(css.match(/mask-image/g)).toHaveLength(9)
  expect(css).not.toMatch(/iris|dissolve/)
  expect((await request.get('/transitions/')).status()).toBe(404)
  await page.goto('/?transition=iris')
  await expect(page.locator('html')).not.toHaveAttribute('data-effect')
  await expect(page.locator('link[href="/pixels.css"]')).toHaveCount(1)
})
