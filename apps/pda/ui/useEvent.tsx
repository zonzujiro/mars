import { useEffectEvent, useEffect, useRef, useState } from 'react'
import type { Run } from '../../../packages/game-domain/pilot'
import type { Update } from '../../../packages/game-domain/field'
import type { Game } from '../packages/files'
import { device, packet, sendPacket, applyReply, syncReply } from '../infrastructure/eventSync'
import { Code } from '../transfer'
export function useEvent(game: Game, r: Run, update: Update) {
  const [status, tell] = useState(''),
    busy = useRef(false),
    latest = useRef(r)
  latest.current = r
  const s = r.field,
    enabled = !!s && !!game.field?.service && !game.field.training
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
        reply = syncReply(await sendPacket(p), p.sent.length + p.claims.length + p.reject.length)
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
  const synchronize = useEffectEvent(() => {
    void sync()
  })
  const dead = !!s?.dead
  useEffect(() => {
    if (!enabled) return
    const start = setTimeout(synchronize, 2500),
      timer = setInterval(synchronize, dead ? 30000 : 120000)
    const retry = setInterval(() => {
      const f = latest.current.field
      if (
        f &&
        (f.outbox.length || f.claims.length || f.rejectQueue.length || f.roster.some((m) => m.changed))
      )
        synchronize()
    }, 60000)
    window.addEventListener('online', synchronize)
    return () => {
      clearInterval(retry)
      clearTimeout(start)
      clearInterval(timer)
      window.removeEventListener('online', synchronize)
    }
  }, [enabled, dead])
  const newest = s?.dispatchId
  useEffect(() => {
    if (!enabled || !newest) return
    const send = () => {
      if (busy.current) timer = setTimeout(send, 250)
      else synchronize()
    }
    let timer = setTimeout(send, 0)
    return () => clearTimeout(timer)
  }, [enabled, newest])
  if (!enabled || !s) return { panel: null, refresh: null }
  const refresh = (
    <>
      <button onClick={() => void sync()}>Перевірити зараз</button>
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
  return { panel, refresh, syncStatus: status }
}
