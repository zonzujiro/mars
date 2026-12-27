import type { Run, Evidence } from './pilot.ts'

export type Material = 'brief' | Evidence

// Original scans and player transfers both open the reader immediately.
export function openedMaterials(run: Run): Material[] {
  const items: Material[] = []
  if (run.brief) items.push('brief')
  if (run.phase >= 1 || run.receivedFirst) items.push('radio')
  if (run.phase >= 2 || run.receivedSecond) items.push('post')
  return [...new Set([...(run.past ?? []), ...items])]
}
