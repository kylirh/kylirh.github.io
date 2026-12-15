// Keep punctuation with the preceding visible token as new phrases appear.
function prepareWords(heading: HTMLElement) {
  const tokens: HTMLElement[] = []
  const marks: { parent: HTMLElement; before: number; mark: Text }[] = []
  function collect(parent: HTMLElement) {
    for (const node of Array.from(parent.childNodes)) {
      if (node instanceof HTMLElement && node.id) {
        collect(node)
        continue
      }
      const parts = node instanceof Text ? node.data.split(/(\s+|[.,])/u) : [node.cloneNode(true)]
      const wrapped = parts.map((part) => {
        if (part === '.' || part === ',') {
          marks.push({ parent, before: tokens.length, mark: document.createTextNode(part) })
          return ''
        }
        if (typeof part === 'string' && !part.trim()) return part
        const token = document.createElement('span')
        token.className = 'token'
        token.append(part)
        tokens.push(token)
        return token
      })
      node.replaceWith(...wrapped)
    }
  }
  collect(heading)
  function punctuate() {
    for (const { parent, before, mark } of marks) {
      if (!parent.isConnected) continue
      for (let i = before - 1; i >= 0; i--) {
        if (tokens[i].isConnected) {
          tokens[i].append(mark)
          break
        }
      }
    }
  }
  return { tokens, punctuate }
}

export function setupIntroduction(intro: HTMLElement) {
  const heading = intro.querySelector('h1')!
  const status = intro.querySelector<HTMLElement>('[role=status]')!
  const { tokens, punctuate } = prepareWords(heading)
  const targets = [...tokens, ...document.querySelectorAll<HTMLElement>('main > section')]
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const animations = new Set<Animation>()
  function stop() {
    for (const animation of animations) animation.cancel()
    animations.clear()
  }
  function measure() {
    return targets.map((node) => node.getBoundingClientRect())
  }
  function flow(before: DOMRect[]) {
    const after = measure()
    targets.forEach((target, i) => {
      const start = before[i],
        end = after[i]
      if (!end.width) return
      const x = start.left - end.left,
        y = start.top - end.top
      const scale = heading.contains(target) ? start.height / end.height : 1
      if (!x && !y && scale === 1) return
      const frames = start.width
        ? [
            { transformOrigin: '0 0', transform: `translate(${x}px,${y}px) scale(${scale})` },
            { transformOrigin: '0 0', transform: 'none' },
          ]
        : [{ opacity: 0 }, { opacity: 0, offset: 0.22 }, { opacity: 1 }]
      const animation = target.animate(frames, {
        duration: 255,
        easing: 'cubic-bezier(.2,.7,.2,1)',
      })
      animations.add(animation)
      animation.onfinish = () => animations.delete(animation)
    })
  }
  // Prepare children first so each branch can be detached until it is revealed.
  for (const label of Array.from(heading.querySelectorAll<HTMLElement>('[data-opens]')).reverse()) {
    const detail = document.getElementById(label.dataset.opens!)
    if (!detail) continue
    const button = document.createElement('button')
    button.textContent = label.textContent
    button.setAttribute('aria-description', 'Reveal more of the introduction')
    label.replaceWith(button)
    const insertionPoint = document.createComment('')
    detail.replaceWith(insertionPoint)
    button.onclick = () => {
      const before = reduced.matches ? null : measure()
      stop()
      const token = button.parentElement!
      button.replaceWith(button.textContent ?? '')
      insertionPoint.replaceWith(detail)
      heading.classList.add('open')
      punctuate()
      const rect = token.getBoundingClientRect()
      if (rect.top < 78 || rect.bottom > innerHeight - 14) token.scrollIntoView({ block: 'center' })
      else if (before) flow(before)
      status.textContent = heading.textContent
    }
  }
  punctuate()
  intro.classList.add('ready')
  window.addEventListener('resize', stop)
  reduced.addEventListener('change', stop)
}
