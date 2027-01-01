const alt = ['alt'], shift = ['alt', 'shift'], ctrl = ['alt', 'ctrl']
const defaults = {
  leader: [['ctrl'], 'w'], inspect: [shift, 'd'],
  picker: [['cmd'], 'tab'], pickerAll: [['cmd', 'ctrl'], 'tab'],
  clickHints: [['ctrl', 'cmd'], 'space'], clickSearch: [['ctrl', 'cmd'], '/'], scroll: [['ctrl', 'alt'], 'space'],
  previousWorkspace: [alt, 'tab'],
  previousDisplay: [alt, '['], nextDisplay: [alt, ']'],
  sendPreviousDisplay: [shift, '['], sendNextDisplay: [shift, ']'],
  swapPreviousDisplay: [ctrl, '['], swapNextDisplay: [ctrl, ']'],
  finder: [alt, 'e'], switchLayer: [alt, 'f'], zoom: [alt, 'z'],
  rotate: [alt, '\\'], narrower: [shift, '-'], wider: [shift, '='],
}
const menuDefaults = {
  reload: 'R', update: 'U', displays: 'd', help: '?', toggleMode: '3', allWindows: 'tab',
  windows: 'w', resize: 'r', move: 'm', float: 'f', zoom: 'z', balance: 'b',
  stack: 's', extract: 'e', scrolling: '1', bsp: '2',
}
const modifiers = ['ctrl', 'alt', 'cmd', 'shift']
const shifted = { '/': '?', '1': '!', '2': '@', '3': '#', '4': '$', '5': '%', '6': '^', '7': '&', '8': '*', '9': '(', '0': ')', '-': '_', '=': '+', '[': '{', ']': '}', '\\': '|', ';': ':', "'": '"', ',': '<', '.': '>', '`': '~' }

function menuKey(name, shift) {
  if (!shift) return name
  return shifted[name] || (name?.length === 1 ? name.toUpperCase() : undefined)
}

function matches([mods, key], event, allowShift = false) {
  return event.keyCode === hs.keycodes.map[key] &&
    modifiers.every(m => (allowShift && m === 'shift') || event.flags.includes(m) === mods.includes(m))
}

function label([mods, key]) {
  return [...mods.map(m => m[0].toUpperCase() + m.slice(1)), key].join(' ')
}

function configure(options = {}, names, shortcuts = []) {
  const { directions = {}, menu = {}, workspaceMods = alt, sendWorkspaceMods = shift, ...overrides } = options
  const codes = hs.keycodes.map
  const keys = { ...defaults }
  for (const action of Object.keys(menu)) {
    if (!Object.hasOwn(menuDefaults, action)) throw new Error(`Unknown menu action: ${action}`)
  }
  for (const name of Object.keys(directions)) {
    if (!['left', 'down', 'up', 'right'].includes(name)) throw new Error(`Unknown direction: ${name}`)
  }
  const arrows = [['Left', -1, 0, 'h'], ['Down', 0, 1, 'j'], ['Up', 0, -1, 'k'], ['Right', 1, 0, 'l']]
  const seen = new Set(['q', 'escape', 'return', 'tab', 'delete', 'padenter'])
  const movement = arrows.map(([edge, dx, dy, fallback]) => {
    const key = directions[edge.toLowerCase()] ?? fallback
    if (typeof key !== 'string' || !Number.isInteger(codes[key]) || seen.has(key) || /^\d$/.test(key) || key !== key.toLowerCase()) {
      throw new Error(`Invalid or reserved direction key: ${key}`)
    }
    seen.add(key)
    keys['focus' + edge] = [alt, key]
    keys['move' + edge] = [shift, key]
    return { edge, dx, dy, key }
  })
  for (const [action, chord] of Object.entries(overrides)) {
    if (!Object.hasOwn(keys, action)) throw new Error(`Unknown keybinding: ${action}`)
    keys[action] = chord
  }
  const used = new Map()
  function check(action, chord) {
    if (chord === false) return
    const [mods, key] = Array.isArray(chord) ? chord : []
    if (chord?.length !== 2 || !Array.isArray(mods) || !mods.length || mods.some(m => !modifiers.includes(m)) ||
        new Set(mods).size !== mods.length || typeof key !== 'string' || !Number.isInteger(codes[key]) || key !== key.toLowerCase()) {
      throw new Error(`Expected [[modifiers], 'key'] or false for ${action}`)
    }
    const id = [...mods].sort().join('+') + '+' + codes[key]
    if (used.has(id)) throw new Error(`${label(chord)} bound to both ${used.get(id)} and ${action}`)
    used.set(id, action)
  }
  for (const [action, chord] of Object.entries(keys)) {
    check(action, chord)
    if (chord && (action === 'picker' || action === 'pickerAll')) {
      if (chord[0].includes('shift')) throw new Error(`${action} reserves Shift for cycling backwards`)
      check(action + ' backwards', [[...chord[0], 'shift'], chord[1]])
    }
  }
  for (const name of names) {
    check('workspace ' + name, workspaceMods && [workspaceMods, name.toLowerCase()])
    check('send to ' + name, sendWorkspaceMods && [sendWorkspaceMods, name.toLowerCase()])
  }
  const commands = { ...menuDefaults, ...menu }
  used.clear()
  for (const [action, key] of [...Object.entries(commands), ...shortcuts.map(([key, name]) => [name, key])]) {
    if (key === false) continue
    const valid = Number.isInteger(codes[key]) || /^[A-Z]$/.test(key) || Object.values(shifted).includes(key)
    if (typeof key !== 'string' || !valid || key === 'escape' || used.has(key)) {
      throw new Error(`Invalid or duplicate menu key '${key}' for ${action}`)
    }
    used.set(key, action)
  }
  return { ...keys, directions: movement, menu: commands, workspaceMods, sendWorkspaceMods }
}

module.exports = { configure, matches, label, menuKey }
