import { getCollection } from 'astro:content'

export async function getPosts(includeDrafts = import.meta.env.DEV) {
  const posts = await getCollection('writing', ({ data }) => includeDrafts || !data.draft)
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime())
}

export function formatDate(date: Date) {
  return date.toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' })
}
