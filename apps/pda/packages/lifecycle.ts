import { validProfile } from '../../../packages/game-domain/field.ts'
import { confirmFinal } from '../infrastructure/eventSync.ts'
import { record, simulation, object, array, strings } from '../../../packages/contracts/input.ts'
import { practiceId } from './practice'
import { organizerSlot } from '../infrastructure/organizerKey'
import { packet, sendPacket } from '../infrastructure/eventSync'
import { resultText } from '../../../packages/game-domain/results'
import { library, load, install, verify, type Package } from './files'
import { download, updateSource } from './download'
import { compatibleUpdate } from './updates'
import { signatureBytes } from '../../../packages/contracts/package'
import { openProgress, simulationKey } from '../infrastructure/progress'
import { openedMaterials, type Material } from '../../../packages/game-domain/archive'
import type { Run } from '../../../packages/game-domain/pilot'

export type DocumentEntry = { title: string; text: string; media?: Blob; hint?: string; image?: string }
export type Entry = { game: string; documents: DocumentEntry[] }
export type Identity = {
  call: string
  bio: string
  player?: Record<string, unknown>
  history?: unknown[]
  fieldProfile?: import('../../../packages/game-domain/field').Profile
}
const legacy = 'mars.active-game'
const guard = <T>(task: () => Promise<T>) => navigator.locks.request('mars.sector', task)
export const occupied = 'Активна гра вже є. Спочатку завершіть її.'
function identity(value: unknown): value is Identity {
  if (!object(value)) return false
  const { call, bio, player, history, fieldProfile: f } = value
  return (
    typeof call === 'string' &&
    typeof bio === 'string' &&
    (player === undefined || object(player)) &&
    (history === undefined || array(history)) &&
    (f === undefined || validProfile(f))
  )
}
async function profile() {
  const value: unknown = await library((s) => s.get(['profile']))
  if (value !== undefined && !identity(value)) throw Error('Invalid profile')
  return value
}
function entry(value: unknown): value is Entry {
  return (
    object(value) &&
    typeof value['game'] === 'string' &&
    array(value['documents']) &&
    value['documents'].every(
      (d) =>
        object(d) &&
        typeof d['title'] === 'string' &&
        typeof d['text'] === 'string' &&
        (d['media'] === undefined || d['media'] instanceof Blob) &&
        ['hint', 'image'].every((k) => d[k] === undefined || typeof d[k] === 'string')
    )
  )
}
export async function archive() {
  const rows: unknown = await library((s) => s.getAll(IDBKeyRange.bound(['archive'], ['archive', []])))
  if (!array(rows) || !rows.every(entry)) throw Error('Invalid archive')
  return rows
}

function documentFor(item: Material, pack?: Package): DocumentEntry {
  if (!pack) {
    if (item === 'brief')
      return {
        title: 'Вступ до гри',
        text: 'Зв’язок обірвався. Знайдіть рацію в черговій кімнаті та зчитайте її мітку.'
      }
    if (item === 'radio')
      return {
        title: 'Останній сеанс',
        text: '«Сьомий, озовися. Зміна на посту. Перевір журнал біля входу».'
      }
    return {
      title: 'Фото з поста',
      text: 'Знімок отримано. Зв’язок із постом відновлено.',
      image: '/post.png'
    }
  }
  const { info, bytes, mapStart, audioStart } = pack
  if (item === 'brief') return { title: 'Вступ до гри', text: info.brief }
  if (item === 'radio')
    return {
      title: info.mapTitle,
      text: info.mapText,
      media: new Blob([bytes.slice(mapStart, audioStart)], { type: 'image/png' })
    }
  return {
    title: info.audioTitle,
    ...(info.field?.audioImage !== undefined ? { image: info.field.audioImage } : {}),
    text: info.audioText,
    hint: info.hint,
    media: new Blob([bytes.slice(audioStart)], { type: 'audio/mpeg' })
  }
}

