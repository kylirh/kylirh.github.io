/** Public projection only. No credentials or factory controls belong in this client. */
const names = { codex: 'Codex', claude: 'Claude', gemini: 'Gemini', grok: 'Grok' }
const labels = {
  active: 'Running',
  scheduled: 'Scheduled',
  queued: 'Queued',
  ready: 'Ready',
  'review-hold': 'Review',
  stale: 'Stopped',
  blocked: 'Blocked',
  applied: 'Applied',
  'verified-merged': 'Merged',
  contradictory: 'Check result',
  'unverified-merge': 'Unverified',
  prepared: 'Prepared',
  parked: 'Parked',
  skipped: 'Skipped',
}
type Provider = keyof typeof names
const providers = Object.keys(names) as Provider[]
type Job = {
  project: 'war' | 'factory'
  issue: number
  title: string
  status: keyof typeof labels
  at: number
  provider: Provider | ''
  model: string
  reason: string
  changed: number
  due: number
  started: number
  tokens: number
  partial: boolean
  sha: string
}
type Balance = {
  weekly: number
  fiveHour: number
  tokens: number
  calls: number
  at: number
  partial: boolean
  held: boolean
}
type Feed = {
  version: 1
  generatedAt: number
  providers: Record<Provider, Balance>
  jobs?: Job[]
  next?: number[]
}
const number = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
function valid(feed: Feed) {
  const percent = (n: number) => Number.isFinite(n) && (n === -1 || (n >= 0 && n <= 100))
  return (
    feed?.version === 1 &&
    number(feed.generatedAt) &&
    feed.generatedAt < Date.now() + 300000 &&
    providers.every((k) => {
      const p = feed.providers?.[k]
      return (
        p &&
        percent(p.weekly) &&
        percent(p.fiveHour) &&
        [p.tokens, p.at, p.calls].every(number) &&
        typeof p.held === 'boolean' &&
        typeof p.partial === 'boolean'
      )
    }) &&
    (!feed.jobs ||
      (Array.isArray(feed.jobs) &&
        feed.jobs.length <= 50 &&
        feed.jobs.every(
          (j) =>
            j &&
            Object.hasOwn(labels, j.status) &&
            ['war', 'factory'].includes(j.project) &&
            typeof j.title === 'string' &&
            /^[a-zA-Z0-9 .-]{1,80}$/.test(j.title) &&
            [j.at, j.issue, j.started, j.due, j.tokens, j.changed].every(number) &&
            typeof j.partial === 'boolean' &&
            (!j.provider || providers.includes(j.provider)) &&
            /^[a-z0-9.-]{0,40}$/.test(j.model) &&
            /^(?:[a-f0-9]{40})?$/.test(j.sha) &&
            ['', 'checkout', 'score', 'balance', 'checks'].includes(j.reason),
        ))) &&
    (!feed.next || (Array.isArray(feed.next) && feed.next.length <= 5 && feed.next.every(number)))
  )
}
const id = (key: string) => document.getElementById(key)!
function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', css = '') {
  const node = document.createElement(tag)
  node.textContent = text
  node.className = css
  return node
}
function link(text: string, href: string) {
  const a = el('a', text)
  a.href = href
  return a
}
const date = (at: number) =>
  new Date(at).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
const fmt = (n: number) => n.toLocaleString()
const repo = 'https://github.com/kylirh/'
const issueURL = (i: number, project = 'war') => repo + 'dark-' + project + '/issues/' + i
const queue = (j: Job) => ['queued', 'scheduled'].includes(j.status)
const attention = (j: Job) =>
  ['blocked', 'stale', 'review-hold', 'contradictory', 'unverified-merge', 'ready'].includes(
    j.status,
  )
