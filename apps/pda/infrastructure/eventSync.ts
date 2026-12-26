import { record, object, parse, numeric, strings, array } from '../../../packages/contracts/input.ts'
import { keys, verify, seal } from '../../../packages/game-domain/operations.ts'
import { receive, type Signer } from '../../../packages/game-domain/exchange.ts'
import { stats } from '../../../packages/game-domain/results.ts'
import { controls, deliveredCommands } from '../../../packages/game-domain/command.ts'
import { displayCall, validPlayer, type Member } from '../../../packages/game-domain/operations.ts'
import { acceptMap } from '../../../packages/game-domain/mapRevision.ts'
import type { FieldState } from '../../../packages/game-domain/fieldState.ts'
import { applySchedule, validSchedule, validThresholds } from '../../../packages/game-domain/emissions.ts'
import type { Info } from '../../../packages/contracts/package.ts'
import type { Run } from '../../../packages/game-domain/pilot.ts'
const generating = new Map<string, Promise<Signer>>()
export async function device(s: FieldState): Promise<Signer> {
  const id = 'mars.sign.' + s.id
  const store = s.id.startsWith('V5-SIM-') ? sessionStorage : localStorage
  const raw = store.getItem(id)
  if (raw) {
    const { secret, publicKey } = record(parse(raw))
    if (typeof secret !== 'string' || typeof publicKey !== 'string') throw Error('Invalid device key')
    return { secret, publicKey }
  }
  if (s.publicKey) throw Error('Missing device key')
  if (!generating.has(id))
    generating.set(
      id,
      keys()
        .then((pair) => {
          store.setItem(id, JSON.stringify(pair))
          return pair
        })
        .finally(() => generating.delete(id))
    )
  return generating.get(id)!
}
export async function packet(g: Info, r: Run, final = false) {
  const s = r.field!,
    signer = await device(s)
  const sent = s.outbox.slice(0, 25),
    claims = s.claims.slice(0, 25),
    reject = s.rejectQueue.slice(0, 25)
  const proof = s.leader || s.deputy
  const changes =
    proof && s.rosterTeam === s.faction
      ? s.roster
          .filter((m) => m.changed || !m.synced)
          .slice(0, 100)
          .map(({ id, call, key, changed, removed, at, rejoin }) => ({
            id,
            call,
            key,
            changed,
            removed,
            at,
            rejoin
          }))
      : []
  const body = {
    ...(proof ? { proof, changes } : {}),
    kind: 'SYNC',
    issuer: signer.publicKey,
    from: s.id,
    session: r.session,
    event: g.id,
    op: crypto.randomUUID(),
    data: {
      ...stats(s),
      stamp: Date.now(),
      call: r.call,
      balance: s.balance,
      suit: s.suit?.kind,
      mapVersion: s.mapVersion,
      team: r.team,
      release: g.field!.release,
      revision: s.revision + (final ? 1 : 0),
      final
    },
    sent,
    claims,
    reject
  }
  return {
    url: g.field!.service + '/' + g.id,
    raw: await seal(body, signer.secret),
    changes,
    proof,
    sent,
    claims,
    reject,
    revision: body.data.revision
  }
}
export async function sendPacket(p: { url: string; raw: string }): Promise<unknown> {
  const res = await fetch(p.url, {
    method: 'POST',
    body: p.raw,
    credentials: 'omit',
    redirect: 'error',
    signal: AbortSignal.timeout(10000)
  })
  if (!res.ok) throw Error('offline')
  return res.json()
}
type Row = { rank: number; points: number; call: string }
type Reply = {
  final: boolean
  roster?: { team: number; rows: Member[] }
  map?: string
  ranking: { total: number; own: Row | null; top: Row[] }
  status: { status: string; id: string; kind: string; amount?: number; to?: string }[]
  retry: number[]
  issues: string[]
  inbox: string[]
  revision: number
  config?: { version: number; release: number; schedule: unknown; thresholds: unknown }
}
function updateDeliveryStatus(s: FieldState, reply: Reply) {
  s.refreshed = Date.now()
  const r = reply.ranking
  s.rankCache = [
    'Учасники · ' + r.total,
    'Моє місце · ' + (r.own ? r.own.rank + ' · ' + r.own.call + ' · ' + r.own.points + ' балів' : '—'),
    ...r.top.map((v) => v.rank + '. ' + v.call + ' · ' + v.points)
  ].join('\n')
  const labels: Record<string, string> = {
    queued: 'У черзі',
    delivered: 'Доставлено',
    applied: 'Застосовано',
    disputed: 'Спірна операція',
    closed: 'Гру завершено',
    expired: 'Час минув',
    superseded: 'Черга заповнена · скористайтеся QR',
    rejected: 'Відхилено',
    identity: 'Перевірте реєстрацію',
    review: 'Перевірка',
    conflict: 'Конфлікт'
  }
  const reconcile = (row: FieldState['ledger'][number]) => {
    const match = row.op && reply.status.find((v) => v.id === row.op && v.kind === 'PAY')
    return match ? { ...row, status: labels[match.status] ?? match.status } : row
  }
  s.ledger = s.ledger.map(reconcile)
  s.pendingPayments = s.pendingPayments.map(reconcile)
  s.delivery = [
    ...reply.issues.map((v) => labels[v] ?? v),
    ...reply.status.map(
      (v) =>
        v.kind +
        ' ' +
        (v.amount ? v.amount + ' ₴ ' : '') +
        v.id.slice(0, 8) +
        ' · ' +
        (labels[v.status] ?? v.status)
    )
  ].join('\n')
}
function mergeRoster(s: FieldState, p: Awaited<ReturnType<typeof packet>>, reply: Reply) {
  if (reply.roster?.team === s.faction && controls(s) && p.proof === (s.leader || s.deputy)) {
    const before = s.rosterTeam === s.faction ? s.roster : []
    const pending = before.filter(
      (m) => (m.changed || !m.synced) && !p.changes.some((c) => c.id === m.id && c.changed === m.changed)
    )
    const rows = reply.roster.rows.map((row) => {
      if (
        typeof row.id !== 'string' ||
        !validPlayer(row.id) ||
        typeof row.key !== 'string' ||
        (row.key && !/^[\w-]{43}$/.test(row.key))
      )
        throw Error('Invalid roster')
      const old = before.find((m) => m.id === row.id && m.key === row.key)
      return {
        id: row.id,
        key: row.key,
        call: displayCall(row.call),
        synced: true,
        deputy: !!row.deputy,
        out: !!row.out,
        ...(old?.last !== undefined ? { last: old.last } : {}),
        ...(Number.isSafeInteger(row.at) ? { at: row.at } : {})
      }
    })
    s.rosterTeam = s.faction
    s.roster = [...pending, ...rows.filter((row) => !pending.some((m) => m.id === row.id))]
  }
}
function applyConfiguration(s: FieldState, g: Info, reply: Reply) {
  const cfg = reply.config
  if (
    cfg &&
    cfg.release === g.field?.release &&
    Number.isSafeInteger(cfg.version) &&
    cfg.version > s.configVersion &&
    validSchedule(cfg.schedule) &&
    validThresholds(cfg.thresholds)
  ) {
    applySchedule(s, cfg.schedule, cfg.thresholds, cfg.version)
  }
}
export async function applyReply(
  s: FieldState,
  g: Info,
  p: Awaited<ReturnType<typeof packet>>,
  reply: Reply
) {
  if (reply.revision > p.revision) throw Error('older device')
  if (reply.map && !g.field?.training) {
    const map = await verify(reply.map, g.id, 65536)
    if (map?.kind === 'MAP' && map.release === g.field?.release) acceptMap(s, g, map)
  }
  applyConfiguration(s, g, reply)
  const all = [...p.sent, ...p.claims, ...p.reject]
  const retry = new Set(reply.retry.map((i) => all[i]))
  const remaining = (queue: string[], batch: string[]) => [
    ...queue.filter((x) => !batch.includes(x)),
    ...batch.filter((x) => retry.has(x))
  ]
  s.outbox = remaining(s.outbox, p.sent)
  s.claims = remaining(s.claims, p.claims)
  s.rejectQueue = remaining(s.rejectQueue, p.reject)
  for (const raw of reply.inbox) {
    const b = await verify(raw, g.id)
    if (!b || (b.to !== s.id && b.kind !== 'ORD')) continue
    if (s.dead && deliveredCommands.includes(b.kind) && !s.used.includes(b.op)) continue
    if (!s.used.includes(b.op) && !s.rejected.includes(b.op)) await receive(s, g, raw)
    if (!s.used.includes(b.op)) {
      s.rejected = [...new Set([...s.rejected, b.op])]
      s.rejectQueue = [...new Set([...s.rejectQueue, raw])]
    } else s.claims = [...new Set([...s.claims, raw])]
  }
  mergeRoster(s, p, reply)
  updateDeliveryStatus(s, reply)
}

