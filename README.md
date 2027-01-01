# SpoonWM

SpoonWM is a tiling window manager for macOS built on Hammerspoon 2. Use scrolling columns to keep the focused window centered, or switch to binary space partitioning (BSP) to fit all the tiles on screen. Each virtual workspace has its own layout. You can also [click and scroll with the keyboard](#keyboard-navigation) while tiling is on or off.

https://github.com/user-attachments/assets/9f93f9d4-29b0-4300-89fd-9cc73a6e047e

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
| Ctrl+W, then R / M | Resize the focused window / move a floating window. Press Esc or Q to exit. |
| Ctrl+W, then B | Reset a floating window's size and position, reset the column width, or balance BSP splits |
| Ctrl+W, then Shift + U | Install the latest SpoonWM and reload. Hidden when running from a local checkout. |
| Option + Z | Zoom or restore the focused window |
| Command + Tab | Pick a window on this workspace. Add Control to include all workspaces. |

## Keyboard navigation

These shortcuts work in both tiling and normal mode. Press Esc to cancel.

| Keys | Action |
| --- | --- |
| Ctrl + Command + Space | Show yellow hints on clickable controls. Type a hint to click it. |
| Ctrl + Command + / | Search controls by text. Use Tab or Shift+Tab to cycle through matches and Return to click. |
| Ctrl + Option + Space | Highlight the active scroll area in blue. Use Tab or Shift+Tab to switch areas, or type an area's label. |

For a right-click, hold Shift on the last hint letter or on Return. Use Option for a double-click or Control to move the pointer without clicking.

In scroll mode, use `h` / `j` / `k` / `l` for left / down / up / right. Hold a key to keep scrolling and add Shift to go faster. Use `d` / `u` for larger steps, `gg` for the top and `G` for the bottom. Press `q` to exit.

## Customize shortcuts

Use `clickHints`, `clickSearch` and `scroll` in `config.keybindings` to change the activation shortcuts. For example, `scroll: [['ctrl', 'alt'], 's']` starts scroll mode with Ctrl+Option+S. Set any of these bindings to `false` to disable it.

To keep the macOS app switcher, add `config: { keybindings: { picker: false } },` beside `start`. See the [layout and workspace defaults](SpoonWM.spoon2/config.js) and [keybindings](SpoonWM.spoon2/keybindings.js).
