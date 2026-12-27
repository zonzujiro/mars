import { useRef, useState } from 'react'
import type { FieldState, Update } from '../../../packages/game-domain/field'
import { effects, perkTotals, progress, resultText, stats } from '../../../packages/game-domain/results'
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
export function awardMessage(id: string) {
  return ['Досягнення', titles[id], effects[id]].filter(Boolean).join(' · ')
}
const sections: [string, string][] = [
  ['Виживання', 'first wolf hair unkill'],
  ['Небезпеки', 'dance walker darwin glow liq tan made chem vet'],
  ['Допомога', 'medic sci cure bar breath'],
  ['Торгівля', 'coin rich rich50 gen'],
  ['Дослідження', 'arch listen'],
  ['Екіпірування', 'fash skin fix'],
  ['Персонаж', 'phoenix loyal legend'],
  ['Приховані', 'hSmoke hCat hBroke hVodka hWard']
]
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
  const rows = progress(s, bio)
  const next = rows.find((row) => row.id === s.unseen[0] && s.perks.includes(row.id))
  const closest = rows
    .filter((row) => !s.perks.includes(row.id) && !/^h[A-Z]/.test(row.id) && row.value > 0)
    .sort((a, b) => b.value / b.goal - a.value / a.goal)
    .slice(0, 3)
  const [page, setPage] = useState(0)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const switchPage = (target: number) => {
    if (target < 0 || target > 2 || target === page) return
    show(false)
    setPage(target)
    root.current?.scrollIntoView({ block: 'start' })
  }
  return (
    <div
      ref={root}
      style={{ touchAction: 'pan-y pinch-zoom' }}
      onPointerDown={(e) => {
        touch.current = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null
      }}
      onPointerCancel={() => {
        touch.current = null
      }}
      onPointerUp={(e) => {
        if (!touch.current || qr) return
        const dx = e.clientX - touch.current.x,
          dy = e.clientY - touch.current.y
        touch.current = null
        if (Math.abs(dx) > 56 && Math.abs(dx) > 1.5 * Math.abs(dy)) switchPage(page + (dx < 0 ? 1 : -1))
      }}
    >
      <h1>
        Досягнення · {s.perks.length}/{rows.length}
      </h1>
      <div className="jumps" role="group" aria-label="Розділи досягнень">
        {['Цілі', 'Мої бонуси', 'Підсумок'].map((label, i) => (
          <button
            key={label}
            aria-pressed={page === i}
            style={{
              flex: '1 1 0',
              paddingInline: 2,
              minWidth: 0,
              outline: page === i ? '1px solid var(--accent)' : undefined
            }}
            onClick={() => switchPage(i)}
          >
            {label}
          </button>
        ))}
      </div>
      {page === 0 && next && (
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
      {page === 0 && s.unseen.length > 1 && (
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
      {page === 2 && (
        <>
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
        </>
      )}
      {page === 1 && scoreDetails({ percent, totals, duration, rows, s })}
      {page === 0 && awardSections({ closest, rows, s })}
    </div>
  )
}

function scoreDetails({
  percent,
  totals,
  duration,
  rows,
  s
}: {
  percent: (n: number) => string
  totals: {
    damage: number
    threshold: number
    warning: number
    medicine: number
    removal: number
    duration: number
    healing: number
    revival: number
    wear: number
    repair: number
    rescue: number
    anomaly: number
    radiation: number
    emission: number
  }
  duration: (seconds: number) => string
  rows: { id: string; label: string; value: number; goal: number }[]
  s: import('../../../packages/game-domain/field').FieldState
}) {
  return (
    <>
      <h2>Сумарні бонуси</h2>
      <p>
        Аномалії {percent(-totals.anomaly - totals.damage)} · Шкода від дози {percent(-totals.damage)}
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
      {[true, false].map((active) => (
        <div key={String(active)}>
          <h2>{active ? 'Діють зараз' : 'Доступні бонуси'}</h2>
          {rows
            .filter((r) => !!effects[r.id] && s.perks.includes(r.id) === active)
            .map((r) => (
              <p key={r.id}>
                <strong>{titles[r.id]}</strong> · {effects[r.id]}
                {!active && (
                  <>
                    <br />
                    <small>
                      {r.label} · {r.goal}
                    </small>
                  </>
                )}
              </p>
            ))}
          {active && !s.perks.some((id) => effects[id]) && <p>Ще немає активних бонусів</p>}
        </div>
      ))}
    </>
  )
}
function awardSections({
  closest,
  rows,
  s
}: {
  closest: { id: string; label: string; value: number; goal: number }[]
  rows: { id: string; label: string; value: number; goal: number }[]
  s: import('../../../packages/game-domain/field').FieldState
}) {
  return (
    <>
      {!!closest.length && (
        <>
          <h2>Найближчі цілі</h2>
          {closest.map((row) => (
            <p key={row.id}>
              {titles[row.id]} · {Math.floor(row.value)} / {row.goal}
              <progress
                aria-label={titles[row.id]}
                style={{ width: '100%', accentColor: 'var(--accent)' }}
                value={row.value}
                max={row.goal}
              />
            </p>
          ))}
        </>
      )}
      {sections.map(([heading, ids]) => (
        <div key={heading}>
          <h2>{heading}</h2>
          {ids.split(' ').map((id) => {
            const row = rows.find((r) => r.id === id)!
            const granted = s.granted[id]
            const got = s.perks.includes(id)
            return (
              <p key={id}>
                {!got && /^h[A-Z]/.test(id) ? (
                  'Приховане досягнення'
                ) : (
                  <>
                    {s.unseen.includes(id) ? 'Нове · ' : ''}
                    <strong>{titles[id]}</strong> · {row.label}
                    <br />
                    <small>{effects[id] ?? 'Без бонусу'}</small>
                    <br />
                    {got
                      ? granted === undefined
                        ? 'Здобуто'
                        : 'Здобуто · ' + new Date(granted).toLocaleString('uk-UA')
                      : Math.floor(row.value) + ' / ' + row.goal}
                  </>
                )}
              </p>
            )
          })}
        </div>
      ))}
    </>
  )
}
