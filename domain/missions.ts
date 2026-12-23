import type { Info } from '../contracts/package.ts'
import type { FieldState } from './fieldState.ts'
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
    if (!s.notes.includes(raw)) s.notes = [...s.notes, raw]
    return 'У журналі · ' + n.title
  }
  const m = g.field?.missions?.find((m) => m.id === id)
  if (!m || s.dead) return ''
  const step = s.steps[id]
  if (kind === 'QST' && index === undefined) {
    if (step !== undefined) return 'Уже в журналі'
    s.steps = { ...s.steps, [id]: 0 }
    s.tracked = id
    return 'Нове завдання · ' + m.title
  }
  if (kind === 'QSTEP') {
    if (step === undefined) return 'Спочатку отримайте завдання'
    if (index !== String(step)) return 'Перевірте черговість етапів'
    if (step >= m.steps.length - 1) return 'Здайте завдання торговцю'
    s.steps = { ...s.steps, [id]: step + 1 }
    return 'Виконано · ' + m.steps[step]
  }
  return ''
}
