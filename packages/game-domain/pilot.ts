import type { Info } from '../contracts/package'

export const empty = {
  call: '',
  team: 0,
  phase: 0,
  finished: false,
  brief: false,
  reported: false,
  receivedFirst: false,
  receivedSecond: false
}
export type Run = typeof empty & {
  field?: import('./field.ts').FieldState
  session?: string
  bio?: string
  generation?: number
  past?: Array<Evidence | 'brief'>
}
export type Evidence = 'radio' | 'post'
type Result<T> = { error: string } | { run: Run; event: T }
type ScanEvent = 'registered' | 'foundFirst' | 'foundSecond' | 'receivedFirst' | 'receivedSecond'

export function documentCode(code: string, item: Evidence) {
  return 'MARS:DOC:1:' + code + ':' + (item === 'radio' ? 'A' : 'B')
}

function registerPass(code: string, id: string, call: string): Result<ScanEvent> {
  const pass = new RegExp('^MARS-' + code + '-PASS-([1-4])$').exec(id)
  if (!pass || !call.trim()) return { error: 'Потрібна перепустка ' + code + '.' }
  return { event: 'registered', run: { ...empty, team: Number(pass[1]), call: call.trim() } }
}
export function interact(run: Run, game: Info | null, value: string, call = ''): Result<ScanEvent> {
  const code = game?.id ?? 'P1'
  const id = value.trim().toUpperCase()
  if (run.finished) return { error: 'Гру завершено' }
  if (!run.team) {
    return registerPass(code, id, call)
  }
  if (id.startsWith('MARS:DOC:')) {
    if (id === documentCode(code, 'radio'))
      return { event: 'receivedFirst', run: { ...run, receivedFirst: true } }
    if (id === documentCode(code, 'post') && run.phase > 0)
      return { event: 'receivedSecond', run: { ...run, receivedSecond: true } }
    return { error: 'Інша гра або ще не виконано умови доступу.' }
  }
  const prefix = 'MARS-' + code + '-'
  if (id === prefix + (game?.mapCode ?? 'R07'))
    return { event: 'foundFirst', run: { ...run, phase: Math.max(1, run.phase) } }
  if (id === prefix + (game?.audioCode ?? 'POST') && run.phase)
    return { event: 'foundSecond', run: { ...run, phase: 2 } }
  if (game && run.phase && game.decoys.some((d) => id === prefix + d)) return { error: game.wrong }
  return { error: 'Мітка недоступна. Перевірте поточне завдання.' }
}

export const canReport = (run: Run) => run.phase === 2 && !run.reported && !run.finished

export function submitReport(run: Run, game: Info, answer: string, choice: number): Result<'reported'> {
  if (!canReport(run)) return { error: 'Донесення недоступне.' }
  if (answer.trim() !== game.answer) return { error: 'Звірте відповідь із записом.' }
  if (choice !== game.correct) return { error: 'Відокремте свідчення від припущень.' }
  return { event: 'reported', run: { ...run, reported: true } }
}

export const finishOrReset = (run: Run) => (run.finished ? empty : { ...run, finished: true })