async function survivor(id: string, run: Run): Promise<Identity> {
  const previous = await profile()
  const raw = localStorage.getItem(simulationKey(id, run.session, false))
  const fallback = {
    ...previous,
    call: run.call,
    bio: run.bio ?? previous?.bio ?? '',
    player: previous?.player ?? { id: run.session ?? crypto.randomUUID() }
  }
  if (run.field) return { ...fallback, player: { id: run.field.id }, fieldProfile: run.field.profile }
  if (!raw) return fallback
  try {
    const { p, history } = simulation(raw)
    if (
      !p ||
      typeof p['name'] !== 'string' ||
      typeof p['team'] !== 'string' ||
      ![p['items'], p['log'], p['widgets'], p['seen'], p['alerts'], history].every(Array.isArray)
    )
      throw Error('profile')
    if (p['ended']) return { call: '', bio: '', history }
    // Carry the character, never the event's codes, objectives or rehearsal.
    const player = Object.fromEntries(
      [
        'id',
        'photo',
        'items',
        'cash',
        'suit',
        'log',
        'widgets',
        'layoutVersion',
        'clock',
        'team',
        'hp',
        'rad',
        'dead',
        'search',
        'searching',
        'returnTime'
      ]
        .filter((k) => k in p)
        .map((k) => [k, p[k]])
    )
    return { call: p['name'], bio: typeof p['bio'] === 'string' ? p['bio'] : '', player, history }
  } catch {
    await library((s) => s.put(raw, ['unreadable', id, run.session ?? 'legacy']), true)
    return fallback
  }
}

// A durable receipt makes interruption between the two storage engines recoverable.
async function cleanup() {
  const receipt: unknown = await library((s) => s.get(['cleanup']))
  if (receipt === undefined) return
  const { id, session, authority } = record(receipt)
  if (
    typeof id !== 'string' ||
    !id ||
    (session !== undefined && typeof session !== 'string') ||
    (authority !== undefined && typeof authority !== 'string')
  )
    throw Error('Invalid cleanup receipt')
  if (authority) localStorage.removeItem(organizerSlot(id, authority))
  localStorage.removeItem('mars.pilot.' + id.toLowerCase())
  for (const sandbox of [true, false]) localStorage.removeItem(simulationKey(id, session, sandbox))
  if (localStorage.getItem(legacy) === id) localStorage.removeItem(legacy)
  await library((s) => s.delete(['cleanup']), true)
}
async function active(): Promise<string | undefined> {
  await cleanup()
  const selected: unknown = await library((s) => s.get(['active']))
  if (selected !== undefined) {
    if (typeof selected !== 'string') throw Error('Invalid selection')
    return selected || undefined
  }
  return localStorage.getItem(legacy) || (openProgress('P1').initial.team ? 'P1' : undefined)
}
async function retryResults() {
  const waiting: unknown = await library((s) => s.getAll(IDBKeyRange.bound(['pending'], ['pending', []])))
  if (!array(waiting)) throw Error('Invalid pending queue')
  for (const p of waiting)
    try {
      const { url, raw, key } = record(p)
      if (
        typeof url !== 'string' ||
        typeof raw !== 'string' ||
        !strings(key) ||
        key.length !== 4 ||
        key[0] !== 'pending'
      )
        continue
      if (key[1] && (await confirmFinal(raw, key[1], () => sendPacket({ url, raw }))))
        await library((s) => s.delete(key), true)
    } catch {
      /* retry on reconnect or startup */
    }
}
const flush = () => {
  void retryResults().catch(() => {})
}
if (typeof window !== 'undefined') window.addEventListener('online', flush)

