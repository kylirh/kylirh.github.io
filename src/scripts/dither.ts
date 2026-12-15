const step = 6
const strength = 0.85
const matrix = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

// Centers and radii are percentages of a viewport. Stagger the orbits so
// neighboring pools can pass through each other without moving the pixel grid.
const pools = [
  ['bloom', 23, 38, 32, 46, 29],
  ['sky', 61, -9, 32, 42, 37],
  ['mint', 6, 80, 32, 51, 34],
  ['bloom', 77, 94, 26, 39, 26],
  ['violet', 94, 18, 32, 48, 31],
  ['amber', 12, 6, 29, 35, 24],
  ['wash', 48, 40, 39, 53, 41],
] as const

function palette() {
  const style = getComputedStyle(document.body)
  const rgb = (name: string) =>
    style
      .getPropertyValue('--' + name)
      .trim()
      .slice(1)
      .match(/../g)!
      .map((c) => parseInt(c, 16))
  const base = rgb('bg')
  const opacity = style.colorScheme === 'dark' ? 0.56 : 0.76
  const layers = pools.map(([name, x, y, w, h, period], i) => ({
    x,
    y,
    w,
    h,
    period,
    phase: i * 2.4,
    color: rgb(name).map((value, c) => base[c] + (value - base[c]) * opacity),
  }))
  return { base, layers }
}

// Rasterize one low-resolution tile. Only visit pixels inside each ellipse.
function paint(tile: ImageData, colors: ReturnType<typeof palette>, seconds: number) {
  const { width, height, data } = tile
  const { base, layers } = colors
  for (let i = 0; i < data.length; i += 4) {
    data[i] = base[0]
    data[i + 1] = base[1]
    data[i + 2] = base[2]
    data[i + 3] = 255
  }
  for (const { x, y, w, h, period, phase, color } of layers) {
    const t = (seconds * 2 * Math.PI) / period
    const cx = ((x + 15 * Math.sin(t + phase)) * width) / 100
    const cy = ((y + 17 * Math.cos(t + phase)) * height) / 100
    const pulse = Math.sin(t * 1.5 + phase)
    const rx = (w * (1.1 + 0.2 * pulse) * width) / 100
    const ry = (h * (1.1 - 0.17 * pulse) * height) / 100
    for (let row = Math.max(0, Math.floor(cy - ry)); row < Math.min(height, cy + ry); row++) {
      const dy = (row + 0.5 - cy) / ry
      const span = rx * Math.sqrt(Math.max(0, 1 - dy * dy))
      for (let col = Math.max(0, Math.floor(cx - span)); col < Math.min(width, cx + span); col++) {
        const dx = (col + 0.5 - cx) / rx
        const alpha = 1 - Math.sqrt(dx * dx + dy * dy)
        if (alpha <= 0) continue
        const threshold = (matrix[(row % 4) * 4 + (col % 4)] + 0.5) / 16
        const mix = alpha + strength * (Math.floor(alpha * 4 + threshold) / 4 - alpha)
        const offset = (row * width + col) * 4
        for (let c = 0; c < 3; c++) data[offset + c] += (color[c] - data[offset + c]) * mix
      }
    }
  }
}

export function setupDither() {
  const layer = document.querySelector<HTMLElement>('.dither')!
  const measure = layer.querySelector<HTMLElement>('.measure')!
  const canvas = layer.querySelector('canvas')!
  const context = canvas.getContext('2d', { alpha: false })
  if (!context) return
  // WebKit can run the module before the linked palette stylesheet is ready.
  if (!getComputedStyle(document.body).getPropertyValue('--bg')) {
    if (document.readyState !== 'complete')
      window.addEventListener('load', setupDither, { once: true })
    return
  }
  const ctx = context
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let colors = palette()
  let tile: ImageData
  let frame: ImageData
  let timer: number | undefined
  let elapsed = 0
  let last = performance.now()

  function draw() {
    clearTimeout(timer)
    const now = performance.now()
    if (!motion.matches) elapsed += Math.min(100, now - last)
    last = now
    if (document.hidden || !tile) return
    paint(tile, colors, elapsed / 1000)
    // Reflect the preceding tile down the page without reading back from the canvas.
    const stride = tile.width * 4
    for (let y = tile.height; y < frame.height; y++) {
      const source = (y - 1 - 2 * (y % tile.height)) * stride
      frame.data.copyWithin(y * stride, source, source + stride)
    }
    ctx.putImageData(frame, 0, 0)
    if (!motion.matches) timer = window.setTimeout(draw, 1000 / 15)
  }
  function resize() {
    const width = Math.ceil(layer.clientWidth / step)
    const rows = 4 * Math.ceil(measure.clientHeight / (4 * step))
    if (!width || !rows) return
    canvas.width = width
    canvas.height = Math.max(rows, Math.ceil(layer.clientHeight / step))
    canvas.style.width = width * step + 'px'
    canvas.style.height = canvas.height * step + 'px'
    frame = ctx.createImageData(width, canvas.height)
    tile = new ImageData(frame.data.subarray(0, width * rows * 4), width)
    draw()
  }
  function recolor() {
    colors = palette()
    draw()
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(measure)
  observer.observe(layer)
  new MutationObserver(recolor).observe(document.documentElement, {
    attributeFilter: ['data-theme'],
  })
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', recolor)
  motion.addEventListener('change', draw)
  document.addEventListener('visibilitychange', draw)
}
