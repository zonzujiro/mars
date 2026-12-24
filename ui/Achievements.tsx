import { useState } from 'react'
import type { FieldState, Update } from '../domain/field'
import { effects, perkTotals, progress, resultText, stats } from '../domain/results'
import { icon } from './identity'
import { Code } from '../transfer'
const titles: Record<string, string> = {
  first: 'Перший вихід',
  wolf: 'Самітник',
  hair: 'На волосині',
  unkill: 'Незламний',
  dance: 'Танець з аномалією',
  walker: 'Ходок',
  darwin: 'Небезпечний дотик',
  glow: 'Другий шанс',
  liq: 'Ліквідатор',
  tan: 'Променева хвороба',
  made: 'Вчасно',
  chem: 'Хімічний захист',
  vet: 'Ветеран викидів',
  medic: 'Польовий медик',
  sci: 'Науковець',
  cure: 'Чиста кров',
  bar: 'Завсідник',
  breath: 'Друге дихання',
  coin: 'Перший капітал',
  rich: 'Заможний',
  rich50: 'Магнат',
  gen: 'Щедрість',
  arch: 'Архіваріус',
  listen: 'Радіослухач',
  fash: 'Колекціонер',
  skin: 'Броня',
  fix: 'Майстер',
  phoenix: 'Фенікс',
  loyal: 'Вірність',
  legend: 'Легенда',
  hSmoke: 'Остання мить',
  hCat: 'Котяче життя',
  hBroke: 'До копійки',
  hVodka: 'Завсідник бару',
  hWard: 'Повний комплект'
}
export function Achievements({
  s,
  event,
  call,
  bio,
  update
}: {
  s: FieldState
  event: string
  call: string
  bio: string
  update: Update
}) {
  const totals = perkTotals(s)
  const percent = (n: number) => (n === 0 ? '0%' : (n > 0 ? '+' : '−') + Math.abs(n) + '%')
  const duration = (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  const [qr, show] = useState(false)
  const next = progress(s, bio).find((row) => row.id === s.unseen[0] && s.perks.includes(row.id))
  return (
    <>
      <h1>Досягнення · {s.perks.length}/35</h1>
      {next && !qr && (
        <section>
          <h2>
            {icon('M6 2h12l-3 8H9z M12 10a6 6 0 1 0 .01 0 M12 13v6 M9 16h6')} {titles[next.id]}
          </h2>
          <p>{next.label}</p>
          <p>{effects[next.id] ?? 'Без бонусу'}</p>
          <button
            onClick={() =>
              update((d) => {
                d.unseen = d.unseen.filter((id) => id !== next.id)
              })
            }
          >
            Переглянуто
          </button>
        </section>
      )}
      {s.unseen.length > 1 && (
        <button
          onClick={() =>
            update((d) => {
              d.unseen = []
            })
          }
        >
          Переглянуто · {s.unseen.length}
        </button>
      )}
      <h2>Підсумки гри</h2>
      <p>{resultText(s)}</p>
      {qr ? (
        <>
          <Code
            value={
              'MARS:' +
              event +
              ':SUM:' +
              JSON.stringify({
                id: s.id,
                call,
                team: s.faction,
                ...stats(s),
                alive: undefined,
                minutes: Math.floor(s.alive / 60),
                awards: s.perks
              })
            }
          />
          <button onClick={() => show(false)}>Закрити QR</button>
        </>
      ) : (
        <button onClick={() => show(true)}>Підсумки QR</button>
      )}
      <details>
        <summary>Сумарні бонуси</summary>
        <p>
          Аномалії {percent(-totals.anomaly)} · Шкода від дози {percent(-totals.damage)}
        </p>
        <p>
          Накопичення дози {percent(-totals.radiation)} · Поріг шкоди {totals.threshold}%
        </p>
        <p>
          Доза викиду {percent(-totals.emission)} ·{' '}
          {totals.warning ? 'Попередження на ' + totals.warning + ' с раніше' : 'Звичайне попередження'}
        </p>
        <p>
          Аптечки {percent(totals.medicine)} · Лікування на базі {percent(totals.healing)}
        </p>
        <p>
          Горілка · −{Math.round(totals.removal * 10) / 10}% дози/хв · {duration(totals.duration)}
        </p>
        <p>
          Реанімація · {duration(totals.rescue)} · Відродження · {duration(totals.revival)}
        </p>
        <p>
          Знос {percent(-totals.wear)} · Ремонт {percent(-totals.repair)}
        </p>
      </details>
      {[true, false].map((earned) => (
        <section key={String(earned)}>
          <h2>{earned ? 'Здобуті' : 'Ще не здобуті'}</h2>
          {progress(s, bio)
            .filter((row) => s.perks.includes(row.id) === earned)
            .map(({ id, label, value, goal }) => {
              const got = s.perks.includes(id)
              return (
                <p key={id}>
                  {!got && /^h[A-Z]/.test(id) ? (
                    'Приховане досягнення'
                  ) : (
                    <>
                      {s.unseen.includes(id) ? 'Нове · ' : ''}
                      <strong>{titles[id]}</strong> · {label}
                      <br />
                      <small>{effects[id] ?? 'Без бонусу'}</small>
                      <br />
                      {got
                        ? 'Здобуто · ' + new Date(s.granted[id]).toLocaleString('uk-UA')
                        : Math.floor(value) + ' / ' + goal}
                    </>
                  )}
                </p>
              )
            })}
        </section>
      ))}
    </>
  )
}
