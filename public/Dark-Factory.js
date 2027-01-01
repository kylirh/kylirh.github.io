// Dark Factory for Scriptable. This widget only reads public data.
const base = 'https://kylir.com/'
const fm = FileManager.local()
const cache = fm.joinPath(fm.documentsDirectory(), 'dark-factory-status-v1.json')
const accounts = ['codex', 'claude', 'gemini', 'grok']
const percent = (n) => n === -1 || (Number.isFinite(n) && n >= 0 && n <= 100)
const valid = (data) =>
  data &&
  data.version === 1 &&
  Number.isSafeInteger(data.generatedAt) &&
  data.generatedAt > 0 &&
  data.generatedAt < Date.now() + 300000 &&
  data.providers &&
  accounts.every(
    (key) =>
      data.providers[key] &&
      percent(data.providers[key].weekly) &&
      percent(data.providers[key].fiveHour),
  ) &&
  (data.jobs === undefined ||
    (Array.isArray(data.jobs) &&
      data.jobs.length <= 50 &&
      data.jobs.every(
        (j) =>
          j &&
          typeof j.title === 'string' &&
          /^[a-zA-Z0-9 .-]{1,80}$/.test(j.title) &&
          typeof j.status === 'string' &&
          /^[a-z-]{1,20}$/.test(j.status),
      )))
async function get(url) {
  const request = new Request(url)
  request.timeoutInterval = 6
  return await request.loadJSON()
}
let data = null,
  live = false
try {
  const old = JSON.parse(fm.readString(cache))
  if (valid(old)) data = old
} catch {}
try {
  const source = await get(base + 'factory-source.json')
  if (
    typeof source.url === 'string' &&
    /^https:\/\/[a-z0-9-]+(?:\.firebaseio\.com|\.[a-z0-9-]+\.firebasedatabase\.app)$/.test(
      source.url,
    )
  ) {
    const value = await get(source.url + '/factory.json')
    if (valid(value) && (!data || value.generatedAt >= data.generatedAt)) {
      data = value
      live = true
    }
  }
} catch {}
if (!live)
  try {
    const saved = await get(base + 'factory-snapshot.json')
    if (valid(saved) && (!data || saved.generatedAt > data.generatedAt)) data = saved
  } catch {}
if (data)
  try {
    fm.writeString(cache, JSON.stringify(data))
  } catch {}
const w = new ListWidget()
w.backgroundColor = new Color('#101e30')
w.setPadding(12, 14, 12, 14)
w.url = base + 'factory/'
w.refreshAfterDate = new Date(Date.now() + 15 * 60000)
const mint = '#87e1c3',
  warm = '#ffb387',
  soft = '#bfcedd'
function text(box, str, size, color = '#fff6e4', bold = false) {
  const t = box.addText(str)
  t.textColor = new Color(color)
  t.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size)
  t.lineLimit = 1
  t.minimumScaleFactor = 0.7
}
const small = config.widgetFamily === 'small'
const large = config.widgetFamily === 'large' || config.widgetFamily === 'extraLarge'
const jobs = (data && data.jobs) || []
const active = jobs.filter((j) => j.status === 'active')
const waiting = jobs.filter((j) => ['queued', 'scheduled'].includes(j.status))
const holds = jobs.filter((j) =>
  ['review-hold', 'stale', 'blocked', 'ready', 'unverified-merge', 'contradictory'].includes(
    j.status,
  ),
)
const fresh = live && Date.now() - data.generatedAt < 1200000
const row = w.addStack()
text(row, 'Dark Factory', small ? 15 : 17, mint, true)
row.addSpacer()
if (!small) text(row, fresh ? (active.length ? 'Running' : 'Idle') : 'Saved report', 12, warm, true)
w.addSpacer(5)
if (!data) text(w, 'Open dashboard for status', 13, soft)
else {
  text(
    w,
    (active[0] || waiting[0] || holds[0] || { title: 'Queue empty' }).title,
    small ? 13 : 16,
    '#fff6e4',
    true,
  )
  text(w, waiting.length + ' queued · ' + holds.length + ' to review', 12, soft)
  w.addSpacer()
  const pct = (n) => (n < 0 ? '—' : Math.round(n) + '%')
  if (small) text(w, (fresh ? '' : 'Saved · ') + active.length + ' running', 12, warm)
  else {
    const cells = w.addStack()
    accounts.forEach((k, i) => {
      const col = cells.addStack()
      col.layoutVertically()
      const p = data.providers[k]
      text(col, ['Codex', 'Claude', 'Gemini', 'Grok'][i], 11, soft)
      text(col, (k === 'grok' ? '' : pct(p.fiveHour) + ' / ') + pct(p.weekly), 12, mint, true)
      if (i < 3) cells.addSpacer()
    })
  }
  if (large) {
    w.addSpacer(12)
    text(w, 'Needs attention', 14, warm, true)
    for (const j of holds.slice(0, 4)) text(w, j.title, 13, soft)
    if (!holds.length) text(w, 'All clear', 13, soft)
    w.addSpacer()
  }
  const d = new Date(data.generatedAt)
  text(
    w,
    (small ? '' : '5h / week · ') +
      d.toLocaleDateString() +
      ' ' +
      d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    10,
    soft,
  )
}
if (!config.runsInWidget) await w.presentMedium()
Script.setWidget(w)
Script.complete()
