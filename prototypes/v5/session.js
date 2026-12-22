// Remember only fully traversed immutable graphs so unchanged branches are shared.
const published = new WeakSet()
export function immutable(value, seen = new WeakSet()) {
  if (value && typeof value === 'object' && !published.has(value) && !seen.has(value)) {
    seen.add(value)
    Object.freeze(value)
    for (const item of Object.values(value)) immutable(item, seen)
    published.add(value)
  }
  return value
}

export function createSession() {
  let snapshot = immutable({
    sceneReceipt: null,
    seller: null,
    buyer: null,
    invoice: null,
    relay: true,
    transfer: '',
    paid: false,
    received: false,
    p: null,
    archive: [],
    role: 0,
    page: 'Стан',
    back: {},
    photo: '',
    running: false,
    layouts: {},
    draft: null,
    tactical: false,
    layer: 0,
    marked: -1,
    trail: [],
    pending: null,
    example: 0,
    packet: null,
    quote: null
  })
  let busy = false
  return Object.freeze({
    read: () => snapshot,
    update(reduce) {
      if (busy) throw Error('Recursive simulation update')
      busy = true
      try {
        const next = reduce(snapshot)
        if (!next || typeof next.then === 'function') throw TypeError('Expected a synchronous next state')
        snapshot = immutable(next)
      } finally {
        busy = false
      }
    }
  })
}
