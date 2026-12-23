import { useState, useEffect, useRef } from 'react'
import { Instrument } from './Instrument'
import { PlayerForm, portrait } from './PlayerForm'
import { Recovery, Training, clock, type Update } from './Survival'
import { initialField, teams, type Profile, elapsed, die, rescue, zoneLabels } from '../domain/field'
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
      ? { ...storage.initial, field: { ...storage.initial.field, zone: 'clear' } }
      : storage.initial
  )
  const current = useRef(run)
  const queue = useRef(Promise.resolve())
  const [error, warn] = useState('')
  const [page, go] = useState('home')
  const [failed, fail] = useState(false)
  const onFailure = useCallback(() => fail(true), [])
  const state = run.field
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
      return { ...prev, field }
    }, after)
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
        reason = rescue(s, value, game.id, game.field!.armyKits)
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
          field: initialField(typeof id === 'string' && id ? id : crypto.randomUUID(), profile, Date.now())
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
  const training = game.field?.training && <Training state={state} team={run.team} update={update} />
  const back = <button onClick={() => go('home')}>Назад</button>
  const view = state.dead ? 'recovery' : error && page === 'home' ? 'error' : page
  function route(target: string) {
    if (current.current.field?.dead) return
    if (target === 'library') return library()
    if (target === 'death') {
      if (!game.field?.training) {
        tell('Датчик бази недоступний. Відродження доступне у тренуванні.')
        go('simulation')
        return
      }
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
    </>
  ) : page === 'scan' ? (
    <>
      <h1>Сканер</h1>
      <Scanner read={() => tell('Невідомий код')} />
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
      <h2>Події</h2>
      {state.history.map((x, i) => (
        <p key={i}>{x}</p>
      ))}
    </>
  ) : page === 'journal' ? (
    <>
      <h1>Журнал</h1>
      <p>Відкритих записів ще немає.</p>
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
        objective: state.storm && state.storm <= 900 ? 'Викид · ' + clock(state.storm) : game.title,
        library,
        syncCharacter: () => {},
        identity: undefined,
        photo: '',
        radio: '',
        firstType: '',
        secondType: '',
        retired: false,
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
