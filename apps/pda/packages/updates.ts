import { object } from '../../../packages/contracts/input.ts'
import type { Info } from '../../../packages/contracts/package.ts'

// Compare all signed fields, including future fields, except the presentation
// values listed here. The publisher cannot silently change gameplay or add a
// new discovery to a participation already in progress.
function rules(info: Info) {
  const {
    contentRevision,
    title,
    brief,
    mapTitle,
    audioTitle,
    mapText,
    audioText,
    mapBytes,
    field,
    ...fixed
  } = info
  if (!field) return fixed
  const { entries, mapImage, audioImage, ...rest } = field
  return {
    ...fixed,
    field: {
      ...rest,
      // The field activates geographic calibration only when an image exists.
      mapImage: !!mapImage,
      entries: entries?.map(({ title, text, audio, image, ...record }) => record)
    }
  }
}

function canonical(value: unknown): string {
  return JSON.stringify(value, (_, item: unknown) =>
    object(item)
      ? Object.fromEntries(
          Object.keys(item)
            .sort()
            .map((key) => [key, item[key]])
        )
      : item
  )
}

export function compatibleUpdate(current: Info, next: Info) {
  return (
    current.contentRevision !== undefined &&
    next.contentRevision !== undefined &&
    next.contentRevision > current.contentRevision &&
    canonical(rules(current)) === canonical(rules(next))
  )
}
