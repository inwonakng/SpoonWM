const config = require('./config')
const { adjustFloat } = require('./placement')
const nav = require('./nav')
const hints = require('./hints')
const scroll = require('./scroll')
const { watch, unwatch, presses } = require('./input')
const { panel, notice, pretty, jsonPanel } = require('./overlay')
const { menu } = require('./hud')
const { matches, label, menuKey } = require('./keybindings')

function start(desktop, { select, render, inspect, reload, toggleMode, summon, savePopupFrame, shortcuts, picker, log }) {
  const { workspaces, layout, keybindings: bindings } = config
  const { directions, menu: m, workspaceMods, sendWorkspaceMods } = bindings
  const prefix = bindings.leader && label(bindings.leader)
  const centers = Object.entries({ c: 'center', x: 'horizontal', y: 'vertical' })
    .filter(([key]) => !directions.some(d => d.key === key))
  const keys = [], adjustment = hs.hotkey.createModal()
  const current = () => desktop.active.space
  let panels = [], editing, modal, leader, delay
  function clear() {
    for (const canvas of panels) canvas.destroy()
    panels = []
  }
  function hide() {
    clear()
    modal?.destroy()
    modal = undefined
    delay?.stop()
    delay = leader = undefined
    if (editing) adjustment.exit()
    editing = undefined
  }
  function identify() {
    modal = hs.hotkey.createModal().bind([], 'escape', hide)
    desktop.displays.forEach((d, i) => {
      const key = String((i + 1) % 10)
      function copy() {
        hide()
        notice(hs.pasteboard.writeString(d.id) ? `Copied display ${i + 1} UUID` : 'Could not copy UUID')
      }
      if (i < 10) modal.bind([], key, copy)
      const p = panel([`${i + 1}: ${d.name}`, `${d.alias || 'Unconfigured'} · ${d.full.w}x${d.full.h}`, d.id,
        `${i < 10 ? `Press ${key} or click` : 'Click'} to copy UUID · Esc to cancel`], d.area, 430)
      panels.push(p.ignoreMouseEvents(false).clickActivating(false).canvasMouseEvents(false, true, false, false)
        .mouseCallback((_, event) => { if (event === 'mouseUp') copy() }))
    })
    modal.enter()
  }
  function details() {
    const info = inspect()
    if (!info) return notice('No focused window')
    const json = pretty(JSON.parse(JSON.stringify(info, (_, v) => v === undefined ? null : v)))
    function copy() {
      hide()
      notice(hs.pasteboard.writeString(json) ? 'Copied window info' : 'Could not copy window info')
    }
    modal = hs.hotkey.createModal().bind([], 'escape', hide).bind([], 'q', hide).bind([], 'return', copy)
    panels.push(jsonPanel(`${info.app} · window ${info.id}`, json, 'Return to copy JSON · Esc or Q to dismiss',
      desktop.active.area))
    modal.enter()
  }
  function refresh() {
    if (editing) {
      const { area, space } = desktop.active, item = space.latest(), bsp = space.mode === 'bsp'
      if (item !== editing.item || item.column !== editing.column || item.zoom) return hide()
      clear()
      const arrows = directions.map(d => d.key).join(' ')
      let title, hint = arrows + ' expand · Shift to shrink'
      if (item.floating) {
        const { x, y, w, h } = item.placement.target
        title = editing.moving ? `Move ${space.name} · x ${x} · y ${y}` : `Resize ${space.name} · ${w}x${h}`
        if (editing.moving) hint = arrows + ' move · Shift for smaller steps'
      } else {
        const width = bsp ? space.frames(area).get(item).w / area.w : item.column.width
        title = `Resize ${space.name} · ${space.mode} · ${Math.round(width * 100)}% wide`
        if (!bsp) hint = directions[0].key + ' narrower · ' + directions[3].key + ' wider'
      }
      const lines = [title, hint]
      if (editing.moving && centers.length) lines.push(centers.map(([key, label]) => key + ' ' + label).join(' · '))
      lines.push('Return or Q to accept · Esc to cancel')
      panels.push(panel(lines, area, 380, true))
    } else if (leader && !delay) {
      clear()
      const { title, groups, footer } = commands()
      panels.push(menu(desktop.active, title, leader === true ? prefix : prefix + ' ' + leader, groups, footer))
    }
  }

  function commands() {
    const { space, area } = desktop.active
    const row = (key, label, run, enabled = true, active = false) => ({ key, label, run, enabled, active })
    const group = (title, ...rows) => ({ title, rows: rows.filter(r => r.key) })
    const submenu = (key, label, enabled = true) => ({ key, label, enabled, submenu: true })
    const popup = (key, label, target) => row(key, label, () => summon(target).catch(error => {
      console.error(String(error))
      notice('Cannot summon ' + target + ': ' + String(error).slice(0, 100))
    }))
    const extras = shortcuts?.length ? [group('Rex', ...shortcuts.map(args => popup(...args)))] : []
    const footer = [row(m.reload, 'Reload', reload), row(m.displays, 'Displays', identify), submenu(m.help, 'All shortcuts')].filter(r => r.key)
    const toggle = row(m.toggleMode, space ? 'Disable tiling' : 'Enable tiling', toggleMode)
    const windows = row(m.allWindows, 'All windows', () => picker.open(true), !!picker)
    if (leader === m.help) {
      const shortcut = (name, chord) => row(chord && label(chord), name)
      const series = (name, actions) => {
        const chords = actions.map(a => bindings[a])
        if (chords.every(c => c && String(c[0]) === String(chords[0][0]))) {
          return [shortcut(name, [chords[0][0], chords.map(c => c[1]).join(' ')])]
        }
        return chords.map((c, i) => shortcut(actions[i], c))
      }
      const common = [shortcut('Inspect', bindings.inspect), row(prefix + ' twice', 'Pass through')]
      const pickers = [shortcut('Windows', bindings.picker), shortcut('All windows', bindings.pickerAll)]
      const navigation = group('Navigation', shortcut('Click hints', bindings.clickHints),
        shortcut('Click search', bindings.clickSearch), shortcut('Scroll', bindings.scroll))
      const navGroups = navigation.rows.length ? [navigation] : []
      if (!space) return { title: 'Shortcuts', groups: [group('Windows', ...pickers, ...common), ...navGroups] }
      return { title: 'Shortcuts', groups: [
        group('Windows', ...series('Focus', directions.map(d => 'focus' + d.edge)),
          ...series('Move', directions.map(d => 'move' + d.edge)), shortcut('Switch layer', bindings.switchLayer),
          shortcut('Zoom', bindings.zoom), shortcut('Finder', bindings.finder), ...common,
          ...(space.mode === 'bsp' ? [shortcut('Rotate split', bindings.rotate)] : series('Width', ['narrower', 'wider']))),
        group('Workspaces', shortcut('Switch', workspaceMods && [workspaceMods, 'ID']),
          shortcut('Send', sendWorkspaceMods && [sendWorkspaceMods, 'ID']), shortcut('Previous', bindings.previousWorkspace),
          ...series('Display', ['previousDisplay', 'nextDisplay']), ...series('Send to display', ['sendPreviousDisplay', 'sendNextDisplay']),
          ...series('Swap displays', ['swapPreviousDisplay', 'swapNextDisplay']), ...pickers),
        ...navGroups,
      ] }
    }
    if (!space) {
      return { title: 'SpoonWM', groups: [group('Windows', windows, toggle), ...extras], footer }
    }
    const item = space.latest(), bsp = space.mode === 'bsp'
    const tiled = !!item?.column, split = bsp && space.recent.filter(i => !i.inactive && i.column).length > 1
    const floating = !!item?.floating && !item.zoom && !item.popupSize
    const join = [], extract = []
    if (tiled) for (const { key, edge, dx: x, dy: y } of directions) {
      if ((bsp || x) && space.neighbor(item, x, y, area)) {
        join.push(row(key, edge, () => { space.join(item, x, y, area); render() }))
      }
      if (bsp && space.bsp.canExtract(item, x, y)) {
        extract.push(row(key, edge, () => { space.bsp.extract(item, x, y); render() }))
      }
    }
    if (leader === m.stack || leader === m.extract) {
      const stack = leader === m.stack
      return { title: stack ? 'Stack' : 'Extract', groups: [group('Direction', ...(stack ? join : extract))] }
    }
    const mode = (key, name, label) => row(key, label, () => { space.setMode(name); render() }, true, space.mode === name)
    return { title: 'SpoonWM', groups: [
      group('Windows', windows,
        row(m.windows, 'Workspace windows', () => picker.open(false), !!picker && !!item),
        row(m.resize, 'Resize', () => startAdjustment(item), floating || (tiled && !item.zoom && (!bsp || split))),
        row(m.move, 'Move', () => startAdjustment(item, true), floating),
        row(m.float, item?.floating ? 'Tile window' : 'Float window', () => toggleFloat(space, item), !!item),
        row(m.zoom, item?.zoom ? 'Unzoom' : 'Zoom', () => zoom(space, item), !!item)),
      group('Layout', row(m.balance, bsp ? 'Balance' : 'Reset width', () => {
        if (bsp) space.bsp.balance(area)
        else item.column.width = space.defaultWidth
        render()
      }, bsp ? split : tiled), submenu(m.stack, 'Stack…', !!join.length),
      bsp ? submenu(m.extract, 'Extract…', !!extract.length) : row(m.extract, 'Detach row', () => {
        space.move(item, 1, 0, area); render()
      }, item?.column?.length > 1), mode(m.scrolling, 'scrolling', 'Scrolling'), mode(m.bsp, 'bsp', 'BSP'), toggle),
      ...extras,
    ], footer }
  }

  // Let the second leader chord pass through unchanged, including its key-up.
  const held = new Set()
  const tap = watch([...presses, 'keyUp'], (event, type) => {
    if (type === 'keyUp') return held.delete(event.keyCode)
    if (type !== 'keyDown') { if (leader) hide(); return false }
    const { keyCode, flags } = event
    if (held.has(keyCode)) return true
    if (editing?.moving && !flags.length && centers.some(([key]) => hs.keycodes.map[key] === keyCode)) {
      const { item } = editing, { area } = desktop.active
      const frame = item.window.frame?.toJSON()
      if (frame) {
        if (keyCode !== hs.keycodes.map.y) frame.x = area.x + Math.floor((area.w - frame.w) / 2)
        if (keyCode !== hs.keycodes.map.x) frame.y = area.y + Math.floor((area.h - frame.h) / 2)
        setFrame(item, frame)
        render()
      } else hide()
    } else if (!leader) {
      if (!bindings.leader || !matches(bindings.leader, event) || picker?.active()) return false
      hide()
      leader = true
      delay = hs.timer.doAfter(0.3, () => { delay = undefined; refresh() })
    } else {
      if (matches(bindings.leader, event) || flags.some(f => ['cmd', 'alt', 'ctrl'].includes(f))) { hide(); return false }
      if (keyCode === hs.keycodes.map.escape) { hide(); held.add(keyCode); return true }
      const name = hs.keycodes.names[keyCode]
      const key = menuKey(name, flags.includes('shift'))
      const { groups, footer = [] } = commands()
      const command = groups.flatMap(g => g.rows).concat(footer).find(r => r.key === key && r.enabled)
      if (command?.submenu) {
        leader = key
        refresh()
      } else {
        hide()
        command?.run()
      }
    }
    held.add(keyCode)
    return true
  })
  function bind(chord, action) {
    if (!chord) return
    const [mods, key] = chord
    const hk = hs.hotkey.bind(mods, key, () => {
      hide()
      action(current(), current()?.latest(), desktop.active.area)
    })
    if (hk) keys.push(hk)
    else console.warn(`Cannot bind ${mods.join('+')}+${key}`)
  }
  function switchTo(space, follow = false) {
    if (!space) return
    const item = current().latest()
    if (follow && item && item.workspace !== space) {
      const from = item.workspace.name
      space.add(item, true)
      log('move', item, 'reason=shortcut from=' + from)
    }
    desktop.show(space)
    select(space.latest())
  }
  function width(column, delta) {
    const { minWidth, maxWidth } = layout.scrolling
    column.width = Math.min(maxWidth, Math.max(minWidth, column.width + delta))
  }
  function stop() {
    unwatch(tap)
    nav.close()
    scroll.stop()
    hide()
    adjustment.destroy()
    keys.forEach(key => key.destroy())
  }
  const controls = { hide, refresh, stop }
  bind(bindings.inspect, details)
  bind(bindings.clickHints, () => nav.toggle('hint', hints.setup))
  bind(bindings.clickSearch, () => nav.toggle('search', hints.setup))
  bind(bindings.scroll, () => nav.toggle('scroll', scroll.setup))
  if (!current()) return controls
  for (const name of workspaces.names) {
    bind(workspaceMods && [workspaceMods, name.toLowerCase()], () => switchTo(desktop.spaces[name]))
    bind(sendWorkspaceMods && [sendWorkspaceMods, name.toLowerCase()], () => switchTo(desktop.spaces[name], true))
  }
  bind(bindings.previousWorkspace, () => switchTo(desktop.active.previous))
  for (const [side, step] of [['PreviousDisplay', -1], ['NextDisplay', 1]]) {
    bind(step < 0 ? bindings.previousDisplay : bindings.nextDisplay, () => switchTo(desktop.adjacent(step).space))
    bind(bindings['send' + side], (_, i) => { if (i && desktop.displays.length > 1) switchTo(desktop.adjacent(step).space, true) })
    bind(bindings['swap' + side], (_, i) => { if (desktop.swapAdjacent(step)) select(i) })
  }
  bind(bindings.rotate, (s, i) => { if (i && s.mode === 'bsp') { s.bsp.rotate(i); render() } })
  function startAdjustment(item, moving = false) {
    if (item.floating) {
      const frame = item.window.frame?.toJSON()
      if (!frame) return
      editing = { item, moving, frame }
    } else {
      editing = { item, column: item.column, width: item.column.width, original: new Map() }
    }
    adjustment.enter()
    refresh()
  }
  function setFrame(item, frame) {
    if (item.summoned) savePopupFrame(item, frame)
    else {
      item.floatFrame = frame
      item.floatArea = desktop.active.area
    }
  }
  adjustment.bind([], 'return', hide).bind([], 'q', hide).bind([], 'escape', () => {
    if (editing.frame) setFrame(editing.item, editing.frame)
    else {
      for (const [node, ratio] of editing.original) node.ratio = ratio
      editing.column.width = editing.width
    }
    hide()
    render()
  })
  for (const { key, edge, dx, dy } of directions) {
    bind(bindings['focus' + edge], (s, i, area) => {
      const other = i && s.neighbor(i, dx, dy, area)
      if (other) select(other)
    })
    bind(bindings['move' + edge], (s, i, area) => { if (i) { s.move(i, dx, dy, area); render() } })
    for (const shift of [false, true]) {
      function adjust() {
        if (!editing) return
        const { item, moving, column, original } = editing
        if (item.floating) {
          const frame = adjustFloat(item.window, desktop.active.area, dx, dy, moving, shift)
          if (!frame) return hide()
          setFrame(item, frame)
        } else if (current().mode === 'bsp') {
          current().bsp.resize(item, dx, dy, shift ? -layout.resizeStep : layout.resizeStep, original)
        } else width(column, dx * layout.resizeStep)
        render()
      }
      adjustment.bind(shift ? ['shift'] : [], key, adjust, null, adjust)
    }
  }
  bind(bindings.finder, (s, first) => {
    const hideFinder = first?.bundle === 'com.apple.finder'
    const other = s.recent.find(i => !i.inactive && (i.bundle === 'com.apple.finder') !== hideFinder)
    if (other) select(other)
    else if (!hideFinder) hs.osascript.applescript('tell application "Finder" to make new Finder window\ntell application "Finder" to activate')
      .then(result => { if (!result.success) notice('Cannot open Finder') })
  })
  bind(bindings.switchLayer, (s, i) => { const other = i && s.latest(!i.floating); if (other) select(other) })
  function toggleFloat(s, i) {
    i.summoned = i.popupSize = undefined
    i.zoom = false
    i.floating = !i.floating
    s.add(i, true)
    log('reclassify', i, 'reason=toggle')
    select(i)
  }
  function zoom(_, i) { if (i) { i.zoom = !i.zoom; render() } }
  bind(bindings.zoom, zoom)
  for (const [chord, step] of [[bindings.wider, 1], [bindings.narrower, -1]]) {
    bind(chord, (s, i) => {
      if (s.mode === 'scrolling' && i?.column) { width(i.column, step * layout.resizeStep); render() }
    })
  }
  return controls
}
module.exports = { start }
