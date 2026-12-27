import type { Marker } from '../../../packages/contracts/content'
import type { Info } from '../../../packages/contracts/package'
type Action = (d: FieldState) => void | string | Promise<string>
import { useEffectEvent } from 'react'
import { balance, warningBonus, zoneKey } from '../../../packages/game-domain/balance'
import { post } from '../../../packages/game-domain/exchange'
import { LabChecks } from './LabChecks'
import { Peers, stock } from '../../../packages/game-domain/labExchange'
import { teams } from '../../../packages/game-domain/field'
import { clearLeadership, factions } from '../../../packages/game-domain/roles'
import { catalog } from '../../../packages/game-domain/trade'
import { medicines } from '../../../packages/game-domain/items'
import { rehearse } from '../../../packages/game-domain/rehearsal'
import { freshLab, fixture } from '../../../packages/game-domain/lab'
import { SimulationSignal } from '../../../packages/game-domain/simulationSignal'
import { advance, die, remaining, zoneLabels, zones, suits } from '../../../packages/game-domain/field'
import { trigger } from '../../../packages/game-domain/emissions'
import { medicine, inject } from '../../../packages/game-domain/items'
import { unlock } from '../../../packages/game-domain/results'
import './lab.css'
import { useEffect, useRef, useState } from 'react'
import type { Game } from '../packages/files'
import type { FieldState } from '../../../packages/game-domain/field'
import type { Update } from '../../../packages/game-domain/fieldState'
import { device } from '../infrastructure/eventSync'
import { Instrument } from './Instrument'

type Props = { game: Game; source: FieldState; exit: () => void }
export function Lab({ game, source, exit }: Props) {
  const authority = useRef(game.field?.authority)
  useEffect(() => {
    if (!authority.current || authority.current !== game.field?.authority) exit()
    window.addEventListener('pagehide', exit)
    return () => window.removeEventListener('pagehide', exit)
  }, [exit, game.field?.authority])

  return <LabControls game={game} source={source} exit={exit} />
}

type Shared = {
  scan: () => void
  reveal: () => void
  update: Update
  read: (code: string) => void
  signal: (connected: boolean) => void
}
export function LabControls({ game, source, exit, shared }: Props & { shared?: Shared }) {
  const [local, set] = useState(source),
    s = shared ? source : local,
    [message, say] = useState('Лише на цьому КПК'),
    [checking, freeze] = useState(false),
    [paused, pause] = useState(!!shared),
    [confirm, ask] = useState(false)
  const [signal, radio] = useState(() => new SimulationSignal()),
    [example, event] = useState(() => (shared ? game : fixture())),
    g = shared ? game : example
  const busy = useRef(false),
    current = useRef(s)

  async function run(action: Action, feedback = '') {
    if (shared) {
      let result: string | void
      shared.update(
        async (draft) => {
          result = await action(draft)
        },
        () => {
          if (result || feedback) say(result || feedback)
          shared.signal(signal.connected && !!signal.frame)
        }
      )
      return
    }
    if (busy.current) return
    busy.current = true
    try {
      const draft = structuredClone(current.current)
      const result = await action(draft)
      unlock(draft)
      set((current.current = draft))
      if (result || feedback) say(result || feedback)
    } catch (e) {
      say(String(e))
    } finally {
      busy.current = false
    }
  }
  const advanceClock = useEffectEvent(() => {
    void run((d) => {
      signal.tick(d)
      advance(d, d.faction, d.speed)
    })
  })
  useEffect(() => {
    if (checking || paused || confirm) return
    const id = setInterval(advanceClock, 1000)
    return () => clearInterval(id)
  }, [signal, paused, confirm, checking])
  const button = (label: string, action: Action, disabled = false) => (
    <button
      key={label}
      disabled={disabled || checking || confirm}
      onClick={() => {
        void run(action, label)
        shared?.reveal()
      }}
    >
      {label}
    </button>
  )
  const markers = game.field?.markers?.filter((m) => m.zone && zoneKey(m.zone) === zoneKey(s.zone))
  const [peers, replacePeers] = useState(() => new Peers())
  const op = (label: string, action: string) =>
    button(
      label,
      async (d) => {
        if (shared) peers.signer = device(d)
        const result = await peers.act(d, g, action, shared?.read)
        if (shared && action === 'BILL' && peers.invoice) shared.read(peers.invoice.bill)
        return result
      },
      !!shared && !!s.dead && !['REV', 'HEAL', 'ACH', 'PAY', 'ROLE'].includes(action.split(':')[0] ?? '')
    )
  const controls = (
    <>
      {labStatus({ s, shared, checking, paused, message })}
      {!shared && <h1>Симулятор</h1>}
      <div className="labGrid">
        <button disabled={confirm || checking} onClick={() => pause(!paused)}>
          {paused ? (shared ? 'Старт' : 'Продовжити') : 'Пауза'}
        </button>
        <button disabled={checking} onClick={() => ask(true)}>
          Скинути
        </button>
      </div>
      {confirm && resetPrompt({ shared, ask, exit, busy, set, current, s, radio, event, replacePeers, say })}
      {shared && sharedTools({ button, signal, s, op, shared })}
      {shared && demoScenes({ button, shared, game, s, op, signal })}
      {labSettings({ shared, signal, checking, confirm, run, button, markers })}
      {labCharacter({ button, signal, shared, s })}
      {labExchange({ button, s })}
      {labMissions({ button, g, shared, game, op, s })}
      {paymentTools({ game, op, shared, peers, s })}
      {labChecks({ s, button, op, g })}
      <LabChecks key={g.id} game={game} freeze={freeze} />
    </>
  )
  if (shared) return controls
  return (
    <Instrument
      view="lab"
      team={s.faction}
      call="Симуляція"
      status="ТЕСТ"
      dock={
        <button className="labExit" onClick={exit}>
          Вийти й повернутися до гри
        </button>
      }
    >
      {controls}
    </Instrument>
  )
}

