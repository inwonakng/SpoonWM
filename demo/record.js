// Executed inside Hammerspoon 2 via hs2. Capture the settled state after each
// shortcut, so launch and accessibility delays don't affect the video timing.
(async (dir, pid) => {
  const wm = hs.spoons.SpoonWM
  const path = file => `${dir}/${file}`
  const sleep = seconds => new Promise(resolve => hs.timer.doAfter(seconds, resolve))
  const check = (ok, message) => { if (!ok) throw new Error(message) }
  const windows = () => hs.application.fromPID(pid)?.allWindows.filter(w => w.isStandard) || []
  let original, originalMode, main, spare, area, screen, wallpaper, menu, picking = false
  let navigation
  const frames = []
  function state() {
    check(hs.fs.attributes(dir), 'Recording cancelled')
    const s = wm.status(), space = s.workspaces[s.active]
    const ids = windows().map(w => w.id)
    check([main, spare].includes(s.active) && ids.includes(s.focused) && hs.window.focusedWindow()?.pid === pid &&
      space.recent.every(id => ids.includes(id)), 'Demo lost focus or workspace isolation')
    return space
  }
  async function press(keys) {
    for (const chord of keys.split(' ')) {
      state()
      const mods = chord.split('+'), key = mods.pop()
      hs.eventtap.keyStroke(mods, key)
      await sleep(0.16)
    }
  }
  async function open(index) {
    check(wm.status().active === main && hs.fs.touch(path(`open${index}`)), 'Cannot open demo window')
    for (let i = 0; i < 40; i++) {
      await sleep(0.1)
      if (wm.status().workspaces[main]?.recent.length !== index + 1) continue
      if (hs.window.focusedWindow()?.pid === pid) return
      hs.application.fromPID(pid)?.setFrontmost(false)
    }
    throw new Error(`SpoonWM did not tile window ${index + 1}`)
  }
  async function captureLayers() {
    check(hs.fs.write(path('layers.json'), '') && hs.fs.touch(path('layers')), 'Cannot request window metadata')
    for (let i = 0; i < 20; i++) {
      await sleep(0.05)
      const data = hs.fs.read(path('layers.json'))
      if (data) return JSON.parse(data)
    }
    throw new Error('No window metadata')
  }
  async function snapshot({ id, X: x, Y: y, Width: w, Height: h }) {
    return { type: 'image', image: await hs.window.snapshotForID(id, true), imageScaling: 'scaleToFit',
      frame: videoFrame({ x, y, w, h }) }
  }
  async function pickerImage() {
    const matches = (await captureLayers()).layers.filter(w => w.layer === hs.canvas.windowLevels.overlay &&
      Math.abs(w.X + w.Width / 2 - area.x - area.w / 2) <= 1 &&
      Math.abs(w.Y + w.Height / 2 - area.y - area.h / 2) <= 1 && w.Height === 200)
    check(matches.length === 1, 'Cannot identify the workspace picker')
    return snapshot(matches[0])
  }

  function navigationLayers(layers) {
    return layers.filter(w => w.layer === hs.canvas.windowLevels.overlay && w.X === screen.x &&
      w.Y === screen.y && w.Width === screen.w && w.Height === screen.h)
  }

  const box = (x, y, w, h, fillColor, roundedRectRadii = 0) => ({ type: 'rectangle', action: 'fill',
    frame: { x, y, w, h }, fillColor, roundedRectRadii })
  const label = (text, x, w, textColor, textAlignment = 'left') => ({ type: 'text', text, textColor,
    textAlignment, textSize: 22, frame: { x, y: 657, w, h: 34 } })
  function videoFrame(f) {
    const scale = Math.min(1280 / screen.w, 720 / screen.h)
    return { x: 640 + (f.x - screen.x - screen.w / 2) * scale, y: 360 + (f.y - screen.y - screen.h / 2) * scale,
      w: f.w * scale, h: f.h * scale }
  }
  async function shot(seconds, caption, keys = '', validate = () => true) {
    if (keys) await press(keys)
    await sleep(0.35)
    const space = state(), status = wm.status()
    check(validate(space), `Unexpected layout: ${caption}`)
    const layers = [box(0, 0, 1280, 720, '#101722'), wallpaper, await snapshot(menu)]
    layers.push({ type: 'rectangle', action: 'clip', frame: videoFrame(area) })
    const visible = windows().filter(w => space.recent.includes(w.id) && !status.parked.includes(w.id))
    check(visible.length, 'No visible sample windows')
    for (const win of visible.sort((a, b) => space.recent.indexOf(b.id) - space.recent.indexOf(a.id))) {
      const frame = videoFrame(win.frame)
      layers.push({ type: 'image', image: await win.snapshot(true), imageScaling: 'scaleToFit', frame })
      if (win.id === status.focused && visible.length > 1 && !picking) {
        layers.push({ type: 'rectangle', action: 'stroke', frame, strokeColor: '#36bcaa', strokeWidth: 4, roundedRectRadii: 10 })
      }
    }
    if (picking) layers.push(box(0, 0, 1280, 720, { white: 0, alpha: 0.5 }), await pickerImage())
    layers.push({ type: 'resetClip' })
    // The search prompt and menu bar hints extend beyond the tiling area.
    let metadata
    if (navigation) {
      metadata = await captureLayers()
      const overlays = navigationLayers(metadata.layers)
      check(overlays.length === 1, `Cannot identify the ${navigation} overlay`)
      layers.push(await snapshot(overlays[0]))
    }
    const shortcut = keys.replaceAll('alt', 'Opt').replaceAll('shift', 'Shift').replaceAll('ctrl', 'Ctrl')
      .replaceAll('cmd', 'Cmd').replaceAll('space', 'Space')
      .replaceAll('return', 'Enter').replaceAll(' ', '   ')
    const banner = [box(112, 640, 1056, 62, { red: 0.07, green: 0.11, blue: 0.17, alpha: 0.9 }, 14),
      label('SpoonWM', 136, 120, '#7de6cc'), box(258, 652, 44, 38, '#314257', 8),
      label(status.active, 258, 44, '#f5f8ff', 'center'), label(caption, 324, 590, '#f5f8ff'),
      label(shortcut, 914, 230, '#b6cef9', 'right')]
    if (navigation === 'search') for (const item of banner) item.frame.y -= 90
    layers.push(...banner)
    const canvas = hs.canvas.create({ x: 0, y: 0, w: 1280, h: 720 })
    const file = `frame${frames.length}.png`
    try {
      check(canvas.appendElements(layers).imageFromCanvas()?.saveToFile(path(file)), `Cannot save ${file}`)
    } finally { canvas.destroy() }
    frames.push(`file ${file}\nduration ${seconds}\n`)
    return metadata
  }

  async function navigateNotes() {
    const before = await captureLayers(), pointer = hs.mouse.absolutePosition()
    check(!navigationLayers(before.layers).length && !before.pinned, 'Unexpected overlay or pinned log')
    try {
      navigation = 'hint'
      await shot(2.6, 'Type a yellow hint to click a control', 'ctrl+cmd+space')
      await press('escape')
      navigation = 'search'
      await shot(2, 'Or search for a control by name', 'ctrl+cmd+/')
      await shot(1.8, 'Find the Pin log checkbox', 'p i n')
      navigation = undefined
      await shot(1.8, 'Click the highlighted match', 'return')
      const clicked = await captureLayers()
      check(clicked.pinned && !navigationLayers(clicked.layers).length, 'Search did not click Pin log')
      navigation = 'scroll'
      const start = await shot(2.4, 'Scroll inside the blue outline with h j k l', 'ctrl+alt+space')
      const down = await shot(1.6, 'Scroll down through the notes', 'j j j')
      check(down.offset > start.offset, 'The notes did not scroll down')
      const up = await shot(1.6, 'Scroll back up', 'k k')
      check(up.offset < down.offset, 'The notes did not scroll up')
      await shot(1.4, 'Jump to the top', 'g g')
      navigation = undefined
      await shot(1.6, 'Exit scroll mode', 'q')
      const end = await captureLayers()
      check(!navigationLayers(end.layers).length && end.offset === 0, 'Could not exit at the top of the log')
    } finally {
      hs.mouse.setAbsolutePosition(pointer.x, pointer.y)
    }
  }

  async function record() {
    check(wm && wm.status().mode === 'tiling', 'Start SpoonWM in tiling mode')
    check(hs.permissions.checkScreenRecording(), 'Grant Screen Recording to Hammerspoon 2')
    check(!Object.keys(wm.keybindings || {}).length, 'The demo requires default shortcuts')
    const initial = wm.status()
    check(initial.displays.length === 1, 'Record with a single display')
    area = initial.displays[0].area
    screen = hs.screen.main().fullFrame.toJSON()
    const levels = hs.canvas.windowLevels
    const layers = (await captureLayers()).layers.filter(w => w.X === screen.x && w.Y === screen.y && w.Width === screen.w)
    const background = layers.find(w => w.layer === levels.desktop - 1 && w.Height === screen.h)
    menu = layers.find(w => w.layer === levels.mainMenu && w.Height === area.y - screen.y)
    check(background && menu, 'Cannot isolate the wallpaper and menu bar. Make sure the menu bar is visible.')
    wallpaper = await snapshot(background)
    original = initial.active
    const names = wm.workspaces?.names || '0123456789'
    ;[main, spare] = [...names].filter(n => /^\d$/.test(n) && !initial.workspaces[n] && !wm.workspaces?.overrides?.[n])
    check(spare, 'The demo needs two unused numbered workspaces')
    hs.eventtap.keyStroke(['alt'], main)
    await sleep(0.4)
    await open(0)
    originalMode = state().mode
    if (originalMode !== 'scrolling') await press('ctrl+w 1')
    await shot(2.4, 'Scrolling tiles in Hammerspoon 2')
    await open(1)
    await shot(1.5, 'New windows open beside the focused window')
    await open(2)
    await shot(1.5, 'New windows open beside the focused window')
    const notes = wm.status().focused
    await navigateNotes()
    await shot(1.8, 'Focus the column on the left', 'alt+h', s => s.tile !== notes)
    await shot(1.6, 'Move back to the notes', 'alt+l', s => s.tile === notes)
    for (let i = 0; i < 6; i++) await shot(i === 5 ? 1.5 : 0.2, 'Narrow the column', 'alt+shift+-')
    await shot(2.4, 'Stack the notes below the chart', 'ctrl+w s h', s => s.columns.length === 2)
    await shot(1.8, 'Detach the notes', 'ctrl+w e', s => s.columns.length === 3)
    await shot(2.4, 'Fit every window on screen with BSP', 'ctrl+w 2', s => s.mode === 'bsp')
    await shot(2, 'Rotate the split', 'alt+\\')
    await shot(2, 'Balance the tiles', 'ctrl+w b')
    await shot(2, 'Float the notes above the tiles', 'ctrl+w f', s => s.floats.includes(notes))
    await shot(1.6, 'Return the notes to the layout', 'ctrl+w f', s => !s.floats.length)
    await shot(1.8, 'Zoom in on one window', 'alt+z')
    await shot(1.6, 'Restore the layout', 'alt+z')
    await shot(2.2, `Move the notes to workspace ${spare}`, `alt+shift+${spare}`, s => s.recent.length === 1)
    await shot(1.8, `Switch back to workspace ${main}`, `alt+${main}`, s => s.recent.length === 2)
    await shot(1.6, 'Return to the previous workspace', 'alt+tab')
    await shot(1.8, 'Bring the notes back', `alt+shift+${main}`, s => s.recent.length === 3)
    picking = true
    await shot(2.6, 'Preview windows in this workspace', 'ctrl+w w')
    await shot(1.6, 'Select a preview', 'l')
    picking = false
    await shot(2.4, 'Focus the selected window', 'return', s => s.tile !== notes)
    check(hs.fs.write(path('frames.txt'), frames.join('') + `file frame${frames.length - 1}.png\n`), 'Cannot save timeline')
  }
  let failure
  try { await record() } catch (error) { failure = `${error}\n${error.stack}\n` }
  try {
    if (main && [main, spare].includes(wm.status().active)) {
      if (hs.window.focusedWindow()?.pid === pid) {
        if (picking || navigation) await press('escape')
        if (originalMode && wm.status().active === main && state().mode !== originalMode) {
          await press(originalMode === 'scrolling' ? 'ctrl+w 1' : 'ctrl+w 2')
        }
      }
      hs.eventtap.keyStroke(['alt'], original.toLowerCase())
      await sleep(0.3)
      check(wm.status().active === original, `Switch back to workspace ${original} manually`)
    }
  } catch (error) { failure = (failure || '') + `${error}\n` } finally {
    if (failure) hs.fs.write(path('error'), failure)
    else hs.fs.touch(path('done'))
  }
})
