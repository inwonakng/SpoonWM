const config = require('./config')
const manager = require('./manager')
let running

function start() {
  if (!running) {
    config.configure(this)
    running = manager.start(this)
  }
  return this
}

function stop(reason) {
  if (!running) return
  running.stop(reason)
  running = undefined
}

module.exports = {
  start, stop, shutdown: stop,
  inspect: () => running.inspect(),
  status: () => running.status(),
  logs: () => running.logs(),
  reconcile: () => running.reconcile(),
  debug: enabled => running.debug(enabled),
  summon: (target, popup) => running.summon(target, popup),
  parkPopup: (win, valid) => running.parkPopup(win, valid),
}
