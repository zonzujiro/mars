import { useEvent } from './useEvent'
import { Achievements } from './Achievements'
import { unlock, score, stats } from '../domain/results'
import { counters } from '../domain/fieldState'
import { Journal } from './Journal'
import { checkpoint, tracked } from '../domain/missions'
import { accounts, prefix } from '../domain/operations'
import { receive } from '../domain/exchange'
import { Commerce, PlayerID } from './Commerce'
import { useDetector } from './useDetector'
import { Schedule } from './Schedule'
import { useAlarms } from './useAlarms'
import { timing, configure, defaultThresholds } from '../domain/emissions'
import { Equipment } from './Equipment'
import { equipment } from '../domain/equipment'
import { scan, supplies, inject, announced } from '../domain/items'
import { useState, useEffect, useRef } from 'react'
import { Instrument } from './Instrument'
import { PlayerForm, portrait } from './PlayerForm'
import { Recovery, Training, clock, type Update } from './Survival'
import { initialField, teams, type Profile, elapsed, die, zoneLabels } from '../domain/field'
import { type Run, empty } from '../domain/pilot'
import { saveProgress, type Identity } from '../packages/lifecycle'
import { openProgress } from '../infrastructure/progress'
import type { Game } from '../packages/files'
import { Code } from '../transfer'
import { Scanner } from '../scanner'
import './sector.css'

