import type { Entry } from '../contracts/content.ts'
import { log } from './fieldState.ts'
import type { Info } from '../contracts/package.ts'
import type { FieldState } from './fieldState.ts'
export function records(g: Info): (Entry & { code: string })[] {
  return [
    { id: '@map', code: g.mapCode, title: g.mapTitle, text: g.mapText, type: 'document' },
    { id: '@radio', code: g.audioCode, title: g.audioTitle, text: g.audioText, type: 'audio' },
    ...(g.field?.entries ?? []).map((n) => ({ ...n, code: 'MARS:' + g.id + ':NOTE:' + n.id }))
  ]
}
// The package record identifies a discovery even when multiple recordings
// fall back to the same media file. Copies never grant original credit.
export function markHeard(s: FieldState, g: Info, id: string) {
  const record = records(g).find((n) => n.id === id)
  if (record?.type !== 'audio' || !s.notes.includes(record.code) || s.heard.includes(id)) return
  s.heard = [...s.heard, id]
}
export function stories(g: Info, team: number) {
  return (g.field?.missions ?? []).filter((m) =>
    m.teams ? m.teams.includes(team) : !m.team || m.team === team
  )
}
export function tracked(s: FieldState, g: Info) {
  for (const id of [s.tracked, ...Object.keys(s.steps)]) {
    const m = g.field?.missions?.find((m) => m.id === id)
    if (m && s.steps[id] < m.steps.length) return m
  }
}
export function checkpoint(s: FieldState, g: Info, raw: string) {
  const [tag, event, kind, id, index, ...extra] = raw.split(':')
  if (tag !== 'MARS' || event !== g.id || !id || extra.length) return ''
  if (kind === 'NOTE' && index === undefined) {
    const n = g.field?.entries?.find((n) => n.id === id)
    if (!n) return ''
    if (!s.notes.includes(raw)) {
      s.notes = [...s.notes, raw]
      s.copies = s.copies.filter((id) => id !== n.id)
      s.acquired = { ...s.acquired, [n.id]: s.time }
      log(s, 'Знахідка · ' + n.title)
    }
    return 'У журналі · ' + n.title
  }
  const m = g.field?.missions?.find((m) => m.id === id)
  if (!m || s.dead) return ''
  const step = s.steps[id]
  if (kind === 'QST' && index === undefined) {
    if (step !== undefined) return 'Завдання вже отримано'
    s.steps = { ...s.steps, [id]: 0 }
    s.accepted = { ...s.accepted, [id]: s.time }
    s.tracked = id
    log(s, `Нове завдання · ${m.title}`)
    return 'Нове завдання · ' + m.title
  }
  if (kind === 'QSTEP') {
    if (step === undefined) return 'Спочатку отримайте завдання'
    if (index !== undefined && /^(0|[1-9]\d*)$/.test(index) && Number(index) < step)
      return 'Етап уже виконано'
    if (index !== String(step)) return 'Перевірте черговість етапів'
    if (step >= m.steps.length - 1) return 'Здайте завдання торговцю'
    s.tracked = id
    s.steps = { ...s.steps, [id]: step + 1 }
    log(s, m.title + ' · ' + m.steps[step])
    return 'Виконано · ' + m.steps[step]
  }
  return ''
}
