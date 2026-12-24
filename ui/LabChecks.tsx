import { useEffect, useRef, useState } from 'react'
import { checks, inspect } from '../domain/diagnostics'

async function pixels(text: string) {
  const { default: QRCode } = await import('qrcode')
  const { default: decode } = await import('jsqr')
  const canvas = document.createElement('canvas')
  await QRCode.toCanvas(canvas, text)
  const { width, height } = canvas
  const data = canvas.getContext('2d')!.getImageData(0, 0, width, height)
  return decode(data.data, width, height)?.data ?? '—'
}
export function LabChecks({ freeze }: { freeze: (on: boolean) => void }) {
  const tests = checks(document.createElement('canvas').getContext('2d') ? pixels : undefined)
  const [results, show] = useState<Record<number, Awaited<ReturnType<typeof inspect>>>>({})
  const [running, mark] = useState(false),
    token = useRef(0)
  useEffect(
    () => () => {
      token.current++
    },
    []
  )
  function stop() {
    token.current++
    mark(false)
    freeze(false)
  }
  async function start(indices: number[]) {
    const id = ++token.current
    mark(true)
    freeze(true)
    show((previous) => Object.fromEntries(Object.entries(previous).filter(([k]) => !indices.includes(+k))))
    try {
      for (const i of indices) {
        const result = await inspect(tests[i])
        if (token.current !== id) return
        show((prev) => ({ ...prev, [i]: result }))
        await new Promise((resolve) => setTimeout(resolve, 0))
        if (token.current !== id) return
      }
    } finally {
      if (token.current === id) stop()
    }
  }
  return (
    <details>
      <summary>
        Перевірки гри · {Object.values(results).filter((r) => r.status === 'Пройдено').length}/25
      </summary>
      {running ? (
        <button onClick={stop}>Зупинити</button>
      ) : (
        <button onClick={() => start(tests.map((_, i) => i))}>Запустити всі 25</button>
      )}
      {tests.map((c, i) => (
        <section key={i}>
          <h2>
            {i + 1}. {c.name}
          </h2>
          <small>Очікується · {c.expected.join(' · ')}</small>
          {results[i] && (
            <p>
              {results[i].status} · {results[i].actual}
            </p>
          )}
          <button disabled={running} onClick={() => start([i])}>
            {results[i] ? 'Повторити' : 'Перевірити'} · {i + 1}
          </button>
        </section>
      ))}
    </details>
  )
}