import { Field } from './Field'
import { useCallback } from 'react'
type Props = {
  game: Game
  identity?: Identity
  library: () => void
  offline: string
  complete: (r: Run) => Promise<void>
}
export function Sector({ game, identity, library, offline, complete }: Props) {
  const [storage] = useState(() => openProgress(game.id))
  const [run, set] = useState<Run>(() =>
    storage.initial.field
      ? {
          ...storage.initial,
          field: Object.assign(
            {},
            supplies(),
            equipment(),
            timing(),
            accounts(),
            counters(),
            storage.initial.field,
            {
              faction: storage.initial.field.faction || storage.initial.team,
              completed:
                storage.initial.field.completed ??
                game.field?.missions
                  ?.filter((m) => storage.initial.field?.steps?.[m.id] === m.steps.length)
                  .map((m) => m.id) ??
                [],
              zone: 'clear' as const
            }
          )
        }
      : storage.initial
  )
  const current = useRef(run)
  const queue = useRef(Promise.resolve())
  const [error, warn] = useState('')
  const [page, go] = useState('home')
  const [failed, fail] = useState(false)
  const onFailure = useCallback(() => fail(true), [])
  const state = run.field
  useAlarms(state)
  const [notice, tell] = useState('')
  const closing = useRef(false)
  function commit(change: (prev: Run) => Run | Promise<Run>, after?: () => void) {
    if (closing.current) return
    queue.current = queue.current
      .then(async () => {
        const next = await change(current.current)
        if (next === current.current) return
        if (!(await saveProgress(game.id, next, () => storage.persist(next), game.installation)))
          throw Error()
        current.current = next
        set(next)
        if (after) warn('')
        after?.()
      })
      .catch(() => warn('Зміни не збережено. Перевірте сховище або перезавантажте КПК.'))
  }
  const update: Update = (change, after) =>
    commit(async (prev) => {
      if (!prev.field) return prev
      const field = { ...prev.field }
      elapsed(field, prev.team, Date.now())
      await change(field)
      field.revision++
      unlock(field, prev.bio)
      return {
        ...prev,
        team: field.faction || prev.team,
        field,
        receivedFirst: field.notes.includes(game.mapCode),
        receivedSecond: field.notes.includes(game.audioCode)
      }
    }, after)
  const { panel: online, refresh } = useEvent(game, run, update)
  const detector = useDetector(state, update)
  useEffect(() => {
    if (!run.team) return
    const timer = setInterval(() => update(() => {}), 1000)
    return () => clearInterval(timer)
  }, [run.team])
  useEffect(() => {
    if (state?.dead) {
      go('home')
      tell('')
    }
  }, [state?.dead])
  function read(value: string) {
    let reason = ''
    update(
      async (s) => {
        const dead = s.dead
        reason = value.trim().startsWith(prefix)
          ? await receive(s, game, value.trim())
          : checkpoint(s, game, value.trim()) || scan(s, value, game)
        if (dead && !s.dead) reason = ''
      },
      () => {
        tell(reason)
        if (!reason) go('home')
      }
    )
  }
  function finish() {
    if (closing.current) return
    closing.current = true
    queue.current
      .then(() => complete(current.current))
      .catch(() => {
        closing.current = false
        warn('Не вдалося завершити гру. Перезавантажте КПК.')
      })
  }
  function save(call: string, bio: string, team: number, profile: Profile) {
    commit(
      (prev) => {
        if (prev.field) {
          const field = { ...prev.field, profile, revision: prev.field.revision + 1 }
          unlock(field, bio)
          return { ...prev, call, bio, field }
        }
        const id = identity?.player?.id
        return {
          ...empty,
          call,
          bio,
          team,
          session: crypto.randomUUID(),
          field: (() => {
            const f = initialField(
              typeof id === 'string' && id ? id : crypto.randomUUID(),
              profile,
              Date.now()
            )
            if (game.field?.schedule)
              configure(f, game.field.schedule, game.field.thresholds ?? defaultThresholds)
            else if (game.field?.thresholds) f.thresholds = game.field.thresholds
            f.faction = team
            unlock(f, bio)
            return f
          })()
        }
      },
      () => go('home')
    )
  }

  if (!state)
    return (
      <div className="sector">
        <Instrument view="registration" status={offline}>
          <h1>{game.title}</h1>
          <small>{game.field?.training ? 'Тренування · ' : ''}Матеріали завантажено</small>
          {error && <p role="alert">{error}</p>}
          <PlayerForm
            call={identity?.call ?? ''}
            bio={identity?.bio ?? ''}
            profile={identity?.fieldProfile}
            editing={false}
            save={save}
          />
          <button onClick={library}>Пакети ігор</button>
        </Instrument>
      </div>
    )
  const training = game.field?.training && !detector.connected && (
    <Training state={state} team={run.team} update={update} />
  )
  const back = <button onClick={() => go(page === 'finish' ? 'journal' : 'home')}>Назад</button>
  const view = state.dead ? 'recovery' : error && page === 'home' ? 'error' : page
  function route(target: string) {
    if (current.current.field?.dead) return
    if (target === 'simulation' && !game.field?.training) return
    if (target.startsWith('pin:')) {
      const [, kind, x, y] = target.split(':')
      update((d) => {
        if (kind === 'remove') d.pins = d.pins.filter((_, i) => i !== Number(x))
        else if (
          ['Сховок', 'Небезпека', 'Ворог', 'Точка'].includes(kind) &&
          [+x, +y].every((n) => n >= 0 && n <= 100)
        )
          d.pins = [...d.pins, { name: kind, x: +x, y: +y, type: 'Особисті' }]
      })
      return
    }
    if (target === 'library') return library()
    if (target === 'death') {
      update((s) => {
        if (!s.dead) {
          s.hp = 0
          die(s, 'Убито в бою')
        }
      })
      return
    }
    tell('')
    go(target)
  }
  if (failed)
    return (
      <Instrument view="fallback">
        <p role="alert">Не вдалося відкрити КПК.</p>
        <button onClick={() => fail(false)}>Повторити запуск КПК</button>
        <button onClick={library}>Пакети ігор</button>
      </Instrument>
    )
  const profile = state.profile
  const content = state.dead ? (
    <>
      {online}
      <Recovery update={update} state={state} team={run.team} read={read} notice={notice} />
      {training}
      <details>
        <summary>Зв’язок з датчиком</summary>
        {detector.panel}
      </details>
    </>
  ) : ['wallet', 'leader', 'organizer', 'merchant'].includes(page) ? (
    <Commerce page={page} state={state} game={game} update={update} />
  ) : page === 'detector' ? (
    detector.panel
  ) : page === 'equipment' ? (
    <Equipment state={state} event={game.id} />
  ) : page === 'scan' ? (
    <>
      <h1>Сканер</h1>
      <Scanner read={read} />
      {state.vodkaUntil > state.time && <p>Горілка · {clock(state.vodkaUntil - state.time)}</p>}
      {announced(state) && (
        <p>
          {state.storm > state.duration
            ? 'Викид через ' + clock(state.storm - state.duration)
            : 'Викид · ' + clock(state.storm)}{' '}
          · {state.immune ? 'Анабіотик діє' : state.safe ? 'Ви захищені' : 'Знайдіть укриття'}
        </p>
      )}
      {state.reserve > 0 && (
        <button disabled={!announced(state) || state.immune} onClick={() => update((s) => inject(s))}>
          Вколоти анабіотик · {state.reserve}
        </button>
      )}
      {notice && <p role="alert">{notice}</p>}
    </>
  ) : page === 'awards' ? (
    <Achievements event={game.id} call={run.call} bio={run.bio ?? ''} s={state} update={update} />
  ) : page === 'profile' ? (
    <>
      <h1>{run.call}</h1>
      <p>
        {teams[run.team]} · {profile.spec}
      </p>
      <p>{profile.origin}</p>
      <p>{run.bio}</p>
      <button onClick={() => go('edit')}>Редагувати профіль</button>
      <PlayerID state={state} update={update} />
    </>
  ) : page === 'edit' ? (
    <PlayerForm call={run.call} bio={run.bio ?? ''} profile={profile} editing save={save} />
  ) : page === 'timeline' ? (
    <>
      <h1>Хронологія</h1>
      {state.history.length ? state.history.map((x, i) => <p key={i}>{x}</p>) : <p>Ще немає записів</p>}
    </>
  ) : page === 'simulation' ? (
    <>
      <h1>Симуляція</h1>
      {notice && <p role="alert">{notice}</p>}
      {training || 'Тренування вимкнено'}
      {game.field?.training && <Schedule connected={detector.connected} state={state} update={update} />}
      <p>
        Пережито викидів · {state.survived} · Загибель під викидом · {state.stormDeaths}
      </p>
      <h2>Події</h2>
      {state.history.map((x, i) => (
        <p key={i}>{x}</p>
      ))}
    </>
  ) : page === 'connection' ? (
    <>
      <h1>Сервер гри</h1>
      {online}
    </>
  ) : page === 'ranking' ? (
    <>
      <h1>Рейтинг</h1>
      <h2>
        {run.call} · {score(stats(state))} балів
      </h2>
      {[
        ['Повні години життя', Math.floor(state.alive / 3600) * 50],
        ['Завдання', state.completed.length * 100],
        ['Пережиті викиди', state.survived * 75],
        ['Досягнення', state.perks.length * 100],
        ['Знахідки', state.notes.length * 20],
        ['Загибелі', -25 * state.deaths],
        ['Додатково за загибель під викидом', -25 * state.stormDeaths]
      ].map(([label, value]) => (
        <div className="rankLine" key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
      {game.field?.service ? (
        <>
          <h2>Таблиця учасників</h2>
          <small>
            {state.refreshed
              ? 'Оновлено · ' + new Date(state.refreshed).toLocaleString('uk-UA')
              : 'Ще немає даних'}
          </small>
          {refresh}
          <p style={{ whiteSpace: 'pre-line' }}>{state.rankCache}</p>
        </>
      ) : (
        <p>Особистий результат · гра без сервера</p>
      )}
    </>
  ) : page === 'journal' ? (
    <>
      <h1>Польовий архів</h1>
      <h2>Матеріали з QR-міток</h2>
      {!state.notes.length && <p>Поки немає знахідок.</p>}
      <Journal s={state} game={game} team={run.team} update={update} />
      {state.notes.includes(game.mapCode) && (
        <details>
          <summary>{game.mapTitle}</summary>
          <p>{game.mapText}</p>
          <img style={{ maxWidth: '100%' }} src={game.map} alt={game.mapTitle} />
        </details>
      )}
      {state.notes.includes(game.audioCode) && (
        <details>
          <summary>{game.audioTitle}</summary>
          <p>{game.audioText}</p>
          <audio
            controls
            style={{ maxWidth: '100%' }}
            src={game.audio}
            onPlay={() =>
              update((s) => {
                s.heard = [...new Set([...s.heard, game.audioCode])]
              })
            }
          />
        </details>
      )}
      <h2>Матеріали на старті</h2>
      <details>
        <summary>Вступ</summary>
        <p>{game.brief}</p>
      </details>
      <button className="danger" onClick={() => go('finish')}>
        Завершити гру
      </button>
    </>
  ) : page === 'finish' ? (
    <>
      <h1>Завершити гру?</h1>
      <p>Пакет і стан гри буде видалено. Персонаж та легенда залишаться.</p>
      <button className="danger" onClick={finish}>
        Підтвердити завершення
      </button>
    </>
  ) : (
    <>
      <h1>Завдання фракції</h1>
      <Journal s={state} game={game} team={run.team} update={update} tasks />
    </>
  )
  return (
    <Field
      onFailure={onFailure}
      pilot={{
        run,
        go,
        code: game.id,
        view,
        objective: announced(state)
          ? state.storm > state.duration
            ? 'Викид через ' + clock(state.storm - state.duration)
            : 'Викид · ' + clock(state.storm)
          : (tracked(state, game)?.title ?? game.title),
        library,
        syncCharacter: () => {},
        identity: undefined,
        photo: game.audioTitle,
        radio: game.mapTitle,
        firstType: 'Карта',
        secondType: 'Аудіо',
        retired: false,
        connected: detector.connected,
        sectorRoute: route,
        training: !!game.field?.training,
        service: !!game.field?.service,
        authority: !!game.field?.authority,
        mapData: (() => {
          const m = tracked(state, game),
            p = m?.points?.[state.steps[m.id]]
          return {
            bounds: game.field?.mapImage ? game.field?.bounds : undefined,
            image: game.field?.mapImage,
            markers: [
              ...(game.field?.markers ?? []),
              ...(m && p ? [{ name: m.steps[state.steps[m.id]], x: p[0], y: p[1], type: 'Завдання' }] : []),
              ...state.pins.map((v, pin) => ({ ...v, pin }))
            ]
          }
        })(),
        zone: zoneLabels[state.zone]
      }}
    >
      {error && <p role="alert">{error}</p>}
      {view === 'error' ? <button onClick={() => warn('')}>Закрити</button> : content}
      {!state.dead && view !== 'error' && back}
    </Field>
  )
}
