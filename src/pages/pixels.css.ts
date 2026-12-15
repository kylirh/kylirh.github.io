import type { APIRoute } from 'astro'

// The diagonal advances six cells at a time across a 24 × 24 grid.
// Generate the nine masks at build time so navigation needs no JavaScript.
function staircase(frame: number) {
  const size = 24
  let path = ''
  for (let row = 0; row < size; row++) {
    const width = Math.min(size, frame * 6 - row)
    if (width <= 0) break
    path += `M0 ${row}h${width}v1H0Z`
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" preserveAspectRatio="none" shape-rendering="crispEdges"><path d="${path}"/></svg>`
  return `${frame * 12.5}% { mask-image:url("data:image/svg+xml,${encodeURIComponent(svg)}") }`
}

export const GET: APIRoute = () => {
  const frames = Array.from({ length: 9 }, (_, frame) => staircase(frame))
  return new Response(`@keyframes stairs {${frames.join('\n')}}`, {
    headers: { 'Content-Type': 'text/css' },
  })
}
