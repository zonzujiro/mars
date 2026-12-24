import { authorized } from '../domain/exchange.ts'
import { DatabaseSync } from 'node:sqlite'
import { createServer } from 'node:http'
import { verify, validAmount } from '../domain/operations.ts'
import { score } from '../domain/results.ts'
import { validSchedule, validThresholds } from '../domain/emissions.ts'
const check = (ok, reason = 'invalid') => {
  if (!ok) throw Error(reason)
}
const id = (v) => typeof v === 'string' && /^[A-Za-z0-9-]{1,96}$/.test(v)
const key = (v) => typeof v === 'string' && /^[\w-]{43}$/.test(v)
const natural = (v) => Number.isSafeInteger(v) && v >= 0 && v < 1e14
function snapshot(d) {
  const values = {}
  for (const k of [
    'alive',
    'deaths',
    'stormDeaths',
    'survived',
    'quests',
    'ach',
    'notes',
    'earned',
    'rescues',
    'balance',
    'team',
    'revision',
    'release',
    'stamp'
  ]) {
    check(natural(d[k]))
    values[k] = d[k]
  }
  check(
    d.stormDeaths <= d.deaths &&
      d.ach <= 35 &&
      d.team >= 1 &&
      d.team <= 7 &&
      typeof d.call === 'string' &&
      d.call.length <= 128
  )
  return { ...values, call: d.call, final: d.final === true, received: Date.now() }
}
export function standings(players, who) {
  const rows = players
    .filter((p) => p.data)
    .map(({ player, data }) => ({ player, call: data.call, points: score(data) }))
    .sort((a, b) => b.points - a.points || a.player.localeCompare(b.player))
  let rank = 0
  const list = rows.map((r, i) => {
    if (!i || rows[i - 1].points !== r.points) rank = i + 1
    return { ...r, rank }
  })
  return { top: list.slice(0, 20), total: list.length, own: list.find((r) => r.player === who) ?? null }
}
export function events(path) {
  const db = new DatabaseSync(path)
  db.exec('CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, record TEXT NOT NULL)')
  function load(event) {
    check(id(event))
    const row = db.prepare('SELECT record FROM events WHERE id=?').get(event)
    check(row, 'event')
    return JSON.parse(row.record)
  }
  function save(event, data) {
    db.prepare('INSERT OR REPLACE INTO events VALUES(?,?)').run(event, JSON.stringify(data))
  }
  function transaction(work) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = work()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  function manage(event, action, input) {
    check(id(event))
    if (action === 'create') {
      check(!input.expires || natural(input.expires))
      check(key(input.authority) && !db.prepare('SELECT 1 FROM events WHERE id=?').get(event))
      save(event, {
        release: input.release,
        expires: input.expires,
        authority: input.authority,
        players: [],
        ops: [],
        audit: [],
        config: null
      })
      return
    }
    const e = load(event)
    if (action === 'results') return e
    if (action === 'review') {
      const op = e.ops.find((o) => o.id === input.id)
      check(op && typeof input.note === 'string' && input.note.trim().length > 0 && input.note.length <= 500)
      op.review = { note: input.note, time: Date.now() }
    } else if (action === 'publish') {
      check(
        validSchedule(input.schedule) &&
          validThresholds(input.thresholds) &&
          input.clock === 'local' &&
          validAmount(input.version) &&
          validAmount(input.release)
      )
      if (JSON.stringify(input) === JSON.stringify(e.config)) return e.config
      check(input.version > (e.config?.version ?? 0), 'stale')
      e.config = input
    } else {
      const { player, session, issuer } = input
      const old = e.players.find((p) => p.player === player)
      if (action === 'disable') {
        check(old)
        old.disabled = true
      } else {
        check(id(player) && id(session) && key(issuer) && issuer !== e.authority)
        check(!e.players.some((p) => p.issuer === issuer || p.session === session))
        if (action === 'enroll') {
          check(!old)
          e.players.push({ player, session, issuer })
        } else {
          check(action === 'replace' && old?.disabled && !old.data?.final)
          Object.assign(old, { session, issuer, disabled: false })
        }
      }
    }
    e.audit.push({ action, input, time: Date.now() })
    save(event, e)
    return e.config
  }
  async function sync(event, raw) {
    const b = await verify(raw, event, 524288)
    check(b?.kind === 'SYNC' && id(b.session), 'signature')
    const { from, session, issuer } = b
    const d = snapshot(b.data)
    const codes = [b.sent, b.claims, b.reject].flat()
    check(codes.length <= 100 && [b.sent, b.claims, b.reject].every(Array.isArray))
    const bodies = await Promise.all(codes.map((code) => verify(code, event)))
    const authority = load(event).authority
    const proofs = await Promise.all(
      bodies.map((o) =>
        o && ['SALE', 'RPR', 'JOIN', 'QRWD'].includes(o.kind)
          ? authorized({ id: event, field: { authority } }, o, o.kind === 'JOIN' ? 'lead' : 'trader')
          : false
      )
    )
    return transaction(() => {
      const e = load(event),
        p = e.players.find((p) => p.player === from)
      check(p && !p.disabled && p.issuer === issuer && p.session === session, 'identity')
      if (!p.data || (!p.data.final && d.revision > p.data.revision)) {
        if (p.data)
          check(
            [
              'deaths',
              'stormDeaths',
              'earned',
              'ach',
              'quests',
              'notes',
              'alive',
              'survived',
              'rescues'
            ].every((k) => d[k] >= p.data[k]),
            'restore conflict'
          )
        p.data = d
      }
      if (p.data.final && d.final && p.data.revision !== d.revision) throw Error('conflicting final')
      const issues = [],
        retry = []
      for (const [i, o] of bodies.entries()) {
        const sent = i < b.sent.length,
          rejected = i >= b.sent.length + b.claims.length
        const admin = ['HEAL', 'REV', 'ACH', 'ROLE'].includes(o?.kind)
        const payer = e.players.find((x) => x.player === o?.from)
        const valid =
          o &&
          ((admin && o.issuer === e.authority && o.to) ||
            (payer &&
              !payer.disabled &&
              payer.issuer === o.issuer &&
              ((o.kind === 'PAY' && validAmount(o.amount)) || proofs[i])))
        if (!valid || (sent ? o.from !== from : o.to && o.to !== from) || o.from === o.to) {
          issues.push('identity')
          retry.push(i)
          continue
        }
        let op = e.ops.find((r) => r.id === o.op)
        if (op && op.code !== codes[i]) {
          issues.push('conflict')
          retry.push(i)
          continue
        }
        if (!op) {
          op = {
            id: o.op,
            code: codes[i],
            kind: o.kind,
            to: o.to,
            from: o.from,
            issuer: o.issuer,
            amount: o.amount,
            currency: 'UAH',
            time: Date.now(),
            status:
              e.expires && e.expires < Date.now()
                ? 'expired'
                : e.players.find((x) => x.player === o.to)?.data?.final
                  ? 'closed'
                  : 'queued',
            claims: []
          }
          e.ops.push(op)
        }
        if (!sent) {
          const previous = op.claims.find((c) => c.player === from)
          if (!previous)
            op.claims.push({ player: from, time: Date.now(), status: rejected ? 'rejected' : 'applied' })
          op.status = op.claims.length > 1 ? 'disputed' : op.claims[0].status
          if (op.status === 'disputed') issues.push('disputed')
        }
      }
      const inbox = []
      for (const op of e.ops) {
        if (
          !['PAY', 'ROLE', 'HEAL', 'REV', 'ACH'].includes(op.kind) ||
          op.to !== from ||
          !['queued', 'delivered'].includes(op.status) ||
          inbox.length >= 20
        )
          continue
        if (
          op.kind === 'PAY' &&
          !e.players.some((x) => x.player === op.from && !x.disabled && x.issuer === op.issuer)
        ) {
          op.status = 'review'
          continue
        }
        if (e.expires && e.expires < Date.now()) {
          op.status = 'expired'
          continue
        }
        if (p.data.final) {
          op.status = 'closed'
          continue
        }
        op.status = 'delivered'
        inbox.push(op.code)
      }
      const status = e.ops
        .filter((o) => o.from === from || o.claims.some((c) => c.player === from))
        .filter(
          (o, i, all) =>
            i >= all.length - 20 || o.kind === 'PAY' || o.status === 'disputed' || o.status === 'review'
        )
        .map(({ id, status, kind, amount, to }) => ({ id, status, kind, amount, to }))
      save(event, e)
      return {
        inbox,
        status,
        issues,
        retry,
        revision: p.data.revision,
        final: p.data.final,
        config: e.config,
        ranking: standings(e.players, from)
      }
    })
  }
  async function publish(event, raw) {
    const b = await verify(raw, event, 65536)
    check(b?.kind === 'CONFIG')
    const cfg = JSON.parse(b.item)
    return transaction(() => {
      const e = load(event)
      check(b.issuer === e.authority && (!e.expires || e.expires > Date.now()))
      check(cfg.release === (e.release ?? e.config?.release ?? 1))
      check(cfg.version === (e.config?.version ?? 0) + 1 || cfg.version === e.config?.version)
      manage(event, 'publish', cfg)
      return load(event).config
    })
  }
  return { close: () => db.close(), sync, publish, manage: (...args) => transaction(() => manage(...args)) }
}
export function http(service, origin) {
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Access-Control-Allow-Methods', 'POST')
    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      return res.end()
    }
    try {
      check(req.method === 'POST' && /^\/[a-zA-Z0-9-]+(?:\/publish)?$/.test(req.url))
      let raw = ''
      for await (const chunk of req) {
        raw += chunk
        check(raw.length <= 524288)
      }
      const [, event, action] = req.url.split('/')
      const data = action === 'publish' ? await service.publish(event, raw) : await service.sync(event, raw)
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    } catch {
      res.writeHead(400)
      res.end('Rejected')
    }
  })
}