function archiveDocuments(id: string, run: Run, pack?: Package) {
  const documents = openedMaterials(run).map((item) => documentFor(item, pack))
  if (run.field) documents.push({ title: 'Підсумки гри', text: resultText(run.field) })
  function appendSharedMaterials() {
    for (const [item, record] of [
      ['radio', '@map'],
      ['post', '@radio']
    ] as const) {
      if (pack && run.field?.copies?.includes(record) && !openedMaterials(run).includes(item)) {
        const doc = documentFor(item, pack)
        documents.push({ ...doc, text: 'Від гравця · ' + doc.text })
      }
    }
  }
  appendSharedMaterials()
  for (const n of pack?.info.field?.entries ?? []) {
    const copy = run.field?.copies?.includes(n.id)
    if (!copy && !run.field?.notes.includes('MARS:' + id + ':NOTE:' + n.id)) continue
    const media =
      n.type !== 'audio'
        ? undefined
        : n.audio
          ? new Blob(
              [Uint8Array.from(atob(n.audio.slice(n.audio.indexOf(',') + 1)), (c) => c.charCodeAt(0))],
              {
                type: 'audio/mpeg'
              }
            )
          : documentFor('post', pack).media
    documents.push({
      title: n.title,
      text: (copy ? 'Від гравця · ' : '') + n.text,
      ...(media ? { media } : {}),
      ...(n.image !== undefined ? { image: n.image } : {})
    })
  }
  return documents
}
async function complete(id: string, run: Run, pack?: Package, inactive = false) {
  const documents = archiveDocuments(id, run, pack)
  const pending: { url: string; raw: string; key: string[] }[] = []
  if (run.field && pack?.info.field?.service && !pack.info.field.training) {
    const f = run.field
    for (let i = 0; i < Math.max(1, f.outbox.length, f.claims.length, f.rejectQueue.length); i += 25) {
      const { url, raw } = await packet(
        pack.info,
        {
          ...run,
          field: {
            ...f,
            outbox: f.outbox.slice(i),
            claims: f.claims.slice(i),
            rejectQueue: f.rejectQueue.slice(i)
          }
        },
        true
      )
      pending.push({ url, raw, key: ['pending', id, run.session!, String(i)] })
    }
  }
  const character = inactive ? undefined : await survivor(id, run)
  await library((s) => {
    for (const p of pending) s.put(p, p.key)
    if (documents.length)
      s.add({ game: pack?.info.title ?? 'Тиша в ефірі', documents }, [
        'archive',
        Date.now(),
        crypto.randomUUID()
      ])
    if (character) s.put(character, ['profile'])
    s.delete(id)
    if (!inactive) {
      s.delete(['updates'])
      s.put('', ['active'])
    }
    return s.put({ id, session: run.session, authority: pack?.info.field?.authority }, ['cleanup'])
  }, true)
  await cleanup()
  if (pending.length) flush()
}
export const saveProgress = (id: string, run: Run, write: () => boolean, installation?: string) =>
  guard(async () => {
    if (id === practiceId) return !installation && !!run.field && !(await active()) && write()
    if ((await active()) !== id) return false
    if (id !== 'P1' && (await library((s) => s.get(['installation']))) !== installation) return false
    if (run.team && !run.field) {
      const raw = localStorage.getItem(simulationKey(id, run.session, false))
      if (raw) {
        let state
        try {
          state = simulation(raw)
        } catch {
          /* unreadable field records use the fallback */
        }
        if (state?.p?.['ended'] || (state?.history.length ?? 0) > (run.generation ?? 0)) return false
      }
    }
    return write()
  })
export const finish = (id: string, run: Run) =>
  guard(async () => {
    if ((await active()) !== (id === practiceId ? undefined : id)) throw Error('stale')
    const progress = openProgress(id)
    const keys = Object.keys({ ...progress.initial, ...run }) as (keyof Run)[]
    if (
      progress.unavailable ||
      keys.some((k) => JSON.stringify(progress.initial[k]) !== JSON.stringify(run[k]))
    )
      throw Error('stale')
    if (id === practiceId) {
      progress.clearSimulation(run.session)
      localStorage.removeItem('mars.pilot.' + id.toLowerCase())
      return
    }
    await complete(id, run, id === 'P1' ? undefined : await load(id))
  })
