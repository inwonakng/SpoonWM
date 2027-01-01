const { notice } = require('./overlay')
const name = 'SpoonWM'

// Returns nothing for a local checkout, a hand-copied Spoon or a zip install.
// Zip installs can have a checksum that installed() doesn't report.
function create(reload) {
  const { fs, spoons } = hs
  const installed = spoons.installed().find(s => s.name === name)
  if (!installed?.commit || fs.pathToAbsolute(__dirname) !== fs.pathToAbsolute(`${hs.appinfo.configDir}/Spoons/${name}`)) return
  const { source, ref, commit } = installed
  let updating = false

  // spoons.update() skips commits that don't change the version in spoon.json.
  return async function update() {
    if (updating) return
    updating = true
    notice(`Updating ${name}…`)
    try {
      const latest = await spoons.install(name, { source, ...(ref && { ref }), force: true })
      if (latest.commit === commit) notice(`${name} is already up to date`)
      else reload()
    } catch (error) {
      console.error(`${name} update: ${error}`)
      notice(`Cannot update ${name}: ` + String(error.message).slice(0, 100), 5)
    } finally { updating = false }
  }
}

module.exports = { create }
