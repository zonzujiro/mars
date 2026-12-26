import { sampleDocuments } from '../simulation/history.js'
import { qr } from './codes.js'
import { go } from './navigation.js'

export function onShareEntry(ctx, { k }) {
  const entry = ctx.state.p.log.find((e) => e.k === 'doc' && e.id === k)
  if (!entry || ctx.state.p.dead || ctx.state.p.closed || ctx.state.p.ended) return
  const sampleId =
    entry.sampleId ?? sampleDocuments().find((row) => row.t === entry.t && row.detail === entry.detail)?.time
  const data = sampleId
    ? { kind: 'journal', sampleId }
    : { kind: 'journal', title: entry.t, text: entry.detail }
  return qr(ctx, data, entry.t)
}

export function onFindings(ctx) {
  return go(ctx, 'Журнал')
}
