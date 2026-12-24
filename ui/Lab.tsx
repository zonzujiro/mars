import { balance, warningBonus, zoneKey } from '../domain/balance'
import { post } from '../domain/exchange'
import { LabCapabilities } from './LabCapabilities'
import { LabChecks } from './LabChecks'
import { Peers, stock } from '../domain/labExchange'
import { teams } from '../domain/field'
import { factions } from '../domain/roles'
import { catalog } from '../domain/trade'
import { medicines } from '../domain/items'
import { rehearse } from '../domain/rehearsal'
import { freshLab, fixture } from '../domain/lab'
import { SimulationSignal } from '../domain/simulationSignal'
import { advance, die, zoneLabels, zones, suits } from '../domain/field'
import { trigger } from '../domain/emissions'
import { medicine, inject } from '../domain/items'
import { unlock } from '../domain/results'
import './lab.css'
import { useEffect, useRef, useState } from 'react'
import type { Game } from '../packages/files'
import type { FieldState } from '../domain/field'
import { Instrument } from './Instrument'

type Props = { game: Game; source: FieldState; exit: () => void }
export function Lab({ game, source, exit }: Props) {
  const authority = useRef(game.field?.authority)
  useEffect(() => {
    if (!authority.current || authority.current !== game.field?.authority) exit()
    window.addEventListener('pagehide', exit)
    return () => window.removeEventListener('pagehide', exit)
  }, [exit, game.field?.authority])

  const [s, set] = useState(source),
    [message, say] = useState('Лише на цьому КПК'),
    [checking, freeze] = useState(false),
    [paused, pause] = useState(false),
    [confirm, ask] = useState(false)
  const [signal, radio] = useState(() => new SimulationSignal()),
    [g, event] = useState(fixture)
  const busy = useRef(false),
    current = useRef(s)
  type Action = (d: FieldState) => void | string | Promise<string>
  async function run(action: Action, feedback = '') {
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
  useEffect(() => {
    if (checking || paused || confirm) return
    const id = setInterval(
      () =>
        run((d) => {
          signal.tick(d)
          advance(d, d.faction, d.speed)
        }),
      1000
    )
    return () => clearInterval(id)
  }, [signal, paused, confirm, checking])
  const button = (label: string, action: Action, disabled = false) => (
    <button key={label} disabled={disabled || checking || confirm} onClick={() => run(action, label)}>
      {label}
    </button>
  )
  const markers = game.field?.markers?.filter((m) => m.zone && zoneKey(m.zone) === zoneKey(s.zone))
  const [peers, replacePeers] = useState(() => new Peers())
  const op = (label: string, action: string) => button(label, (d) => peers.act(d, g, action))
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
      <div className="labStatus">
        <b>
          {s.dead || Math.round(s.hp) + '% ЗД'} · Доза {+s.rad.toFixed(1)}% · {s.balance} ₴
        </b>
        <small>
          {s.time} с · {checking || paused ? 'Пауза' : s.speed + '×'} · {zoneLabels[s.zone]}{' '}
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
      <h1>Симулятор</h1>
      <div className="labGrid">
        <button disabled={confirm || checking} onClick={() => pause(!paused)}>
          {paused ? 'Продовжити' : 'Пауза'}
        </button>
        <button disabled={checking} onClick={() => ask(true)}>
          Скинути
        </button>
      </div>
      {confirm && (
        <section>
          Очистити тестові операції, ролі, нагороди, спорядження, записи й завдання? Профіль, фракція, час,
          розклад і калібрування залишаться.
          <button onClick={() => ask(false)}>Скасувати</button>
          <button
            className="danger"
            onClick={() => {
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
      )}
      <details open>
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
                  run((d) => {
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
            Орієнтовно · {markers[0].name} ({markers[0].x}%, {markers[0].y}%)
          </p>
        )}
        <div className="labGrid">
          {zones.filter((z) => z !== 'core').map((z) => button(zoneLabels[z], (d) => signal.preset(d, z)))}
        </div>
      </details>
      <details>
        <summary>Час і викид</summary>
        <div className="labGrid">
          {[1, 10, 60].map((n) =>
            button(n + '×', (d) => {
              d.speed = n
            })
          )}
          {[1, 30, 60, 90, 600, 900, 3600].map((n) =>
            button('+' + (n % 60 ? n + ' с' : n / 60 + ' хв'), (d) => {
              signal.tick(d)
              advance(d, d.faction, n)
            })
          )}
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
            (d) => (medicine(d, 'MED75') ? 'Реанімація · 30%' : 'Час минув'),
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
      <details>
        <summary>Коди і завдання</summary>
        <div className="labGrid">
          {Object.entries(medicines).map(([id, name]) => button(name, (d) => stock(d, g, id + ':KIT')))}
          {Object.entries(suits).map(([id, x]) => button(x.name, (d) => stock(d, g, 'SUIT:' + id)))}
          {op('Запис', 'NOTE:N1')}
          {op('ID гравця', 'ID')}
        </div>
        {s.notes.length > 0 && <p>{g.field?.entries?.[0].text}</p>}
        {g.field?.missions?.map((m) => (
          <section key={m.id}>
            <h2>
              {m.title} · {m.shop} · {s.steps[m.id] ?? '—'}/{m.steps.length}
            </h2>
            <div className="labGrid">
              {op('Отримати ' + m.id, 'QST:' + m.id)}
              {m.steps.slice(0, -1).map((label, i) => op(label, 'QSTEP:' + m.id + ':' + i))}
              {op('Передати ' + m.id, 'HAND:' + m.id)}
            </div>
          </section>
        ))}
        <div className="labGrid">
          {op('Нагорода T1', 'QRWD:T1')}
          {op('Нагорода T2', 'QRWD:T2')}
        </div>
      </details>
      <details>
        <summary>Торгівля та перекази</summary>
        {['T1', 'T2'].map((shop) => (
          <section key={shop}>
            <h2>{shop}</h2>
            <div className="labGrid">
              {catalog(shop).map((x) => op(x.name + ' · ' + x.amount + ' ₴', 'SALE:' + x.item + ':' + shop))}
            </div>
          </section>
        ))}
        <div className="labGrid">
          {op('Ремонт · готівка', 'REPR:cash')}
          {op('Ремонт · рахунок', 'REPR')}
          {op('Рахунок · 600 ₴', 'BILL')}
          {peers.invoice && op('Сплатити 600 ₴', 'settle')}
          {s.trader && op('Отримати за рахунком · 600 ₴', 'myBill')}
          {op('Переказ +300 ₴', 'PAY')}
          {op('Чужий переказ', 'PAY:other')}
          {op('Без прав торговця', 'wrongRole')}
          {peers.last && op('Повторити підписаний код · ' + peers.lastKind, 'repeat')}
        </div>
      </details>
      <details>
        <summary>Фракції та ролі</summary>
        <p>
          {s.leader ? 'Лідер' : 'Гравець'} {s.trader ? '· Торговець' : ''} · Відзнаки {s.perks.length}
        </p>
        <div className="labGrid">
          {teams.slice(1).map((name, i) =>
            button(name, (d) => {
              d.faction = i + 1
              d.leader = ''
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
          {s.leader
            ? button('Зняти лідера', (d) => {
                d.leader = ''
              })
            : op('Лідер', 'ROLE:lead:' + s.faction)}
          {s.trader
            ? button('Зняти торговця', (d) => {
                d.trader = ''
              })
            : op('Торговець', 'ROLE:trader')}
          {op('Зняти ролі', 'ROLE:plain')}
          {op('Вилікувати', 'HEAL')}
          {op('Відродити', 'REV')}
          {op('Повернути відзнаку ветерана', 'ACH:vet')}
          {button('Тестовий рейтинг', (d) => rehearse(d, g, 'ranking'))}
        </div>
      </details>
      <LabChecks key={g.id} freeze={freeze} />
      <LabCapabilities game={game} />
    </Instrument>
  )
}
