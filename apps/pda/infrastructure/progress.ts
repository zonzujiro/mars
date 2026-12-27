import { record, parse, numeric, array } from '../../../packages/contracts/input.ts'
import { validField } from '../../../packages/game-domain/field.ts'
import { syncTradeAccess } from '../../../packages/game-domain/roles.ts'
import { empty, type Run } from '../../../packages/game-domain/pilot.ts'

export function simulationKey(code: string, session: string | undefined, sandbox: boolean) {
  return 'mars.simulation.' + code + '.' + (session || 'legacy') + (sandbox ? '.sandbox' : '')
}

function decode(value: string | null): Run {
  if (value === null) return empty
  const raw = record(parse(value))
  const r = raw['version'] === 1 || raw['version'] === undefined ? raw : null
  const invalidSession = (r: Record<string, unknown>, team: number) =>
    r['field'] !== undefined
      ? typeof r['session'] !== 'string' || !r['session'] || !Number.isInteger(team) || team < 1 || team > 7
      : ![0, 1, 2, 3, 4].includes(team)
  if (
    !r ||
    !numeric(r['phase']) ||
    !numeric(r['team']) ||
    typeof r['call'] !== 'string' ||
    invalidSession(r, r['team']) ||
    ![0, 1, 2].includes(r['phase']) ||
    typeof r['finished'] !== 'boolean'
  )
    throw Error('Unsupported progress')
  const field = r['field']
  if (field !== undefined && !validField(field)) throw Error('Unsupported field')
  if (field) syncTradeAccess(field)
  const flag = (value: unknown) => value === true
  return {
    ...(field ? { field } : {}),
    ...(typeof r['session'] === 'string' ? { session: r['session'] } : {}),
    ...(typeof r['bio'] === 'string' ? { bio: r['bio'] } : {}),
    ...(numeric(r['generation']) && Number.isSafeInteger(r['generation'])
      ? { generation: r['generation'] }
      : {}),
    ...(array(r['past'])
      ? { past: r['past'].filter((item) => item === 'brief' || item === 'radio' || item === 'post') }
      : {}),
    call: r['call'],
    team: r['team'],
    phase: r['phase'],
    finished: r['finished'],
    brief: flag(r['brief']),
    reported: flag(r['reported']),
    receivedFirst: flag(r['receivedFirst']),
    receivedSecond: flag(r['receivedSecond'])
  }
}

// One handle per mounted game. A fallback screen must never overwrite an
// unreadable save or progress updated by a different tab since this mount.
export function openProgress(id: string, open = () => localStorage) {
  const key = 'mars.pilot.' + id.toLowerCase()
  let observed: string | null | undefined
  let initial: Run = empty
  try {
    const raw = open().getItem(key)
    initial = decode(raw)
    observed = raw
  } catch {}
  return {
    initial,
    unavailable: observed === undefined,
    persist(run: Run) {
      const storage = open()
      const current = storage.getItem(key)
      if (current !== observed && !(observed === undefined && current === null)) return false
      const next = JSON.stringify({ version: 1, ...run })
      storage.setItem(key, next)
      observed = next
      return true
    },
    clearSimulation(session?: string) {
      let complete = true
      for (const sandbox of [false, true]) {
        try {
          open().removeItem(simulationKey(id, session, sandbox))
        } catch {
          complete = false
        }
      }
      return complete
    }
  }
}
