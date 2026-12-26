import { asyncAction } from './asyncAction'
import { useEffectEvent } from 'react'
import { practiceId, seedPractice } from '../packages/practice'
import type { FieldState } from '../../../packages/game-domain/field'
import { timedLine } from './eventTime'
import { zoneKey } from '../../../packages/game-domain/balance.ts'
import { reconcileRevival, log } from '../../../packages/game-domain/fieldState'
import { useEvent } from './useEvent'
import { Achievements } from './Achievements'
import { unlock, score, stats, points } from '../../../packages/game-domain/results'
import { counters } from '../../../packages/game-domain/fieldState'
import { Journal } from './Journal'
import {
  checkpoint,
  tracked,
  stories,
  records,
  markRead,
  orderRecordId
} from '../../../packages/game-domain/missions'
import { validTrade } from '../../../packages/game-domain/trade'
import { party, accounts, prefix, verify } from '../../../packages/game-domain/operations'
import { receiveScan, authorized, readBill } from '../../../packages/game-domain/exchange'
import { Commerce, PlayerID } from './Commerce'
import { useDetector } from './useDetector'
import { Schedule } from './Schedule'
import { useAlarms } from './useAlarms'
import { timing, configure, defaultThresholds } from '../../../packages/game-domain/emissions'
import { Equipment } from './Equipment'
import { equipment } from '../../../packages/game-domain/equipment'
import { playerId, scan, supplies, inject, announced } from '../../../packages/game-domain/items'
import { useState, useEffect, useRef } from 'react'
import { categories } from '../../../packages/game-domain/command'
import { ShareMap } from './Command'
import { Instrument } from './Instrument'
import { PlayerForm, portrait, RegistrationSensor } from './PlayerForm'
import { emblems, icon } from './identity'
import { Recovery, Training, clock, type Update } from './Survival'
import {
  initialField,
  eligible,
  zones,
  teams,
  type Profile,
  elapsed,
  needsWakeSignal,
  die,
  zoneLabels,
  type Zone
} from '../../../packages/game-domain/field'
import { type Run, empty } from '../../../packages/game-domain/pilot'
import { saveProgress, type Identity } from '../packages/lifecycle'
import { openProgress } from '../infrastructure/progress'
import type { Game } from '../packages/files'
import { device } from '../infrastructure/eventSync'
import { Scanner } from '../scanner'
import './sector.css'

import { Field } from './Field'
import { useCallback } from 'react'
import type { ReactNode } from 'react'
export type Screen = {
  phone: ReactNode
  game: Game
  state: FieldState
  update: Update
  route: (target: string) => void
  read: (code: string) => void
  call: string
}
export type Preview = {
  storage: ReturnType<typeof openProgress>
  initial: Run
  connected: boolean
  controls: () => void
  frame: (screen: Screen) => ReactNode
}

type Props = {
  game: Game
  identity?: Identity | undefined
  library: () => void
  offline: string
  complete: (r: Run) => Promise<void>
}
import { freshLab } from '../../../packages/game-domain/lab'
import { Lab } from './Lab'

export function Sector(props: Props) {
  const [snapshot, setSnapshot] = useState<Run>()
  const [recovering, recover] = useState(false)
  // Only the retained live run can be restored. Never serialize the lab player.
  function leave() {
    const stored = openProgress(props.game.id)
    if (stored.unavailable || !stored.initial.field) return recover(true)
    recover(false)
    setSnapshot(undefined)
  }
  async function restore() {
    const stored = openProgress(props.game.id)
    if (!snapshot || stored.unavailable || stored.initial.field || stored.initial.call) return leave()
    try {
      if (
        await saveProgress(props.game.id, snapshot, () => stored.persist(snapshot), props.game.installation)
      )
        leave()
    } catch {
      recover(true)
    }
  }
  if (recovering)
    return (
      <Instrument view="recovery">
        <h1>Збереження недоступне</h1>
        <p>
          Тестові зміни відкинуто. Перевірте сховище. Якщо збереження відсутнє, можна повернути стан до
          симуляції.
        </p>
        <button onClick={leave}>Перевірити знову</button>
        <button onClick={asyncAction(restore)}>Відновити відсутнє збереження</button>
        <button onClick={props.library}>Пакети ігор</button>
      </Instrument>
    )
  // Unmount the live detector, transport and every live write path together.
  if (snapshot?.field)
    return <Lab key={props.game.id} game={props.game} source={freshLab(snapshot.field)} exit={leave} />
  return <LiveSector {...props} enterLab={setSnapshot} />
}

