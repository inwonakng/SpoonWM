# SpoonWM

SpoonWM is a tiling window manager for macOS built on Hammerspoon 2. Use scrolling columns to keep the focused window centered, or switch to binary space partitioning (BSP) to fit all the tiles on screen. Each virtual workspace has its own layout.

## Install

Grant Hammerspoon 2 Accessibility access in System Settings under Privacy & Security. Grant Screen Recording access if you want window previews in the picker.

Add this to your Hammerspoon 2 `init.js` and reload the configuration:

```js
hs.spoons.use('SpoonWM', {
  source: 'inwonakng/SpoonWM',
  start: true,
}).catch(error => console.error(error.message))
```

SpoonWM starts arranging open windows immediately. Press **Ctrl+W** to open the command menu, then **?** to see the shortcuts.

## Default shortcuts

| Keys | Action |
| --- | --- |
| Option + H / J / K / L | Focus left / down / up / right. Add Shift to move the window. |
| Option + 0-9 | Switch workspaces. Add Shift to bring the focused window. |
| Option + Tab | Return to the previous workspace |
| Ctrl+W, then 1 / 2 | Switch to scrolling / BSP |
| Ctrl+W, then F | Float or tile the focused window |
| Option + Z | Zoom or restore the focused window |
| Command + Tab | Pick a window on this workspace. Add Control to include all workspaces. |

To keep the macOS app switcher, add `config: { keybindings: { picker: false } },` beside `start`. See the [layout and workspace defaults](SpoonWM.spoon2/config.js) and [keybindings](SpoonWM.spoon2/keybindings.js).

## Record the demo

Run [`./demo/record.sh`](demo/record.sh) from the repository root to generate `demo.mp4`. The recorder needs `swiftc`, FFmpeg, the `hs2` CLI, and `hs.ipc.start()` in `init.js`. Grant Hammerspoon 2 Screen Recording access.

Use one display with a visible menu bar, default shortcuts and two unused numbered workspaces. Leave the keyboard and mouse idle until export. The video includes your wallpaper and menu bar.
