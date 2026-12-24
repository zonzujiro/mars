import { useEffect, useRef, useState } from 'react'
import type { Run } from '../domain/pilot'
import type { Update } from '../domain/field'
import type { Game } from '../packages/files'
import { device, packet, sendPacket, applyReply } from '../infrastructure/eventSync'
import { Code } from '../transfer'
export function useEvent(game: Game, r: Run, update: Update) {
  const [status, tell] = useState(''),
    busy = useRef(false),
    latest = useRef(r)
  latest.current = r
  const s = r.field,
    enabled = !!s && !!game.field?.service
  async function sync() {
    if (!enabled || busy.current) return
    busy.current = true
    tell('Перевірка…')
    try {
      const run = latest.current,
        key = await device(run.field!)
      if (!run.field!.publicKey)
        update((d) => {
          d.publicKey = key.publicKey
        })
      const p = await packet(game, run),
        reply = await sendPacket(p)
      if (reply.revision > p.revision || reply.final) throw Error()
      update(
        (d) => applyReply(d, game, p, reply),
        () => tell(reply.issues.length ? 'Перевірте операції з організатором' : 'Оновлено')
      )
    } catch {
      tell('Немає підтвердження · перевірте мережу та реєстрацію')
    } finally {
      busy.current = false
    }
  }
  useEffect(() => {
    if (!enabled) return
    const start = setTimeout(sync, 2500),
      timer = setInterval(sync, s?.dead ? 30000 : 120000)
    window.addEventListener('online', sync)
    return () => {
      clearTimeout(start)
      clearInterval(timer)
      window.removeEventListener('online', sync)
    }
  }, [enabled, !!s?.dead])
  if (!enabled || !s) return { panel: null, refresh: null }
  const refresh = (
    <>
      <button onClick={sync}>Перевірити зараз</button>
      <p role="status">{status}</p>
    </>
  )
  const panel = (
    <details>
      <summary>
        Сервер гри · {s.refreshed ? new Date(s.refreshed).toLocaleString('uk-UA') : 'немає даних'}
      </summary>
      {refresh}
      <p>
        Розклад · {s.configVersion} · У черзі · {s.outbox.length + s.claims.length + s.rejectQueue.length}
      </p>
      <p style={{ whiteSpace: 'pre-line' }}>{s.delivery}</p>
      {s.publicKey && (
        <details>
          <summary>Реєстрація пристрою</summary>
          <Code value={JSON.stringify({ player: s.id, session: r.session, issuer: s.publicKey })} />
        </details>
      )}
    </details>
  )
  return { panel, refresh }
}
