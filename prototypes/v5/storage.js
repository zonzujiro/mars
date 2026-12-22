// Resolve localStorage inside the guard. Access to the property itself can fail.
export function bindStorage({ key, flow }, open = () => window.localStorage) {
  const layoutKey = 'mars.v5.layouts.1',
    modeKey = 'mars.v5.tactical'
  // A temporary read denial must not turn the demo fixture into a replacement save.
  const unread = new Set()
  function read(name, fallback) {
    let value
    try {
      value = open().getItem(name)
      unread.delete(name)
    } catch {
      unread.add(name)
      return fallback
    }
    try {
      return name === modeKey ? value === 'on' : (JSON.parse(value) ?? fallback)
    } catch {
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
      }
      db.setItem(name, name === modeKey ? value : JSON.stringify(value))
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
    saveTactical: (on) => write(modeKey, on ? 'on' : 'off')
  })
}
