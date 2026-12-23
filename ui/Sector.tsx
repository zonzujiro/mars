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
          field: Object.assign({}, supplies(), equipment(), timing(), storage.initial.field, {
            zone: 'clear' as const
          })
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
  function commit(change: (prev: Run) => Run, after?: () => void) {
    if (closing.current) return
    queue.current = queue.current
      .then(async () => {
        const next = change(current.current)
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
    commit((prev) => {
      if (!prev.field) return prev
      const field = { ...prev.field }
      elapsed(field, prev.team, Date.now())
      change(field)
      return {
        ...prev,
        field,
        receivedFirst: field.notes.includes(game.mapCode),
        receivedSecond: field.notes.includes(game.audioCode)
      }
    }, after)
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
      (s) => {
        const dead = s.dead
        reason = scan(s, value, game)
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
        if (prev.field) return { ...prev, call, bio, field: { ...prev.field, profile } }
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
  const back = <button onClick={() => go('home')}>Назад</button>
  const view = state.dead ? 'recovery' : error && page === 'home' ? 'error' : page
  function route(target: string) {
    if (current.current.field?.dead) return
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
      <Recovery state={state} team={run.team} read={read} notice={notice} />
      {training}
      <details>
        <summary>Зв’язок з датчиком</summary>
        {detector.panel}
      </details>
    </>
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
  ) : page === 'profile' ? (
    <>
      <h1>{run.call}</h1>
      <p>
        {teams[run.team]} · {profile.spec}
      </p>
      <p>{profile.origin}</p>
      <p>{run.bio}</p>
      <button onClick={() => go('edit')}>Редагувати профіль</button>
      <Code value={'MARS:ID:1:' + state.id} />
    </>
  ) : page === 'edit' ? (
    <PlayerForm call={run.call} bio={run.bio ?? ''} profile={profile} editing save={save} />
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
  ) : page === 'journal' ? (
    <>
      <h1>Журнал</h1>
      {!state.notes.length && <p>Відкритих записів ще немає.</p>}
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
          <audio controls style={{ maxWidth: '100%' }} src={game.audio} />
        </details>
      )}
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
      <p>Немає активного завдання.</p>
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
          : game.title,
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
        zone: zoneLabels[state.zone]
      }}
    >
      {error && <p role="alert">{error}</p>}
      {view === 'error' ? <button onClick={() => warn('')}>Закрити</button> : content}
      {!state.dead && view !== 'error' && back}
    </Field>
  )
}