export function LiveSector({
  preview,
  game,
  identity,
  library,
  offline,
  complete,
  enterLab
}: Props & { enterLab: (run: Run) => void; preview?: Preview }) {
  const rehearsal = !!game.field?.training && !game.field.service
  const [storage] = useState(() => preview?.storage ?? openProgress(game.id))
  const [run, set] = useState<Run>(() => {
    if (preview) return { ...preview.initial, field: Object.assign({}, accounts(), preview.initial.field!) }
    const saved = storage.initial.field
      ? {
          ...storage.initial,
          field: {
            ...supplies(),
            ...equipment(),
            ...timing(),
            ...accounts(),
            ...counters(),
            ...storage.initial.field,
            speed: rehearsal && !storage.initial.field.schedule ? (storage.initial.field.speed ?? 10) : 1,
            heard: records(game)
              .filter(
                (n) =>
                  n.type === 'audio' &&
                  storage.initial.field?.notes?.includes(n.code) &&
                  storage.initial.field.heard?.includes(n.id)
              )
              .map((n) => n.id),
            faction: storage.initial.field.faction || storage.initial.team,
            completed:
              storage.initial.field.completed ??
              game.field?.missions
                ?.filter((m) => storage.initial.field?.steps?.[m.id] === m.steps.length)
                .map((m) => m.id) ??
              [],
            zone: 'clear' as const
          }
        }
      : storage.initial
    if (saved.field) seedPractice(game, saved.field)
    return saved
  })
  const current = useRef(run)
  const queue = useRef(Promise.resolve())
  const [error, warn] = useState('')
  const [draft, write] = useState<{ text: string; pos?: number[] }>({ text: '' })
  const [picking, pick] = useState(false)
  const [focus, center] = useState<number[]>()
  const [naming, namePin] = useState(-1)
  const [page, go] = useState('home')
  const [failed, fail] = useState(false)
  const onFailure = useCallback(() => fail(true), [])
  const state = run.field
  const [invite, offer] = useState<{ value: string; prompt: string; button: string }>()
  const [selectedRecord, selectRecord] = useState('')
  const scanVersion = useRef(0)
  const [bill, setBill] = useState<{ code: string; item: string; amount: number }>()
  const [recipient, setRecipient] = useState({ id: '', call: '' })
  const address = (id: string, call = '') => setRecipient({ id, call })
  const [notice, tell] = useState('')
  const closing = useRef(false)
  const inLab = useRef(false)
  function commit(change: (prev: Run) => Run | Promise<Run>, after?: () => void) {
    if (closing.current) return
    queue.current = queue.current
      .then(async () => {
        if (inLab.current) return
        const next = await change(current.current)
        if (next === current.current) return
        if (
          preview
            ? !storage.persist(next)
            : !(await saveProgress(game.id, next, () => storage.persist(next), game.installation))
        )
          throw Error()
        restoredZone.current = undefined
        current.current = next
        set(next)
        if (after) warn('')
        after?.()
      })
      .catch(() => warn('Зміни не збережено. Перевірте сховище або перезавантажте КПК.'))
  }
  type Reading = NonNullable<Parameters<Update>[2]>
  const connected = useRef(false)
  const restoredZone = useRef(!preview && !rehearsal ? storage.initial.field?.zone : undefined)
  const pendingSignal = useRef<((zone: Reading) => void) | null>(null)
  const latestSignal = useRef<{ zone: Reading; at: number } | null>(null)
  const update: Update = (change, after, reading) => {
    if (reading) {
      latestSignal.current = { zone: reading, at: Date.now() }
      pendingSignal.current?.(reading)
    }
    return commit(async (prev) => {
      if (!prev.field) return prev
      const field = preview ? structuredClone(prev.field) : { ...prev.field }
      if (!preview) {
        const now = Date.now()
        const restored = restoredZone.current
        if (restored) field.zone = restored
        if (!reading && needsWakeSignal(field, now, connected.current)) {
          const sample = latestSignal.current
          reading =
            sample && sample.at > field.at && now - sample.at <= 6000
              ? sample.zone
              : await new Promise<Reading>((resolve) => {
                  const finish = (zone: Reading) => {
                    clearTimeout(timer)
                    pendingSignal.current = null
                    resolve(zone)
                  }
                  const timer = setTimeout(() => finish('clear'), 6000)
                  pendingSignal.current = finish
                })
        }
        elapsed(field, prev.team, now, rehearsal && !connected.current, reading)
        if (restored) field.zone = reading ?? 'clear'
      }
      reconcileRevival(field)
      const team = field.faction
      await change(field)
      if (field.faction !== team) log(field, teams[team] + ' → ' + teams[field.faction])
      field.revision++
      unlock(field, prev.bio)
      reconcileRevival(field)
      seedPractice(game, field)
      return {
        ...prev,
        team: field.faction || prev.team,
        field,
        receivedFirst: field.notes.includes(game.mapCode),
        receivedSecond: field.notes.includes(game.audioCode)
      }
    }, after)
  }
  const { panel: online, refresh, syncStatus } = useEvent(game, run, update)
  // Pair against the installed package. No draft progress is saved before admission.
  const [registration] = useState(() => {
    if (state) return
    const id = identity?.player?.['id']
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    const shortId = () =>
      Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => alphabet[b & 31]).join('')
    const f = initialField(
      typeof id === 'string' && id ? id : shortId(),
      identity?.fieldProfile ?? { avatar: 'free', photo: '', names: [], origin: '', spec: '' },
      Date.now()
    )
    if (game.field?.schedule) configure(f, game.field.schedule, game.field.thresholds ?? defaultThresholds)
    else if (game.field?.thresholds) f.thresholds = game.field.thresholds
    return f
  })
  const detector = useDetector(state, update, !preview && game.id !== practiceId, registration)
  useAlarms(state, detector.connected)
  connected.current = detector.connected
  const tick = useEffectEvent(() => update(() => {}))
  const inPreview = !!preview
  useEffect(() => {
    if (inPreview || !run.team) return
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [run.team, detector.connected, inPreview])
  useEffect(() => {
    if (state?.dead) {
      scanVersion.current++
      address('')
      setBill(undefined)
      go('home')
      offer(undefined)
      tell('')
    }
  }, [state?.dead])
  function resetScan() {
    scanVersion.current++
    tell('')
  }
  function read(value: string, confirmed = false) {
    const version = ++scanVersion.current
    tell('')
    offer(undefined)
    address('')
    setBill(undefined)
    selectRecord('')
    let invoice: Awaited<ReturnType<typeof readBill>> = null
    let destination = ''
    let record = ''
    let pending: typeof invite
    const id = playerId(value)
    if (id && current.current.field && !current.current.field.dead && id.id !== current.current.field.id) {
      address(id.id, id.call)
      tell('')
      go('wallet')
      return
    }
    let reason = ''
    update(
      async (s) => {
        const dead = s.dead
        if (!dead && !confirmed && value.trim().startsWith(prefix)) {
          const b = await verify(value.trim(), game.id)
          if (b?.kind === 'BILL') {
            invoice = await readBill(s, game.id, value.trim())
            reason = 'Рахунок недійсний або вже сплачений'
            return
          }
          if (
            b &&
            validTrade(b) &&
            (!b.to || b.to === s.id) &&
            b.from !== s.id &&
            !s.used.includes(b.op) &&
            (await authorized(game, b, 'trader'))
          ) {
            const item = b.kind === 'RPR' ? 'Ремонт · ' + b.item + ' · оцінка ' + b.dur + '%' : b.item
            pending = {
              value,
              prompt:
                item +
                ' · ' +
                (b.shop ?? 'Торговець') +
                ' · ' +
                b.from +
                (b.kind === 'RPR'
                  ? ' · Зараз ' +
                    (s.suit?.kind ?? 'без костюма') +
                    ' ' +
                    Math.floor(s.suit?.dur ?? 0) +
                    '% · Ціна за попередньою оцінкою'
                  : '') +
                (b.amount ? ' · З рахунку буде списано ' + b.amount + ' ₴' : ' · Сплачено готівкою'),
              button: 'Підтвердити оплату'
            }
            return
          }
          if (
            b?.kind === 'JOIN' &&
            b.team &&
            b.team !== s.faction &&
            !s.leader &&
            b.to === s.id &&
            (!b.key || b.key === s.publicKey) &&
            !s.used.includes(b.op) &&
            (await authorized(game, b, 'lead'))
          ) {
            pending = {
              value,
              prompt: 'Вступити до фракції «' + teams[b.team] + '»? · ' + party(b.from, b.call),
              button: 'Підтвердити вступ'
            }
            return
          }
        }
        const raw = value.trim()
        const [, event, kind, item = '', index, ...extra] = raw.split(':')
        const step = s.steps[item]
        const prevOrders = s.orders.length
        const priorCopies = s.copies
        const previousRole = s.rolesAt
        reason = value.trim().startsWith(prefix)
          ? await receiveScan(s, game, value.trim())
          : (!dead && checkpoint(s, game, value.trim())) || scan(s, value, game)
        if (!dead && s.orders.length > prevOrders && s.orders[0]) {
          record = orderRecordId(s.orders[0].id)
          destination = 'quest'
        }
        if (!dead && s.copies.length > priorCopies.length) {
          record = s.copies.at(-1) ?? ''
          destination = 'journal'
        }
        if (!dead && s.deputy === raw && raw) destination = 'leader'
        if (!dead && s.rolesAt > previousRole) {
          if (s.leader === raw) destination = 'leader'
          else if (s.trader === raw) destination = 'merchant'
        }
        if (!dead && (raw === game.mapCode || raw === game.audioCode) && s.notes.includes(raw)) {
          record = raw === game.mapCode ? '@map' : '@radio'
          destination = 'journal'
        }
        if (!dead && event === game.id && !extra.length && raw.startsWith('MARS:')) {
          if (kind === 'NOTE' && !index && s.notes.includes(raw)) {
            record = item
            destination = 'journal'
          }
          if (
            (kind === 'QST' && step === undefined && index === undefined && s.steps[item] !== undefined) ||
            (kind === 'QSTEP' && step !== undefined && s.steps[item] === step + 1)
          ) {
            if (
              stories(game, s.faction).some(
                (m) => m.id === item && (s.steps[item] ?? Infinity) < m.steps.length
              )
            ) {
              s.tracked = item
              destination = 'quest'
            }
          }
        }
        if (dead && !s.dead) reason = ''
      },
      () => {
        if (version !== scanVersion.current) return
        if (invoice && !current.current.field?.dead) {
          setBill({
            code: value.trim(),
            item: [invoice.shop, invoice.item].filter(Boolean).join(' · '),
            amount: invoice.amount!
          })
          address(invoice.from, invoice.call)
          go('wallet')
          return
        }
        if (destination && !current.current.field?.dead) {
          selectRecord(record)
          tell(destination === 'journal' ? '' : reason)
          go(destination)
          return
        }
        if (pending) {
          if (preview) go('scan')
          offer(pending)
          tell('')
          return
        }
        tell(reason)
        if (preview && !current.current.field?.dead && reason) go('scan')
        else if (!reason) go('home')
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
        if (!registration) throw Error('Registration unavailable')
        return {
          ...empty,
          call,
          bio,
          team,
          session: crypto.randomUUID(),
          field: (() => {
            const f = { ...registration, profile, at: Date.now() }
            if (rehearsal && !f.schedule && !detector.connected) f.speed = 10
            else elapsed(f, team, f.at)
            f.faction = team
            seedPractice(game, f)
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
          {game.id !== practiceId && (
            <RegistrationSensor
              action={
                <>
                  <small role="status">{detector.message}</small>
                  {detector.action}
                </>
              }
            />
          )}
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
  const training = !preview && game.field?.training && !detector.connected && (
    <Training game={game} state={state} team={run.team} update={update} />
  )
  const back = <button onClick={() => route(page === 'finish' ? 'journal' : 'home')}>Назад</button>
  const view = state.dead ? 'recovery' : error && page === 'home' ? 'error' : page
  function route(target: string) {
    scanVersion.current++
    selectRecord('')
    if (current.current.field?.dead) return
    if (target === 'simulation' && !game.field?.training) return
    offer(undefined)
    address('')
    setBill(undefined)
    if (target.startsWith('pickOrder:')) {
      if (target !== 'pickOrder:cancel') write({ ...draft, pos: target.split(':').slice(1).map(Number) })
      pick(false)
      go('leader')
      return
    }
    if (target.startsWith('dragPin:')) {
      const [, i, x, y] = target.split(':')
      if (!i || !x || !y) return
      if ([+x, +y].every((n) => n >= 0 && n <= 100))
        update((d) => {
          d.pins = d.pins.map((p, j) => (j === +i && !p.order ? { ...p, x: +x, y: +y } : p))
        })
      return
    }
    if (target.startsWith('namePin:')) {
      namePin(Number(target.split(':')[1]))
      go('namePin')
      return
    }
    pick(false)
    if (target.startsWith('pin:')) {
      const [, kind, x, y, edit] = target.split(':')
      if (!kind || !x || (kind !== 'remove' && !y)) return
      update((d) => {
        if (kind === 'remove') d.pins = d.pins.filter((_, i) => i !== Number(x))
        else if (y && categories.includes(kind) && [+x, +y].every((n) => n >= 0 && n <= 100)) {
          const pin = {
            ...(edit === undefined ? {} : d.pins[+edit]),
            name: kind,
            x: +x,
            y: +y,
            type: 'Особисті'
          }
          d.pins =
            edit === undefined ? [...d.pins, pin] : d.pins.map((p, i) => (i === Number(edit) ? pin : p))
        }
      })
      return
    }
    if (target === 'inject') {
      update((s) => {
        inject(s)
      })
      return
    }
    if (target === 'library') return library()
    if (target === 'myQR' && !current.current.field?.publicKey) {
      update(async (d) => {
        d.publicKey = (await device(d)).publicKey
      })
    }
    if (preview && target === 'detector') return preview.controls()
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
      {refresh}
      {game.id === practiceId && <button onClick={library}>Вийти з тренування</button>}
      <Recovery
        call={run.call}
        update={update}
        state={state}
        team={run.team}
        read={read}
        notice={notice}
        resetScan={resetScan}
      />
      {training}
      <details>
        <summary>Зв’язок з датчиком</summary>
        {detector.panel}
      </details>
    </>
  ) : ['wallet', 'leader', 'organizer', 'merchant'].includes(page) ? (
    <Commerce
      syncStatus={syncStatus}
      search={detector.connected ? detector.search : undefined}
      pay={(id, call) => {
        address(id, call)
        go('wallet')
      }}
      draft={draft}
      write={write}
      share={() => go('shareMap')}
      locate={(pos) => {
        center([...pos])
        go('home')
      }}
      place={() => {
        pick(true)
        center(draft.pos ? [...draft.pos] : [50, 50])
        go('home')
      }}
      enterLab={(authorized) =>
        update(
          () => {},
          () => {
            // This callback runs only after the serial commit has succeeded.
            const saved = openProgress(game.id)
            if (
              saved.unavailable ||
              !saved.initial.field ||
              saved.initial.session !== current.current.session ||
              saved.initial.field.revision !== current.current.field?.revision
            ) {
              warn('Не вдалося перевірити збереження. Симуляцію не розпочато.')
              return
            }
            if (authorized() && !saved.initial.field.dead && !closing.current) {
              inLab.current = true
              closing.current = true
              enterLab(saved.initial)
            }
          }
        )
      }
      activation={page === 'leader' || page === 'merchant' ? notice : ''}
      bill={bill}
      recipient={recipient.id}
      recipientCall={recipient.call}
      call={run.call}
      key={preview ? page + (bill?.code ?? recipient.id) : page}
      page={page}
      state={state}
      game={game}
      update={update}
    />
  ) : page === 'shareMap' ? (
    <ShareMap state={state} game={game} update={update} call={run.call} />
  ) : page === 'namePin' && state.pins[naming] ? (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const label = String(new FormData(e.currentTarget).get('label') || '')
          .trim()
          .slice(0, 24)
        update(
          (d) => {
            d.pins = d.pins.map((p, i) => (i === naming ? { ...p, label } : p))
          },
          () => go('home')
        )
      }}
    >
      <label>
        Назва мітки
        <input name="label" maxLength={24} defaultValue={state.pins[naming].label} />
      </label>
      <button>Зберегти</button>
    </form>
  ) : page === 'detector' ? (
    detector.panel
  ) : page === 'equipment' ? (
    <Equipment call={run.call} state={state} event={game.id} />
  ) : page === 'scan' ? (
    <>
      <h1>Сканер</h1>
      {invite ? (
        <>
          <p>{invite.prompt}</p>
          <button onClick={() => read(invite.value, true)}>{invite.button}</button>
          <button onClick={() => offer(undefined)}>Скасувати</button>
        </>
      ) : (
        <Scanner read={read} result={notice} onAgain={resetScan} />
      )}
      {state.vodkaUntil > state.time && <p>Горілка · {clock(state.vodkaUntil - state.time)}</p>}
      {announced(state) && (
        <p>
          {state.storm > state.duration
            ? 'Викид через ' + clock(state.storm - state.duration)
            : 'Викид · ' + clock(state.storm)}{' '}
          ·{' '}
          {state.immune
            ? 'Анабіотик діє'
            : state.zone === 'shelter' || state.zone.startsWith('base')
              ? 'Ви захищені'
              : 'Знайдіть укриття'}
        </p>
      )}
      {state.reserve > 0 && (
        <button
          disabled={!announced(state) || state.immune}
          onClick={() =>
            update((s) => {
              inject(s)
            })
          }
        >
          Вколоти анабіотик · {state.reserve}
        </button>
      )}
    </>
  ) : page === 'awards' ? (
    <Achievements event={game.id} call={run.call} bio={run.bio ?? ''} s={state} update={update} />
  ) : page === 'myQR' ? (
    <>
      <h1>Мій QR</h1>
      <p>
        {run.call} · {teams[run.team]} · ID {state.id}
      </p>
      <PlayerID call={run.call} state={state} update={update} codeOnly />
    </>
  ) : page === 'profile' ? (
    <>
      <div className="dossierCard">
        <img src={portrait(profile)} alt="" />
        <div>
          <h1>{run.call}</h1>
          {!!profile.names.length && <small>«{profile.names.at(-1)}»</small>}
          <strong>
            {icon(emblems[run.team])} {teams[run.team]}
          </strong>
          <small>
            {[state.leader && 'Лідер', state.deputy && 'Заступник', state.trader && 'Торговець']
              .filter(Boolean)
              .join(' · ') || 'Гравець'}
          </small>
          <small>ID · {state.id}</small>
        </div>
      </div>
      <div className="dossierStats">
        <button onClick={() => route('quest')}>Завдання · {state.completed.length}</button>
        <button onClick={() => route('awards')}>Досягнення · {state.perks.length}</button>
        <button onClick={() => route('journal')}>Записи · {state.notes.length}</button>
        <button onClick={() => route('ranking')}>Рейтинг · {score(stats(state))}</button>
        <small>
          Час у Зоні · {Math.floor(state.alive / 3600)} год {Math.floor(state.alive / 60) % 60} хв
        </small>
        <small>Загибелі · {state.deaths}</small>
      </div>
      <button onClick={() => route('scan')}>Сканувати QR</button>
      {(state.leader || state.deputy) && <button onClick={() => route('leader')}>Керування фракцією</button>}
      {state.trader && <button onClick={() => route('merchant')}>Торгівля</button>}
      {profile.spec && <p>{profile.spec}</p>}
      {profile.origin && <p>{profile.origin}</p>}
      <p>
        Відродження ·{' '}
        {zones
          .filter((z) => eligible(run.team, z))
          .map((z) => zoneLabels[z])
          .join(' / ')}
      </p>
      {!!profile.names.length && (
        <details>
          <summary>Попередні позивні</summary>
          <p>{profile.names.join(' · ')}</p>
        </details>
      )}
      <details>
        <summary>Ефекти</summary>
        <p>
          Здоров’я {Math.round(state.hp)}% · Радіація {Math.round(state.rad)}%
        </p>
        {state.vodkaUntil > state.time && <p>Виведення радіації · {clock(state.vodkaUntil - state.time)}</p>}
        {state.sciUntil > state.time && <p>Захист від радіації · {clock(state.sciUntil - state.time)}</p>}
        {state.history.slice(0, 5).map((text, index) => (
          <p key={index}>{timedLine(text)}</p>
        ))}
      </details>
      <p>{run.bio}</p>
      <button onClick={() => go('edit')}>Редагувати профіль</button>
      <PlayerID call={run.call} state={state} update={update} />
    </>
  ) : page === 'edit' ? (
    <PlayerForm call={run.call} bio={run.bio ?? ''} profile={profile} editing save={save} />
  ) : page === 'timeline' ? (
    <Chronology state={state} />
  ) : page === 'simulation' ? (
    <>
      <h1>Симуляція</h1>
      {notice && <p role="alert">{notice}</p>}
      {training || 'Тренування вимкнено'}
      {game.field?.training && <Schedule training={!detector.connected} state={state} update={update} />}
      <p>
        Пережито викидів · {state.survived} · Загибель під викидом · {state.stormDeaths}
      </p>
      <h2>Події</h2>
      {state.history.map((x, i) => (
        <p key={i}>{timedLine(x)}</p>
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
        ['Повні години життя', Math.floor(state.alive / 3600) * points.hour],
        ['Завдання', state.completed.length * points.quest],
        ['Пережиті викиди', state.survived * points.survived],
        ['Досягнення', state.perks.length * points.award],
        ['Знахідки', state.notes.length * points.note],
        ['Звичайні загибелі', -points.death * (state.deaths - state.stormDeaths)],
        ['Загибелі під викидом', -points.stormDeath * state.stormDeaths]
      ].map(([label, value]) => (
        <div className="rankLine" key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
        </div>
      ))}
      {game.field?.service && !game.field.training ? (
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
      <small>
        За кожну повну годину життя +{points.hour}, завдання +{points.quest}, пережитий викид +
        {points.survived}, досягнення +{points.award}, знахідку +{points.note}. Звичайна загибель −
        {points.death}, загибель під викидом −{points.stormDeath}.
      </small>
    </>
  ) : page === 'journal' ? (
    <>
      <h1>Польовий архів</h1>
      <h2>Записи та накази</h2>
      <Journal
        s={state}
        game={game}
        team={run.team}
        update={update}
        selected={selectedRecord}
        locate={(pos) => {
          center([...pos])
          go('home')
        }}
      />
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
      <h1>Завдання</h1>
      {state.orders
        .filter((o) => o.team === state.faction)
        .map((o) => (
          <details
            key={o.id}
            open={selectedRecord === orderRecordId(o.id) || undefined}
            onToggle={(e) => {
              const id = orderRecordId(o.id)
              if (e.currentTarget.open && !state.read.includes(id)) update((d) => markRead(d, id))
            }}
          >
            <summary>Наказ · {o.text}</summary>
            <p>
              {o.by} · {new Date(o.at).toLocaleString('uk-UA')}
            </p>
            {o.pos && (
              <button
                onClick={() => {
                  center([...o.pos!])
                  go('home')
                }}
              >
                Місце наказу на мапі
              </button>
            )}
          </details>
        ))}
      {notice && <p role="status">{notice}</p>}
      <Journal s={state} game={game} team={run.team} update={update} call={run.call} tasks />
    </>
  )
  const phone = (
    <Field
      onFailure={onFailure}
      pilot={{
        run,
        go,
        code: game.id,
        view,
        objective: (() => {
          const m = tracked(state, game)
          return m ? m.title + ' · ' + m.steps[state.steps[m.id] ?? -1] : game.title
        })(),
        library,
        syncCharacter: () => {},
        identity: undefined,
        photo: game.audioTitle,
        radio: game.mapTitle,
        firstType: 'Карта',
        secondType: 'Аудіо',
        retired: false,
        connected: preview ? preview.connected : detector.connected,
        sectorRoute: route,
        training: !preview && !!game.field?.training,
        service: !!game.field?.service && !game.field.training,
        authority: !!game.field?.authority,
        focus,
        mapData: (() => {
          const m = tracked(state, game),
            p = m?.points?.[state.steps[m.id] ?? -1]
          return {
            picking,
            buildings: state.mapObjects.filter((f) => f.w),
            bounds: game.field?.mapImage ? game.field?.bounds : undefined,
            gridMetres: game.field?.gridMetres,
            image: game.field?.mapImage,
            simulated: rehearsal && !detector.connected,
            zone: detector.connected || rehearsal ? state.zone : undefined,
            markers: [
              ...(game.field?.markers ?? []).map((m) =>
                m.zone === 'core'
                  ? { ...m, zone: zoneKey(m.zone) }
                  : m.zone?.startsWith('base')
                    ? { ...m, eligible: eligible(run.team, m.zone as Zone) }
                    : m
              ),
              ...(m && p
                ? [
                    {
                      name: m.steps[state.steps[m.id] ?? -1],
                      mission: m.title,
                      x: p[0],
                      y: p[1],
                      type: 'Завдання'
                    }
                  ]
                : []),
              ...state.mapObjects.filter((f) => !f.w).map((m) => ({ ...m, type: 'Спільні' })),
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
  if (!preview) return phone
  return preview.frame({
    phone,
    game,
    state,
    update,
    route,
    read,
    call: run.call
  })
}

function Chronology({ state }: { state: FieldState }) {
  const [filter, select] = useState('')
  const lines =
    filter === 'gear'
      ? state.gearHistory
      : filter
        ? state.activity
            .filter(
              (e) =>
                e.source === filter || e.vitals?.includes(filter) || (filter === 'hp' && e.source === 'death')
            )
            .map((e) => e.line)
        : state.history
  return (
    <>
      <h1>Хронологія</h1>
      <select aria-label="Тип події" value={filter} onChange={(e) => select(e.target.value)}>
        <option value="">Усі події</option>
        <option value="hp">Здоров’я</option>
        <option value="dose">Доза</option>
        <option value="gear">Костюм</option>
      </select>
      {lines.length ? lines.map((x, i) => <p key={i}>{timedLine(x)}</p>) : <p>Ще немає записів</p>}
    </>
  )
}
