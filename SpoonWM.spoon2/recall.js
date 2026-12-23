// macOS assigns new window and process IDs when an app relaunches or the Mac
// restarts. Match those windows to their saved records by app and title.
const config = require('./config')
const launchSeconds = 60, soleSeconds = 2
const quitBurstMs = 15000, closingMs = 2000

// Titles can contain private page or message names. Only their hashes are saved.
function digest(title) { return title ? hs.hashing.sha256(title) : undefined }

function create(saved, windows, { found, checkpoint }) {
  const records = saved.windows ||= {}
  const known = record => config.workspaces.names.includes(record.workspace)
  const launches = new Map(), timers = new Set()
  // Records from the previous session keep a key, so their column order and BSP
  // slot can be restored. Apps that quit during a session only leave a record.
  let entries = (saved.closed || []).filter(known).map(record => ({ record }))

  // A new window can reuse an old ID. Give old records keys no window can have.
  const stale = new Set()
  for (const [id, record] of Object.entries(records)) {
    if (!saved.ended && hs.application.fromPID(record.pid)?.bundleID === record.bundle) continue
    delete records[id]
    stale.add(id)
    if (record.summoned || !known(record)) continue
    const key = 'old:' + id
    records[key] = record
    entries.push({ key, record })
  }
  function rekey(node) {
    if (!node) return
    if (node.id == null) { rekey(node.first); rekey(node.second) }
    else if (stale.has(String(node.id))) node.id = 'old:' + node.id
  }
  for (const space of Object.values(saved.workspaces || {})) rekey(space.tree)

  function after(seconds, action) {
    const timer = hs.timer.doAfter(seconds, () => { timers.delete(timer); action() })
    timers.add(timer)
    return timer
  }
  const forApp = bundle => entries.filter(e => e.record.bundle === bundle)

  // Leftovers expire soon after launch, so windows opened later aren't moved.
  function launched({ pid, bundleID }) {
    if (!forApp(bundleID).length) return
    launches.set(pid, after(launchSeconds, () => {
      launches.delete(pid)
      for (const { key } of forApp(bundleID)) if (key) delete records[key]
      entries = entries.filter(e => e.record.bundle !== bundleID)
      checkpoint()
    }))
  }
  function quit(pid) {
    const timer = launches.get(pid)
    if (!timer) return
    timer.stop()
    timers.delete(timer)
    launches.delete(pid)
  }

  function match(item, sole = false) {
    if (!launches.has(item.pid)) return
    const app = forApp(item.bundle)
    const hits = app.filter(({ record }) => (sole || item.title && record.title === item.title) &&
      record.ruleWorkspace === item.rule.workspace && record.ruleFloating === item.rule.floating)
    if (hits.length !== 1 || sole && app.length !== 1) return
    entries.splice(entries.indexOf(hits[0]), 1)
    return hits[0]
  }

  // Titles can arrive late. Stop waiting once the user rearranges the window.
  function waiting(item) {
    const start = item.recall
    return !!start && windows.get(item.id) === item && !item.summoned &&
      item.workspace === start.workspace && item.floating === start.floating
  }
  function wait(item) {
    if (!launches.has(item.pid) || !forApp(item.bundle).length) return
    item.recall = { workspace: item.workspace, floating: item.floating }
    after(soleSeconds, () => {
      if (!waiting(item)) return
      const open = [...windows.values()].filter(i => i.pid === item.pid && !i.summoned)
      const entry = open.length === 1 && match(item, true)
      if (entry) found(item, entry)
    })
  }

  function keep(item) {
    if (item.summoned || !item.workspace) return
    const { bundle, title, column, workspace, floating, floatFrame, floatArea, rule } = item
    entries.push({ record: { bundle, title, workspace: workspace.name, width: column?.width, floating, floatFrame, floatArea,
      ruleWorkspace: rule.workspace, ruleFloating: rule.floating } })
    return true
  }
  function stop() {
    for (const timer of timers) timer.stop()
    timers.clear()
    launches.clear()
  }
  return { launched, quit, match, wait, waiting, keep, stop, closed: () => entries.map(e => e.record) }
}

// During shutdown, apps can quit before macOS announces it. Keep the layout from
// before a run of quits so their windows aren't missing from the saved splits.
function createHistory() {
  const layouts = []
  let first, last = -Infinity
  const quitting = () => Date.now() - last <= quitBurstMs
  function add(json) {
    const now = Date.now()
    layouts.push({ time: now, json })
    if (!quitting()) while (layouts[1]?.time < now - closingMs) layouts.shift()
  }
  function quit() {
    if (!quitting()) first = Date.now()
    last = Date.now()
  }
  function complete() {
    if (!quitting()) return layouts[layouts.length - 1].json
    return ([...layouts].reverse().find(l => l.time <= first - closingMs) || layouts[0]).json
  }
  return { add, quit, quitting, complete }
}

module.exports = { create, createHistory, digest }