function rank(r: unknown): r is Row {
  return object(r) && numeric(r['rank']) && numeric(r['points']) && typeof r['call'] === 'string'
}
function validReply(value: unknown, count: number): value is Reply {
  if (!object(value)) return false
  const { ranking, roster, map, status, retry, issues, inbox, revision, final, config } = value
  const validRoster = () =>
    roster === undefined ||
    (object(roster) &&
      numeric(roster['team']) &&
      array(roster['rows']) &&
      roster['rows'].every(
        (m) =>
          object(m) &&
          typeof m['id'] === 'string' &&
          typeof m['key'] === 'string' &&
          typeof m['call'] === 'string' &&
          ['out', 'deputy'].every((k) => m[k] === undefined || typeof m[k] === 'boolean')
      ))
  const validRanking = () =>
    object(ranking) &&
    numeric(ranking['total']) &&
    (ranking['own'] === null || rank(ranking['own'])) &&
    array(ranking['top']) &&
    ranking['top'].every(rank)
  return (
    numeric(revision) &&
    Number.isSafeInteger(revision) &&
    revision >= 0 &&
    typeof final === 'boolean' &&
    strings(issues) &&
    strings(inbox) &&
    array(retry) &&
    retry.every((i) => numeric(i) && Number.isSafeInteger(i) && i >= 0 && i < count) &&
    validRanking() &&
    (map === undefined || typeof map === 'string') &&
    (config == null || (object(config) && numeric(config['version']) && numeric(config['release']))) &&
    validRoster() &&
    array(status) &&
    status.every(
      (s) =>
        object(s) &&
        typeof s['id'] === 'string' &&
        typeof s['kind'] === 'string' &&
        typeof s['status'] === 'string' &&
        (s['amount'] === undefined || numeric(s['amount'])) &&
        (s['to'] === undefined || typeof s['to'] === 'string')
    )
  )
}
export function syncReply(value: unknown, count: number) {
  if (!validReply(value, count)) throw Error('Invalid event reply')
  return value
}

export async function confirmFinal(raw: string, event: string, send: () => Promise<unknown>) {
  const signed = await verify(raw, event, 524288)
  if (!signed || signed.kind !== 'SYNC') return false
  const { data, sent, claims, reject } = record(signed)
  if (!object(data) || data['final'] !== true || !strings(sent) || !strings(claims) || !strings(reject))
    return false
  const reply = syncReply(await send(), sent.length + claims.length + reject.length)
  return reply.final && reply.revision === data['revision'] && reply.retry.length === 0
}
