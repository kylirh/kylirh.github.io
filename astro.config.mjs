import { URL } from 'node:url'
import { cp, glob, readFile, readdir, unlink } from 'node:fs/promises'
import { defineConfig } from 'astro/config'
import sirv from 'sirv'

// The archive contains old HTML, scripts and non-UTF-8 files. Serve it verbatim.
const archive = new URL('./archive/', import.meta.url)
// Old HTML uses uppercase image extensions and references a missing shared stylesheet.
const aliases = new Map([
  ['race/styles.css', 'k-ninja/styles.css'],
  ...['bacon01', 'bacon2', 'me02', 'piggy', 'pigop'].map((name) => [
    `bworld/${name}.JPG`,
    `bworld/${name}.jpg`,
  ]),
])

// Astro emits original collection artwork even for unpublished entries. Only
// prune generated raster files with no references anywhere in the static site.
async function pruneUnusedImages(dir) {
  const assets = new URL('_astro/', dir)
  const unused = new Set(
    (await readdir(assets)).filter((file) => /\.(png|webp|jpe?g|avif|gif)$/i.test(file)),
  )
  for await (const file of glob('**/*.{html,xml,css,js,json}', { cwd: dir })) {
    const text = await readFile(new URL(file, dir), 'utf8')
    for (const image of unused) {
      if (text.includes(image)) unused.delete(image)
    }
  }
  for (const file of unused) await unlink(new URL(file, assets))
}

export default defineConfig({
  site: 'https://kylir.com',
  trailingSlash: 'ignore',
  devToolbar: { enabled: false },
  vite: {
    plugins: [
      {
        name: 'serve-archive',
        enforce: 'post',
        configureServer(server) {
          return () => {
            const stack = server.middlewares.stack
            const serve = sirv('archive', { dev: true })
            // Astro blocks browser navigation to root-level files before normal middleware.
            // Mount just /archive before that check, keeping the fetch metadata check first.
            const guard = stack.findIndex((layer) => layer.handle.name === 'devRouteGuard')
            const handle = (req, res, next) => {
              const source = aliases.get(req.url?.slice(1))
              if (source) req.url = '/' + source
              serve(req, res, next)
            }
            stack.splice(guard < 0 ? 0 : guard, 0, { route: '/archive', handle })
          }
        },
      },
    ],
  },
  integrations: [
    {
      name: 'static-output',
      hooks: {
        'astro:build:done': async ({ dir }) => {
          await pruneUnusedImages(dir)
          // Write the spellings used in the HTML first. Preview indexes paths by
          // exact case even on Macs where .jpg and .JPG share one directory entry.
          const output = new URL('archive/', dir)
          for (const [alias, source] of aliases) {
            await cp(new URL(source, archive), new URL(alias, output))
          }
          await cp(archive, output, { recursive: true, force: false })
          for (const file of ['CNAME', 'keybase.txt']) {
            await cp(new URL(file, import.meta.url), new URL(file, dir))
          }
        },
      },
    },
  ],
})
