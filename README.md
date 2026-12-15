# kylir.com

Astro generates a static site in `dist/`. The GitHub Actions workflow verifies
pull requests. Main branch builds publish the verified output through GitHub Pages.

## Run locally

Use Node 24.14 or newer and the pnpm version in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:4321](http://localhost:4321/). Development includes the sample writing
entries at [/writing/](http://localhost:4321/writing/). A production build excludes drafts and hides Writing when there are no public posts.

## Verify changes

```sh
pnpm exec playwright install chromium firefox webkit
pnpm verify
```

Verification checks formatting, linting and strict types, builds the static site, then
tests the compiled pages in three browser engines with Playwright and axe. Run
`pnpm format` to format the new site. Run `pnpm build` and `pnpm preview` to inspect
the production output locally. Test servers use port 4389.

## Where things live

- `src/layouts/Site.astro` provides metadata, shared navigation, the theme and footer.
- `src/site.ts` holds public contact and profile data.
- `src/content/` contains Markdown validated by `src/content.config.ts`. Project filenames
  determine URLs. Keep published filenames stable. Mark unpublished writing with
  `draft: true` and keep draft artwork in `src/assets/`.
- `src/components/Introduction.astro` contains the full readable introduction. Each
  `data-opens` attribute names the inline phrase to reveal. Use unique IDs and preserve
  punctuation when reading the sentence with any subset of phrases expanded.
- `src/scripts/` handles one-way text expansion, motion and the scrolling dither.
  Theme and menu behavior live in the header. No application server is required.
- `src/styles/` contains the palette, typography and page styles. Serve font and icon
  licenses alongside the assets in `public/licenses/`.
- Everything in `public/` is copied to the build. Keep private material out of it.

## Preserved URLs

- Edit the wishlist in `src/data/wishlist.ts`. Prices are static. Without JavaScript,
  all items remain visible.
- Keep `archive/` byte-for-byte intact. The integration in `astro.config.mjs` serves
  it during development and copies it into the build alongside the generated index.
  Edit the directory listing in `src/pages/archive.astro`.
- The wishlist and archive index use `noindex,nofollow`. Keep both paths out of
  public navigation, feeds, sitemaps and analytics. Anyone with the URL can read
  these files. Original archive pages retain their original metadata.
- `src/components/ErrorScreen.astro` serves both the generic `/error/` page and
  `404.html` for missing URLs. Other HTTP errors depend on the host.
- The build copies `CNAME` and `keybase.txt` from the repository root.

## Discovery and analytics

The public sitemap at `/sitemap.xml` lists projects and published writing. The RSS
feed at `/rss.xml` stays empty until the first article is published. Both exclude
drafts even during development. Shared previews and JSON-LD live in
`src/components/Metadata.astro`. Update `public/share/home.png` and the matching
draft artwork in `src/assets/home-share.png` when the portrait changes.

GoatCounter is dormant by default. To activate it, set `PUBLIC_GOATCOUNTER_CODE`
to the site code in the production build environment and rebuild. The script loads
only on public pages at kylir.com. It uses the pathname and referring origin,
omitting query strings and referring paths. Never put API tokens in public variables.

## Page transitions

Supported browsers use a 320 ms staircase wipe between pages. The nine masks in
`src/pages/pixels.css.ts` are generated during the build. Native navigation works
without JavaScript and skips the effect when reduced motion is enabled.

## GitHub Pages deployment

Keep Settings → Pages → Build and deployment → Source set to **GitHub Actions**,
with the custom domain `kylir.com` and HTTPS enabled. The workflow runs
`pnpm verify`, uploads only
`dist/`, and deploys that same artifact. Pull requests only run verification.
A manual workflow run on `main` can redeploy the current revision.

The optional repository variable `PUBLIC_GOATCOUNTER_CODE` supplies the analytics
site code. Leave it unset to keep analytics disabled. The repository is public.
Draft Markdown and unlisted files remain visible in GitHub even when excluded from
navigation or the generated site.

After deployment, check the domain, assets, nested 404 status, archive, wishlist,
RSS, sitemap, and the Dark War link over HTTPS. For the first cutover, the last
Jekyll revision is `41ae1ffa1e979072c4bbcb3977e986999f06ab9b`. If the cutover
fails, restore that source on a recovery branch and select its root as the Pages
source. For later Astro releases, revert the faulty change on `main` and let the
workflow reverify and deploy.
