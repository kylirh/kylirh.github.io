import type { APIRoute } from 'astro'
import rss from '@astrojs/rss'
import { getPosts } from '../posts'
import { name } from '../site'

export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts(false)
  return rss({
    title: name,
    description: 'Writing about software, games, and life by Kylir Horton.',
    site: site!,
    items: posts.map(({ id, data }) => ({
      title: data.title,
      description: data.description,
      pubDate: data.date,
      link: `/writing/${id}/`,
    })),
  })
}
