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

type Props = { game: Game; source: FieldState; offline: string; exit: () => void }
export function Lab({ game, source, offline, exit }: Props) {
  const authority = useRef(game.field?.authority)
  useEffect(() => {
    if (!authority.current || authority.current !== game.field?.authority) exit()
    window.addEventListener('pagehide', exit)
    return () => window.removeEventListener('pagehide', exit)
  }, [exit, game.field?.authority])

  const [s, set] = useState(source),
    [message, say] = useState('Лише на цьому КПК'),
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
    if (paused || confirm) return
    const id = setInterval(
      () =>
        run((d) => {
          signal.tick(d)
          advance(d, d.faction, d.speed)
        }),
      1000
    )
    return () => clearInterval(id)
  }, [signal, paused, confirm])
  const button = (label: string, action: Action, disabled = false) => (
    <button key={label} disabled={disabled} onClick={() => run(action, label)}>
      {label}
    </button>
  )
  const markers = game.field?.markers?.filter((m) => m.zone === s.zone)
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
          {s.dead || Math.round(s.hp) + '% ЗД'} · ☢ {+s.rad.toFixed(1)}% · {s.balance} ₴
        </b>
        <small>
          {s.time} с · {paused ? 'Пауза' : s.speed + '×'} · {zoneLabels[s.zone]}{' '}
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
        <button onClick={() => pause(!paused)}>{paused ? 'Продовжити' : 'Пауза'}</button>
        <button onClick={() => ask(true)}>Скинути</button>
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
        <div className="labGrid">{zones.map((z) => button(zoneLabels[z], (d) => signal.preset(d, z)))}</div>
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
            button('+' + (n % 60 ? n + ' с' : n / 60 + ' хв'), (d) => advance(d, d.faction, n))
          )}
          {button('Оголосити', (d) => trigger(d, 600, 300), !!s.storm)}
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
            button('Доза ' + n, (d) => {
              d.rad = n
            })
          )}
          {[100, 49, 0].map((n) =>
            button(
              'Міцність ' + n,
              (d) => {
                if (d.suit) d.suit.dur = n
              },
              !s.suit
            )
          )}
          {button('0 ₴', (d) => {
            d.balance = 0
          })}
          {button('+5000 ₴', (d) => {
            d.balance += 5000
          })}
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
    </Instrument>
  )
}
