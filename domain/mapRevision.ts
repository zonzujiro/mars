import { seal, type Signer, type Envelope } from './operations.ts'
import type { FieldState } from './fieldState.ts'
import type { Info } from '../contracts/package.ts'
export type Feature = { x: number; y: number; w: number; h: number; angle: number; name: string }
export function validFeatures(list: unknown): list is Feature[] {
  return (
    Array.isArray(list) &&
    list.length <= 100 &&
    list.every(
      (f) =>
        f &&
        typeof f.name === 'string' &&
        f.name.length <= 24 &&
        [f.x, f.y, f.w, f.h, f.angle].every(Number.isFinite) &&
        f.x >= 0 &&
        f.x <= 100 &&
        f.y >= 0 &&
        f.y <= 100 &&
        f.w >= 0 &&
        f.w <= 100 &&
        f.h >= 0 &&
        f.h <= 100 &&
        f.angle >= 0 &&
        f.angle <= 360 &&
        ((f.w > 0 && f.h > 0) || (f.w === 0 && f.h === 0 && f.name.trim().length > 0))
    )
  )
}
export async function publishMap(s: FieldState, g: Info, key: Signer) {
  const list = s.mapDraft ?? s.mapObjects
  if (!validFeatures(list) || (!g.field?.training && key.publicKey !== g.field?.authority))
    throw Error('Перевірте ключ та об’єкти мапи')
  const stamp = Math.max(Date.now(), s.mapVersion + 1)
  const item = JSON.stringify(list.map((f) => [f.x, f.y, f.w, f.h, f.angle, f.name]))
  const code = await seal(
    {
      kind: 'MAP',
      event: g.id,
      issuer: key.publicKey,
      from: 'organizer',
      op: crypto.randomUUID(),
      item,
      stamp
    },
    key.secret
  )
  if (code.length > 2850)
    throw Error('Мапа завелика для одного QR. Скоротіть підписи або зменште кількість об’єктів.')
  s.mapVersion = stamp
  s.mapObjects = list
  s.mapDraft = null
  return code
}
export function acceptMap(s: FieldState, g: Info, b: Envelope) {
  if ((!g.field?.training && g.field?.authority !== b.issuer) || !Number.isSafeInteger(b.stamp) || b.to)
    return 'Мапу не підтверджено'
  if (b.stamp! <= s.mapVersion) return 'Ця версія мапи вже встановлена або застаріла'
  try {
    const list = JSON.parse(b.item!).map(([x, y, w, h, angle, name]: unknown[]) => ({
      x,
      y,
      w,
      h,
      angle,
      name
    }))
    if (validFeatures(list)) {
      s.mapObjects = list
      s.mapVersion = b.stamp!
      return 'Мапу оновлено · ' + list.length
    }
  } catch {}
  return 'Пошкоджена мапа'
}