const merged = (j: Job) => j.status === 'verified-merged' && !!j.sha
const filters = [() => true, queue, attention, merged]
function row(j: Job) {
  const block = el('details'),
    head = el('summary'),
    left = el('div')
  const meta = [
    j.issue ? '#' + j.issue : 'Dark Factory',
    j.provider ? names[j.provider] : '',
    j.model,
    j.due ? 'Due ' + date(j.due) : j.at ? date(j.at) : '',
  ]
    .filter(Boolean)
    .join(' · ')
  left.append(el('strong', j.title), el('small', meta))
  head.append(
    left,
    el('span', labels[j.status], 'tag ' + (attention(j) ? 'alert' : merged(j) ? 'good' : j.status)),
  )
  const body = el('div', '', 'extra')
  if (j.reason === 'checkout')
    body.append(
      el('p', 'The checkout changed or was out of date. The batch stopped before building.'),
    )
  if (j.reason === 'score' || j.reason === 'balance')
    body.append(
      el(
        'p',
        j.reason === 'score'
          ? 'Highest eligible model score.'
          : 'Selected for a lighter recent workload among comparable models.',
      ),
    )
  if (j.status === 'active' && j.reason === 'checks')
    body.append(el('p', 'Running verification checks.'))
  if (j.started) body.append(el('p', 'Builder started ' + date(j.started)))
  if (j.changed) body.append(el('p', fmt(j.changed) + ' changed files'))
  if (j.tokens || j.partial)
    body.append(
      el(
        'p',
        j.tokens
          ? fmt(j.tokens) + ' reported tokens' + (j.partial ? ' · incomplete' : '')
          : 'Token usage unavailable',
      ),
    )
  if (j.issue) body.append(link('Issue #' + j.issue + ' ↗', issueURL(j.issue, j.project)))
  if (merged(j))
    body.append(link('Commit ' + j.sha.slice(0, 7) + ' ↗', repo + 'dark-war/commit/' + j.sha))
  if (!body.childElementCount) body.append(el('p', 'No additional details recorded.'))
  block.append(head, body)
  return block
}
function quota(p: Balance, key: Provider) {
  const box = el('div', '', 'meters ' + key),
    name = el('div')
  name.append(
    el('strong', names[key]),
    el('small', p.held ? 'On hold' : p.at ? date(p.at) : 'No reading'),
  )
  box.append(name)
  for (const v of [p.fiveHour, p.weekly]) {
    const cell = el('div', v < 0 ? '—' : v + '%')
    if (v >= 0) {
      const bar = el('div', '', 'bar'),
        fill = el('div')
      fill.style.width = v + '%'
      bar.append(fill)
      cell.append(bar)
    }
    box.append(cell)
  }
  return box
}
function analytics(feed: Feed, jobs: Job[]) {
  const chart = el('div', '', 'chart')
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(feed.generatedAt)
    d.setDate(d.getDate() - 6 + i)
    return d
  })
  const counts = days.map(
    (d) =>
      jobs.filter((j) => j.started && new Date(j.started).toDateString() === d.toDateString())
        .length,
  )
  days.forEach((d, i) => {
    const col = el('div'),
      bar = el('i')
    bar.style.height = 2 + (counts[i] / Math.max(1, ...counts)) * 42 + 'px'
    col.append(
      el('span', String(counts[i])),
      bar,
      el('small', d.toLocaleDateString(undefined, { weekday: 'short' })),
    )
    chart.append(col)
  })
  id('week').replaceChildren(
    el(
      'p',
      'Jobs started · 7 days ending ' +
        days[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      'fine',
    ),
    chart,
  )
  id('tokens').replaceChildren(
    ...providers.map((k) => {
      const p = feed.providers[k],
        line = el('div')
      line.append(
        el('span', names[k] + ' · ' + p.calls + ' calls'),
        el('b', fmt(p.tokens) + (p.partial ? '+' : '')),
      )
      return line
    }),
  )
  const next = feed.next ?? []
  id('backlog').hidden = !next.length
  id('next').replaceChildren(...next.map((n) => link('#' + n, issueURL(n))))
}
const get = async (path: string) => {
  const res = await fetch(path, { cache: 'no-store', signal: AbortSignal.timeout(10000) })
  if (!res.ok) throw Error('Unavailable')
  return res.json()
}
export function dashboard() {
  let last: Feed | undefined,
    live = false,
    saved = true,
    tab = 0,
    limit = 8,
    source: EventSource | undefined,
    endpoint = '',
    retry = 0,
    delay = 10000
  const tabs = id('filters').querySelectorAll('button')
  const more = id('more')
  function status() {
    if (!last) return
    const old = Date.now() - last.generatedAt > 720000
    const signal = id('signal')
    signal.textContent = saved
      ? 'Saved snapshot'
      : old
        ? 'Last known state'
        : live
          ? 'Live updates'
          : 'Reconnecting'
    signal.classList.toggle('connected', !saved && live && !old)
    id('updated').textContent =
      (saved ? 'Captured ' : old ? 'Last contact ' : 'Updated ') +
      date(last.generatedAt) +
      ' · ' +
      new Date(last.generatedAt).getFullYear()
  }
  function renderJobs() {
    const all = (last?.jobs ?? []).filter(filters[tab])
    const target = id('jobs')
    const open = new Set(
      Array.from(target.querySelectorAll('details[open] strong'), (n) => n.textContent),
    )
    const rows = all.slice(0, limit).map((j) => {
      const r = row(j)
      r.open = open.has(j.title)
      return r
    })
    target.replaceChildren(...(rows.length ? rows : [el('p', 'No matching jobs.', 'empty')]))
    more.hidden = all.length <= limit
  }
  function render(feed: Feed, archive = false) {
    if (!valid(feed)) throw Error('Unexpected snapshot')
    if (
      last &&
      (last.generatedAt > feed.generatedAt ||
        (archive && !saved && last.generatedAt === feed.generatedAt))
    )
      return
    if (!archive) {
      try {
        localStorage.setItem('factory-v1', JSON.stringify(feed))
      } catch {
        /* storage is optional */
      }
    }
    last = feed
    saved = archive
    status()
    const jobs = feed.jobs ?? []
    const groups = [
      ['Running', jobs.filter((j) => j.status === 'active').length],
      ['Queued', jobs.filter(queue).length],
      ['Attention', jobs.filter(attention).length],
      ['Merged', jobs.filter(merged).length],
    ] as const
    id('summary').replaceChildren(
      ...groups.map(([label, n]) => {
        const cell = el('div')
        cell.append(el('b', fmt(n)), el('span', label))
        return cell
      }),
    )
    id('providers').replaceChildren(...providers.map((k) => quota(feed.providers[k], k)))
    analytics(feed, jobs)
    renderJobs()
  }
  tabs.forEach(
    (b, i) =>
      (b.onclick = () => {
        tab = i
        limit = 8
        tabs.forEach((t) => t.setAttribute('aria-pressed', String(t === b)))
        renderJobs()
      }),
  )
  more.onclick = () => {
    limit += 10
    renderJobs()
  }
  function close() {
    window.clearTimeout(retry)
    source?.close()
    source = undefined
    live = false
    status()
  }
  function reconnect() {
    close()
    if (document.hidden) return
    retry = window.setTimeout(connect, delay)
    delay = Math.min(120000, delay * 2)
  }
  async function connect() {
    if (!endpoint || document.hidden || source) return
    try {
      render(await get(endpoint))
    } catch {
      if (!last) id('signal').textContent = 'Feed unavailable'
    }
    if (document.hidden || source) return
    try {
      const events = new EventSource(endpoint)
      source = events
      events.addEventListener('put', (ev) => {
        try {
          const value = JSON.parse((ev as MessageEvent).data)
          if (value.path !== '/') throw Error()
          live = true
          render(value.data)
          delay = 10000
        } catch {
          reconnect()
        }
      })
      events.onerror = reconnect
      events.addEventListener('cancel', reconnect)
      events.addEventListener('patch', reconnect)
    } catch {
      reconnect()
    }
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? close() : connect()))
  window.addEventListener('pagehide', close)
  window.addEventListener('pageshow', () => {
    if (!source && endpoint) void connect()
  })
  window.setInterval(status, 30000)
  try {
    const cached = localStorage.getItem('factory-v1')
    if (cached) render(JSON.parse(cached), true)
  } catch {
    /* No trusted cache yet. */
  }
  void get('/factory-snapshot.json')
    .then((d) => render(d, true))
    .catch(() => {
      if (!last) {
        id('signal').textContent = 'Report unavailable'
        id('updated').textContent = 'Try refreshing this page.'
      }
    })
  void get('/factory-source.json')
    .then(({ url }) => {
      if (
        typeof url === 'string' &&
        /^https:\/\/[a-z0-9-]+(?:\.firebaseio\.com|\.[a-z0-9-]+\.firebasedatabase\.app)$/.test(url)
      ) {
        endpoint = url + '/factory.json'
        void connect()
      }
    })
    .catch(() => {
      /* Keep the dated snapshot. */
    })
}
