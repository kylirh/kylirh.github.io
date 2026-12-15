import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const summary = <T extends z.ZodType>(artwork: T) =>
  z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    artwork,
    alt: z.string().min(1),
  })

const projects = defineCollection({
  loader: glob({ base: './src/content/projects', pattern: '**/*.md' }),
  schema: ({ image }) => summary(image()).extend({ url: z.url(), action: z.string().min(1) }),
})
const writing = defineCollection({
  loader: glob({ base: './src/content/writing', pattern: '**/*.md' }),
  schema: ({ image }) =>
    summary(image()).extend({ date: z.coerce.date(), draft: z.boolean().default(false) }),
})
export const collections = { projects, writing }
