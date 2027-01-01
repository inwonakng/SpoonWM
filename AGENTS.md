# Working on SpoonWM

## Runtime

SpoonWM runs in Hammerspoon 2's JavaScript runtime on macOS. The CommonJS modules in `SpoonWM.spoon2/` use the host's `hs` global and geometry types such as `HSRect`. Check the installed API declarations in `/Applications/Hammerspoon 2.app/Contents/Resources/hammerspoon.d.ts`. Hammerspoon 1 Lua examples use different APIs.

To test a checkout, replace `source` in the [README setup](README.md#install) with `path: '/absolute/path/to/SpoonWM.spoon2'` and reload. A source install uses the installed copy even after you edit the checkout. Get permission before editing the user's configuration or taking keyboard focus.

## Code map

- `init.js` exposes the Spoon API. `config.js` applies defaults before `manager.js` starts watchers and controls. Pair each registration with cleanup in `stop()`.
- `registry.js` reconciles window filter events with Accessibility (AX) scans. A missing AX handle can be temporary. Preserve the layout slot during recovery.
- `manager.js` applies window rules, selects the focused item and saves state in `hs.userdefaults`. Preserve compatibility with `spoonwm.layout`, `spoonwm.mode` and `spoonwm.popups`. Don't clear the user's defaults to test a change.
- `recall.js` matches windows to saved records after a reboot or app relaunch, when their IDs change. It compares title hashes, then falls back to an app's only window. Don't save readable titles.
- `desktop.js` assigns virtual workspaces to displays. `workspace.js` owns focus history and scrolling columns. `bsp.js` owns the split tree. Keep both layouts consistent when adding or removing a tile.
- `placement.js` writes and verifies window frames. It parks off-screen windows with one pixel visible rather than minimizing them. In normal mode, `normal.js` limits placement to summoned popups.
- `keybindings.js` validates shortcuts. `controls.js` dispatches commands through hotkeys and the event taps in `input.js`. The command menu and picker use `hud.js`, `picker.js` and shared canvas helpers in `overlay.js`. `indicator.js` draws the menu bar icon.
- `update.js` reinstalls SpoonWM from its GitHub source. It offers no update when SpoonWM runs from a `path` checkout.
- `nav.js` manages keyboard navigation sessions and Accessibility scans. `hints.js` handles click hints and search, with extra Safari targets from `safari.js`. `scroll.js` handles scrolling within the focused window.

## Debugging and verification

In the Hammerspoon 2 console, use `hs.spoons.SpoonWM.status()` for workspace membership, focus and parked windows. `inspect()` on the same object shows the focused window and matching rules. Use `logs().slice(-20)` for recent events. `reconcile()` forces a rescan and can move windows.

There is no automated test runner. Use `node --check` on changed JavaScript files for syntax only. For layout changes, open sample windows, switch between scrolling and BSP, then move a window to another workspace and back. Check focus and visible frames against `status()`. For persistence changes, verify the layout survives a reload.

## Record the demo

Run [`./demo/record.sh`](demo/record.sh) from the repository root with `swiftc`, FFmpeg and `hs2` on the path. Hammerspoon 2 needs `hs.ipc.start()` in `init.js` and Screen Recording access. Use one display with a visible menu bar, default shortcuts and two unused numbered workspaces.

The recorder sends real keystrokes, clicks a sample control, scrolls the field notes and replaces the ignored `demo.mp4`. Leave the keyboard and mouse idle until export. Review the video before publishing it, especially the wallpaper and menu bar.
