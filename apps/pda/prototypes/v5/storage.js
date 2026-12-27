import { validAppearance } from './appearance.js'

function validSave(data) {
  const p = data?.p
  return (
    typeof p?.name === 'string' &&
    typeof p.team === 'string' &&
    [p.log, p.alerts, p.widgets, p.items, p.seen, data.archive ?? []].every(Array.isArray) &&
    p.log.every((event) => typeof event?.t === 'string') &&
    (data.archive ?? []).every((entry) => entry && Array.isArray(entry.log))
  )
}
function validLayouts(data) {
  return (
    data &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    Object.values(data).every((layout) => Array.isArray(layout?.order))
  )
}

// Resolve localStorage inside the guard. Access to the property itself can fail.
export function bindStorage({ key, flow }, open = () => window.localStorage) {
  const layoutKey = 'mars.v5.layouts.1',
    modeKey = 'mars.v5.tactical',
    appearanceKey = 'mars.v5.appearance.173'
  // A temporary read denial must not turn the demo fixture into a replacement save.
  const unread = new Set()
  let observed
  function read(name, fallback) {
    let value
    try {
      value = open().getItem(name)
      if (name === key) observed = value
      unread.delete(name)
    } catch {
      unread.add(name)
      return fallback
    }
    try {
      if (name === modeKey) return value === 'on'
      if (value === null) return fallback
      const data = JSON.parse(value)
      if (
        name === key ? validSave(data) : name === appearanceKey ? validAppearance(data) : validLayouts(data)
      )
        return data
      unread.add(name)
      return fallback
    } catch {
      unread.add(name)
      return fallback
    }
  }
  function write(name, value) {
    if (flow) return true
    try {
      const db = open()
      if (unread.has(name)) {
        if (db.getItem(name) !== null) return false
        unread.delete(name)
        if (name === key) observed = null
      }
      if (name === key && observed !== undefined && db.getItem(name) !== observed) return false
      const encoded = name === modeKey ? value : JSON.stringify(value)
      db.setItem(name, encoded)
      if (name === key) observed = encoded
      return true
    } catch {
      return false
    }
  }
  return Object.freeze({
    load: () => (flow ? null : read(key, null)),
    save: (p, archive) => write(key, { p, archive }),
    layouts: () => (flow ? {} : read(layoutKey, {})),
    saveLayouts: (layouts) => write(layoutKey, layouts),
    tactical: () => read(modeKey, false),
    appearance: () => read(appearanceKey, { theme: 'classic', simple: false }),
    saveAppearance: (appearance) => write(appearanceKey, appearance),
    saveTactical: (on) => write(modeKey, on ? 'on' : 'off')
  })
}
