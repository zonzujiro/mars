import { timedLine } from './eventTime'
import { traderSuits, suits, repair, protection } from '../../../packages/game-domain/equipment'
import type { FieldState } from '../../../packages/game-domain/field'
import { Code } from '../transfer'
export function Equipment({ call, state: s, event }: { call: string; state: FieldState; event: string }) {
  const p = protection(s),
    quote = repair(s)
  return (
    <>
      <h1>Спорядження</h1>
      <h2>{s.suit ? suits[s.suit.kind].name : 'Без костюма'}</h2>
      {s.suit && (
        <p>
          Міцність · {Math.floor(s.suit.dur)}% {s.suit.dur === 0 && '· Наступне пошкодження знищить костюм'}
        </p>
      )}
      {s.suit && s.suit.dur < 50 && (
        <p role="status">
          {s.suit.dur === 0 ? 'Костюм не захищає' : 'Міцність нижче 50% · захист костюма знижено'}
        </p>
      )}
      <small>Загальний захист із бонусами</small>
      <p>Аномалії · {Math.round(p.anomaly)}%</p>
      <p>Радіація · {Math.round(p.radiation)}%</p>
      <p>Викид · {Math.round(p.emission)}%</p>
      {quote && (
        <details>
          <summary>Ремонт · {quote.cost} ₴</summary>
          <p>
            Покажіть торговцю · {quote.dur}% · знижка {quote.discount}%
          </p>
          <p>
            Після зміни костюма чи міцності покажіть новий QR. Старий чек для тієї ж моделі збереже попередню
            ціну.
          </p>
          <Code
            value={[
              'MARS',
              event,
              'REPR',
              s.id,
              quote.kind,
              quote.dur,
              quote.discount,
              ...(call ? ['name=' + encodeURIComponent(call)] : [])
            ].join(':')}
          />
        </details>
      )}
      <details>
        <summary>Костюми в торговців</summary>
        {Object.entries(traderSuits).map(([trader, keys]) => (
          <section key={trader}>
            <h3>{trader}</h3>
            {keys.map((k) => (
              <p key={k}>
                {suits[k].name} · {suits[k].price} ₴
              </p>
            ))}
          </section>
        ))}
      </details>
      <details>
        <summary>Історія спорядження</summary>
        {s.gearHistory.map((line, i) => (
          <p key={i}>{timedLine(line)}</p>
        ))}
      </details>
    </>
  )
}