function sharedTools({
  button,
  signal,
  s,
  op,
  shared
}: {
  button: (label: string, action: Action, disabled?: boolean) => React.JSX.Element
  signal: SimulationSignal
  s: import('../../../packages/game-domain/field').FieldState
  op: (label: string, action: string) => React.JSX.Element
  shared: Shared
}) {
  return (
    <div className="labGrid">
      {button('+1 хв', (d) => {
        signal.tick(d)
        advance(d, d.faction, 60)
      })}
      {button(
        '+500 ₴',
        (d) => {
          post(d, 500, 'Тест')
        },
        !!s.dead
      )}
      {button('Чисто', (d) => signal.preset(d, 'clear'))}
      {button('Укриття', (d) => signal.preset(d, 'shelter'))}
      {button('Радіація', (d) => signal.preset(d, 'rad2'))}
      {button('Аномалія', (d) => signal.preset(d, 'mid'))}
      {button(
        'Викид',
        (d) => {
          trigger(d, 600, balance.warning.seconds + warningBonus(d))
        },
        !!s.storm
      )}
      {s.dead ? op('Відродження', 'REV') : op('Лікування', 'HEAL')}
      {button('Скан QR', () => shared.scan(), !!s.dead)}
      {button(
        'Загибель',
        (d) => {
          d.hp = 0
          die(d, 'Убито в бою')
        },
        !!s.dead
      )}
    </div>
  )
}
function labSettings({
  shared,
  signal,
  checking,
  confirm,
  run,
  button,
  markers
}: {
  shared: Shared | undefined
  signal: SimulationSignal
  checking: boolean
  confirm: boolean
  run: (action: Action, feedback?: string) => Promise<void>
  button: (label: string, action: Action, disabled?: boolean) => React.JSX.Element
  markers: Marker[] | undefined
}) {
  return (
    <details open={!shared}>
      <summary>Середовище</summary>
      {signal.frame && (
        <>
          <label>
            Сигнал · {signal.frame} {signal.connected ? '' : '· Від’єднано'}
            <input
              disabled={checking || confirm}
              type="range"
              min="-150"
              max="0"
              value={Number(signal.frame.split('|')[3])}
              onChange={(e) =>
                void run((d) => {
                  signal.frame = signal.frame.split('|').slice(0, 3).join('|') + '|' + e.target.value
                  signal.tick(d)
                })
              }
            />
          </label>
          {button(signal.connected ? 'Від’єднати' : 'Під’єднати', (d) => {
            signal.connected = !signal.connected
            signal.tick(d)
          })}
        </>
      )}
      {markers?.length === 1 && (
        <p>
          Орієнтовно · {markers[0]?.name} ({markers[0]?.x}%, {markers[0]?.y}%)
        </p>
      )}
      <div className="labGrid">
        {zones.filter((z) => z !== 'core').map((z) => button(zoneLabels[z], (d) => signal.preset(d, z)))}
      </div>
    </details>
  )
}
function labCharacter({
  button,
  signal,
  shared,
  s
}: {
  button: (label: string, action: Action, disabled?: boolean) => React.JSX.Element
  signal: SimulationSignal
  shared: Shared | undefined
  s: import('../../../packages/game-domain/field').FieldState
}) {
  return (
    <details>
      <summary>Час і викид</summary>
      <div className="labGrid">
        {[1, 10, 60].map((n) =>
          button(n + '×', (d) => {
            d.speed = n
          })
        )}
        {[1, 10, 30, 60, 90, 300, 600, 900, 3600].map((n) =>
          button('+' + (n % 60 ? n + ' с' : n / 60 + ' хв'), (d) => {
            signal.tick(d)
            advance(d, d.faction, n)
          })
        )}
        {shared &&
          button('До кінця відліку', (d) => {
            const left = Math.min(
              ...[
                d.storm > d.duration ? d.storm - d.duration : d.storm,
                d.revival - d.time,
                remaining(d)
              ].filter((n) => n > 0)
            )
            if (!Number.isFinite(left)) return 'Немає активного відліку'
            signal.tick(d)
            advance(d, d.faction, left)
            return undefined
          })}
        {button('Оголосити', (d) => trigger(d, 600, balance.warning.seconds + warningBonus(d)), !!s.storm)}
        {button(
          'Почати зараз',
          (d) => {
            if (d.storm) d.storm = d.duration
            else trigger(d, 600, 0)
          },
          !!s.storm && s.storm <= s.duration
        )}
        {button(
          'Завершити',
          (d) => {
            d.storm = 1
            advance(d, d.faction, 1)
          },
          !s.storm
        )}
        {button('Вколоти · ' + s.reserve, (d) =>
          inject(d) ? 'Захист активний' : 'Потрібні запас і оголошення'
        )}
      </div>
    </details>
  )
}
function labExchange({
  button,
  s
}: {
  button: (label: string, action: Action, disabled?: boolean) => React.JSX.Element
  s: import('../../../packages/game-domain/field').FieldState
}) {
  return (
    <details>
      <summary>Стан гравця</summary>
      <div className="labGrid">
        {[100, 50, 4].map((n) =>
          button(
            'Здоров’я ' + n,
            (d) => {
              d.hp = n
            },
            !!s.dead
          )
        )}
        {[0, 50, 95].map((n) =>
          button(
            'Доза ' + n,
            (d) => {
              d.rad = n
            },
            !!s.dead
          )
        )}
        {[100, 49, 0].map((n) =>
          button(
            'Міцність ' + n,
            (d) => {
              if (d.suit) d.suit.dur = n
            },
            !!s.dead || !s.suit
          )
        )}
        {button(
          '0 ₴',
          (d) => {
            d.balance = 0
          },
          !!s.dead
        )}
        {button(
          '+5000 ₴',
          (d) => {
            post(d, 5000, 'Тест')
          },
          !!s.dead
        )}
        {button(
          'Загибель',
          (d) => {
            d.hp = 0
            die(d, 'Убито в бою')
          },
          !!s.dead
        )}
        {button(
          'Реанімація MED75',
          (d) => (medicine(d, 'MED75') ? 'Реанімація · 15%' : 'Час минув'),
          !s.dead
        )}
        {button(
          'Примусове відродження',
          (d) => {
            d.dead = ''
            d.hp = 100
            d.rad = d.revival = 0
            d.revivalStart = null
          },
          !s.dead
        )}
      </div>
    </details>
  )
}
function labMissions({
  button,
  g,
  shared,
  game,
  op,
  s
}: {
  button: (label: string, action: Action, disabled?: boolean) => React.JSX.Element
  g: Info
  shared: Shared | undefined
  game: Game
  op: (label: string, action: string) => React.JSX.Element
  s: import('../../../packages/game-domain/field').FieldState
}) {
  return (
    <details>
      <summary>Коди і завдання</summary>
      <div className="labGrid">
        {Object.entries(medicines).map(([id, name]) => button(name, (d) => stock(d, g, id + ':KIT')))}
        {Object.entries(suits).map(([id, x]) => button(x.name, (d) => stock(d, g, 'SUIT:' + id)))}
        {shared && (
          <>
            {button(game.mapTitle, () => shared.read(game.mapCode))}
            {button(game.audioTitle, () => shared.read(game.audioCode))}
          </>
        )}
        {shared
          ? g.field?.entries?.map((n) =>
              button(n.title, () => shared.read('MARS:' + game.id + ':NOTE:' + n.id))
            )
          : op('Запис', 'NOTE:N1')}
        {op('ID гравця', 'ID')}
      </div>
      {!shared && s.notes.length > 0 && <p>{g.field?.entries?.[0]?.text}</p>}
      {g.field?.missions?.map((m) => (
        <section key={m.id}>
          <h2>
            {m.title} · {game.field?.splitShops ? m.shop : 'Торговець'} · {s.steps[m.id] ?? '—'}/
            {m.steps.length}
          </h2>
          <div className="labGrid">
            {op('Отримати ' + m.id, 'QST:' + m.id)}
            {m.steps.slice(0, -1).map((label, i) => op(label, 'QSTEP:' + m.id + ':' + i))}
            {op('Передати ' + m.id, 'HAND:' + m.id)}
          </div>
        </section>
      ))}
      <div className="labGrid">
        {game.field?.splitShops ? (
          <>
            {op('Нагорода T1', 'QRWD:T1')}
            {op('Нагорода T2', 'QRWD:T2')}
          </>
        ) : (
          op('Видати нагороду', 'QRWD:T')
        )}
      </div>
    </details>
  )
}
function labChecks({
  s,
  button,
  op,
  g
}: {
  s: import('../../../packages/game-domain/field').FieldState
  button: (label: string, action: Action, disabled?: boolean) => React.JSX.Element
  op: (label: string, action: string) => React.JSX.Element
  g: Info
}) {
  return (
    <details>
      <summary>Фракції та ролі</summary>
      <p>
        {s.leader ? 'Лідер' : 'Гравець'} {s.trader ? '· Торговець' : ''} · Відзнаки {s.perks.length}
      </p>
      <div className="labGrid">
        {teams.slice(1).map((name, i) =>
          button(name, (d) => {
            d.faction = i + 1
            clearLeadership(d)
          })
        )}
      </div>
      <h2>Запрошення</h2>
      <div className="labGrid">
        {factions.map((n) => op('Вступ · ' + teams[n], 'JOIN:' + n))}
        {op('Чуже запрошення', 'JOIN:4:other')}
      </div>
      <h2>Організатор</h2>
      <div className="labGrid">
        {s.leader ? (
          button('Зняти лідера', (d) => {
            clearLeadership(d)
          })
        ) : factions.includes(s.faction) ? (
          op('Лідер', 'ROLE:lead:' + s.faction)
        ) : (
          <small>Для ролі лідера оберіть фракцію замість Вільних.</small>
        )}
        {s.leader && s.faction === 7 ? (
          <small>Лідер МСОП також має доступ до торгівлі.</small>
        ) : s.trader ? (
          button('Зняти торговця', (d) => {
            d.trader = ''
          })
        ) : (
          op('Торговець', 'ROLE:trader')
        )}
        {op('Зняти ролі', 'ROLE:plain')}
        {op('Вилікувати', 'HEAL')}
        {op('Відродити', 'REV')}
        {op('Повернути відзнаку ветерана', 'ACH:vet')}
        {button('Тестовий рейтинг', (d) => rehearse(d, g, 'ranking'))}
      </div>
    </details>
  )
}

