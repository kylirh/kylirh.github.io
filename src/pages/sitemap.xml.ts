import type { APIRoute } from 'astro'
import { getCollection } from 'astro:content'
import { getPosts } from '../posts'

// Only public collections belong here. The archive is copied separately.
export const GET: APIRoute = async ({ site }) => {
  const projects = await getCollection('projects')
  const posts = await getPosts(false)
  const paths = ['/', '/projects/', '/factory/', ...projects.map(({ id }) => `/projects/${id}/`)]
  if (posts.length) paths.push('/writing/', ...posts.map(({ id }) => `/writing/${id}/`))
  const urls = paths.map(
    (path) => `<url><loc>${new URL(path, site).href.replaceAll('&', '&amp;')}</loc></url>`,
  )
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('\n')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  )
}
