// A record and the updated ledger are returned together. Never append to the caller's log.
export function record(player, uid, k, t, { detail = '', extra = {}, notify = false } = {}) {
  const event = { k, t, detail, id: uid(), time: player.clock, team: player.team, ...extra }
  if (k === 'doc') event.unread ??= true
  const alerts = notify && !(player.offline && k === 'hp') ? [event.id, ...player.alerts] : player.alerts
  return { player: { ...player, log: [event, ...player.log], alerts }, event }
}
export function credit(player, uid, amount, { reason, who, notify = false, extra = {} }) {
  const cash = player.cash + amount
  return record({ ...player, cash }, uid, 'cash', reason, {
    detail: who,
    extra: { amount, balance: cash, ...extra },
    notify: notify
  })
}
export const emptyOffice = () => ({ members: [], devices: [], issued: [], sales: [] })