function labStatus({
  s,
  shared,
  checking,
  paused,
  message
}: {
  s: import('../../../packages/game-domain/field').FieldState
  shared: Shared | undefined
  checking: boolean
  paused: boolean
  message: string
}) {
  return (
    <div className="labStatus">
      <b>
        {s.dead || Math.round(s.hp) + '% ЗД'} · Доза {+s.rad.toFixed(1)}% · {s.balance} ₴
      </b>
      <small>
        {shared ? new Date((s.time % 86400) * 1000).toISOString().slice(11, 19) : s.time + ' с'} ·{' '}
        {checking || paused ? 'Пауза' : s.speed + '×'} · {zoneLabels[s.zone]}{' '}
        {s.suit && suits[s.suit.kind].name + ' ' + Math.floor(s.suit.dur) + '%'}
      </small>
      {!!s.storm && (
        <small>
          {s.storm > s.duration ? 'До викиду ' + (s.storm - s.duration) : 'Викид ' + s.storm} с ·{' '}
          {s.safe ? 'Укриття' : s.immune ? 'Анабіотик' : 'Без захисту'}
        </small>
      )}
      <output>{message}</output>
    </div>
  )
}
function resetPrompt({
  shared,
  ask,
  exit,
  busy,
  set,
  current,
  s,
  radio,
  event,
  replacePeers,
  say
}: {
  shared: Shared | undefined
  ask: React.Dispatch<React.SetStateAction<boolean>>
  exit: () => void
  busy: React.RefObject<boolean>
  s: FieldState
  set: React.Dispatch<React.SetStateAction<FieldState>>
  current: React.RefObject<FieldState>
  radio: React.Dispatch<React.SetStateAction<SimulationSignal>>
  event: React.Dispatch<React.SetStateAction<Info>>
  replacePeers: React.Dispatch<React.SetStateAction<Peers>>
  say: React.Dispatch<React.SetStateAction<string>>
}) {
  return (
    <section>
      {shared
        ? 'Відновити початкового персонажа та видалити зміни в симуляторі?'
        : 'Очистити тестові операції, ролі, нагороди, спорядження, записи й завдання? Профіль, фракція, час, розклад і калібрування залишаться.'}
      <button onClick={() => ask(false)}>Скасувати</button>
      <button
        className="danger"
        onClick={() => {
          if (shared) return exit()
          if (busy.current) return
          set((current.current = freshLab(s)))
          radio(new SimulationSignal())
          event(fixture())
          replacePeers(new Peers())
          ask(false)
          say('Новий тестовий гравець')
        }}
      >
        Скинути гравця
      </button>
    </section>
  )
}
function demoScenes({
  button,
  shared,
  game,
  s,
  op,
  signal
}: {
  button: (label: string, action: Action, disabled?: boolean) => React.JSX.Element
  shared: Shared
  game: Game
  s: import('../../../packages/game-domain/field').FieldState
  op: (label: string, action: string) => React.JSX.Element
  signal: SimulationSignal
}) {
  return (
    <details open={!!new URLSearchParams(location.search).get('flow')}>
      <summary>Демо-сценарії</summary>
      <div className="labGrid">
        {button('Знахідка', () => shared.read(game.mapCode), !!s.dead)}
        {op('Рахунок торговця', 'BILL')}
        {!s.leader &&
          op('Запрошення · ' + teams[s.faction === 1 ? 2 : 1], 'JOIN:' + (s.faction === 1 ? 2 : 1))}
        {button(
          'Хвилина в радіації',
          (d) => {
            signal.preset(d, 'rad2')
            advance(d, d.faction, 60)
            signal.preset(d, 'clear')
          },
          !!s.dead
        )}
      </div>
    </details>
  )
}
function paymentTools({
  game,
  op,
  shared,
  peers,
  s
}: {
  game: Game
  op: (label: string, action: string) => React.JSX.Element
  shared: Shared | undefined
  peers: Peers
  s: import('../../../packages/game-domain/field').FieldState
}) {
  return (
    <details>
      <summary>Торгівля та перекази</summary>
      {(game.field?.splitShops ? ['T1', 'T2'] : ['T']).map((shop) => (
        <section key={shop}>
          <h2>{shop === 'T' ? 'Торговець' : shop}</h2>
          <div className="labGrid">
            {catalog(shop).map((x) => op(x.name + ' · ' + x.amount + ' ₴', 'SALE:' + x.item + ':' + shop))}
          </div>
        </section>
      ))}
      <div className="labGrid">
        {op('Ремонт · готівка', 'REPR:cash')}
        {op('Ремонт · рахунок', 'REPR')}
        {op('Рахунок · 600 ₴', 'BILL')}
        {!shared && peers.invoice && op('Сплатити 600 ₴', 'settle')}
        {s.trader && op('Отримати за рахунком · 600 ₴', 'myBill')}
        {op('Переказ +300 ₴', 'PAY')}
        {op('Чужий переказ', 'PAY:other')}
        {op('Без прав торговця', 'wrongRole')}
        {peers.last && op('Повторити підписаний код · ' + peers.lastKind, 'repeat')}
      </div>
    </details>
  )
}