export const discard = (id: string, installation?: string) =>
  guard(async () => {
    if ((await library((s) => s.get(['installation']))) !== installation) throw Error('stale')
    const progress = openProgress(id)
    if ((await active()) !== id || progress.unavailable || progress.initial.team) throw Error('started')
    await library((s) => {
      s.delete(id)
      s.delete(['updates'])
      return s.put('', ['active'])
    }, true)
    if (localStorage.getItem(legacy) === id) localStorage.removeItem(legacy)
  })

async function migrateOthers(selected?: string) {
  if (await library((s) => s.get(['migrated']))) return
  const keys = await library((s) => s.getAllKeys())
  for (const id of ['P1', ...keys]) {
    if (typeof id !== 'string' || id === selected) continue
    const progress = openProgress(id)
    if (!progress.initial.finished) continue
    const pack = id === 'P1' ? undefined : await load(id).catch(() => undefined)
    if (id !== 'P1' && !pack) continue // Leave damaged legacy bytes available for recovery.
    await complete(id, progress.initial, pack, true)
  }
  await library((s) => s.put(true, ['migrated']), true)
}
export const restore = () =>
  guard(async () => {
    flush()
    const id = await active()
    await migrateOthers(id)
    if (id) {
      const pack = id === 'P1' ? undefined : await load(id)
      const progress = openProgress(id)
      if (
        progress.unavailable ||
        (progress.initial.team && !!progress.initial.field !== (pack?.info.edition === 2))
      )
        throw Error('save')
      if (progress.initial.finished) await complete(id, progress.initial, pack)
      else if (pack || progress.initial.team) return { pack, identity: await profile() }
      else localStorage.removeItem(legacy)
    }
    return null
  })
export const acquire = (file: File, source?: string) =>
  guard(async () => {
    if (await active()) throw Error(occupied)
    const pack = await install(
      file,
      (id) => {
        const saved = openProgress(id)
        if (saved.unavailable || saved.initial.team) throw Error('save')
      },
      source ? updateSource(source) : undefined
    )
    return { pack, identity: await profile() }
  })

type Origin = { id: string; installation: string; source: string; revision: number; signature: ArrayBuffer }
async function origin(): Promise<Origin | undefined> {
  const value: unknown = await library((s) => s.get(['updates']))
  if (value === undefined) return
  const { id, installation, source, revision, signature } = record(value)
  if (
    typeof id !== 'string' ||
    typeof installation !== 'string' ||
    typeof source !== 'string' ||
    typeof revision !== 'number' ||
    !Number.isSafeInteger(revision) ||
    !(signature instanceof ArrayBuffer)
  )
    throw Error('Invalid update record')
  return { id, installation, source, revision, signature }
}

export async function refreshContent(id: string, installation: string, revision: number) {
  const entry = await origin()
  if (
    !entry ||
    entry.id !== id ||
    entry.installation !== installation ||
    !entry.source ||
    updateSource(entry.source) !== entry.source
  )
    return
  // No network or package signature verification inside the sector write lock.
  const alreadyUpdated = entry.revision > revision
  const file = alreadyUpdated ? undefined : await download(entry.source, entry.signature)
  if (!file && !alreadyUpdated) return
  const current = await load(id)
  if (current.installation !== installation || current.info.contentRevision !== entry.revision) return
  const candidate = file ? await verify(await file.arrayBuffer()) : current
  if (candidate !== current && !compatibleUpdate(current.info, candidate.info)) return
  return guard(async () => {
    if ((await active()) !== id) return
    const fresh = await origin()
    if (
      fresh?.installation !== installation ||
      fresh.id !== id ||
      fresh.source !== entry.source ||
      (await library((s) => s.get(['installation']))) !== installation
    )
      return
    if (fresh.revision !== entry.revision) return
    if (candidate !== current) {
      await library((s) => {
        s.put(
          {
            ...entry,
            revision: candidate.info.contentRevision,
            signature: candidate.bytes.slice(0, signatureBytes)
          },
          ['updates']
        )
        return s.put(candidate.bytes, id)
      }, true)
    }
    return { ...candidate, installation }
  })
}
