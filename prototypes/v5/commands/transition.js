import { immutable } from '../session.js'

// Switching phones selects another actor. Updating the current actor must
// also replace its reference in the trade without touching the other phone.
export function withPlayer(state, player) {
  return immutable({
    ...state,
    p: player,
    ...(state.p && state.p === state.buyer ? { buyer: player } : {}),
    ...(state.p && state.p === state.seller ? { seller: player } : {})
  })
}

// Only the reference advances. Every intermediate version is immutable,
// including the one handed to a view or retained by a delayed callback.
export function createTurn(initial, ports) {
  let current = initial
  return Object.freeze({
    ports,
    get state() {
      return current
    },
    patch(changes) {
      if ('p' in changes) throw new TypeError('Use replacePlayer or selectActor')
      current = immutable({ ...current, ...changes })
    },
    selectActor(actor) {
      if (!actor || (actor !== current.buyer && actor !== current.seller))
        throw new Error('Unknown trade actor')
      current = immutable({ ...current, p: actor })
    },
    replacePlayer(next) {
      current = withPlayer(current, next)
    },
    updatePlayer(changes) {
      current = withPlayer(current, { ...current.p, ...changes })
    },
    model() {
      return ports.renderContext(current)
    }
  })
}

// A different character or round cannot continue the previous invoice.
// Preserve the selected phone and its peer, including the relay preference.
export function beginCharacter(ctx, player) {
  ctx.replacePlayer(player)
  if (ctx.ports.flow === 'trade') {
    ctx.patch({
      invoice: null,
      sceneReceipt: null,
      transfer: '',
      paid: false,
      received: false,
      pending: null,
      packet: null,
      quote: null
    })
  }
}
