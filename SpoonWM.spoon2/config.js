// hs.spoons.use applies the caller's options to the Spoon before start().
function configure({ layout = {}, workspaces = {}, displays = {}, rules = [], keybindings, rex }) {
  config.layout = {
    default: 'scrolling', gap: 5, resizeStep: 0.05,
    ...layout,
    scrolling: { width: 0.9, minWidth: 0.3, maxWidth: 0.9, ...layout.scrolling },
    bsp: { ratio: 0.5, minRatio: 0.1, maxRatio: 0.9, ...layout.bsp },
    popup: { width: 0.8, height: 0.85, ...layout.popup },
  }
  config.workspaces = { names: '0123456789', overrides: {}, ...workspaces }
  config.keybindings = require('./keybindings').configure(keybindings, config.workspaces.names, rex?.shortcuts)
  config.displays = displays
  config.rules = rules
}

const config = { configure }
module.exports = config
