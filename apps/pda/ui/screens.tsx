import { asyncAction } from './asyncAction'
import { Scanner } from '../scanner'
import { Code } from '../transfer'
import { documentCode } from '../../../packages/game-domain/pilot'
import type { Pilot, Page } from './usePilot'
import { icon, icons, emblems } from './identity'

type Props = { pilot: Pilot }

export function Register({ pilot }: Props) {
  const { call, setCall, bio, setBio, go, code, game, library } = pilot
  return (
    <div className="entryScreen">
      <div className="sectorPhoto">
        <div className="viewfinder" aria-hidden="true" />
        <span className="sectorTag">{code}　/　СЕКТОР 07</span>
        <h1>{game?.title ?? 'Тиша в ефірі'}</h1>
      </div>
      <form
        className="passForm"
        onSubmit={(e) => {
          e.preventDefault()
          if (call.trim()) go('scan')
        }}
      >
        <h2>Вхід у сектор</h2>
        <label>
          Позивний
          <input
            autoComplete="off"
            enterKeyHint="next"
            value={call}
            maxLength={24}
            onChange={(e) => setCall(e.target.value)}
            placeholder="Наприклад, Хорт"
          />
        </label>
        <label>
          Легенда
          <textarea
            maxLength={420}
            rows={3}
            value={bio}
            placeholder="Історія персонажа"
            onChange={(e) => setBio(e.target.value)}
          />
        </label>
        <button className="primary" disabled={!call.trim()}>
          {icon(icons.scan)} Сканувати QR
        </button>
        <p className="passHint">Перевірте дані персонажа й зчитайте перепустку організатора.</p>
      </form>
      <button className="packageLink" onClick={() => library()}>
        {icon(icons.journal)} Пакети ігор
        <span aria-hidden="true" />
      </button>
    </div>
  )
}

export function Scan({ pilot }: Props) {
  const { team, read, go } = pilot
  return (
    <>
      <h1>{team ? 'Ігрова мітка' : 'Перепустка організатора'}</h1>
      <Scanner read={read} />
      <button onClick={() => go('quest')}>Назад</button>
    </>
  )
}

export function Tasks({ pilot, task, art }: Props & { task: React.ReactNode; art: React.ReactNode }) {
  const { go, label, title, phase, radio, photo, open, run } = pilot
  return (
    <>
      <h1>{task}</h1>
      <button className="orderCard" onClick={() => go('quest')}>
        {art}
        <span>
          <small>{label}</small>
          {title}
          {phase > 0 && (
            <em>
              Відкрито · {radio}
              {phase === 2 ? ' · ' + photo : ''}
            </em>
          )}
        </span>
        ›
      </button>
      <button className="orderCard" onClick={() => open('brief')}>
        {icon(icons.text)}
        <span>
          <small>{run.brief ? 'Прочитано' : 'До перегляду'}</small>Інструктаж
        </span>
        ›
      </button>
    </>
  )
}

export function Quest({
  pilot,
  art,
  questFiles
}: Props & { art: React.ReactNode; questFiles: React.ReactNode }) {
  const { title, label } = pilot
  return (
    <>
      <div className="orders">
        {art}
        <h1>{title}</h1>
        <small>{label} · Сектор 07</small>
        <div className="objective">{pilot.objective}</div>
      </div>
      {questFiles}
    </>
  )
}

export function Report({ pilot }: Props) {
  const { code, game, answer, setAnswer, reportChoice, go } = pilot
  if (!game) return null
  return (
    <>
      <h1>Донесення · {code}</h1>
      <label>
        {game.question}
        <input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Ваша відповідь" />
      </label>
      <p>Що передасте черговому?</p>
      {game.choices.map((v, i) => (
        <button key={i} onClick={() => reportChoice(i)}>
          {v}
        </button>
      ))}
      <button onClick={() => go('post')}>До запису</button>
    </>
  )
}

export function Share({ pilot }: Props) {
  const { sharing, radio, photo, code, go } = pilot
  return (
    <>
      <h1>{sharing === 'radio' ? radio : photo}</h1>
      <Code value={documentCode(code, sharing)} />
      <p>Інший гравець відкриває «Сканер» у грі {code}. Передається лише цей матеріал.</p>
      <button onClick={() => go(sharing)}>Назад</button>
    </>
  )
}

export function Journal({
  pilot,
  item
}: Props & { item: (page: Page, name: string, subtitle: string) => React.ReactNode }) {
  const { phase, run, title, radio, firstType, photo, secondType, intro, go, finished } = pilot
  return (
    <div className="records">
      <h1>Польовий архів</h1>
      <section className="scanLibrary">
        <h2>Матеріали з QR-міток</h2>
        {phase === 0 && !run.receivedFirst ? (
          <p>Поки немає знахідок.</p>
        ) : (
          <>
            <h3>{title}</h3>
            {item('radio', radio, phase ? firstType : 'Від гравця')}
          </>
        )}
        {(phase === 2 || run.receivedSecond) && item('post', photo, phase === 2 ? secondType : 'Від гравця')}
      </section>
      {(!pilot.retired || run.brief) && (
        <section className="startLibrary">
          <h2>Матеріали на старті</h2>
          {item('brief', intro, run.brief ? 'Відкрито' : 'Нове')}
        </section>
      )}
      <button className={finished ? 'primary' : 'danger'} onClick={() => go('finish')}>
        {finished ? 'Нова сесія' : 'Завершити гру'}
      </button>
    </div>
  )
}

export function Finish({ pilot }: Props) {
  const { finished, go, reset } = pilot
  return (
    <>
      <h1>{finished ? 'Стерти історію тесту?' : 'Завершити гру?'}</h1>
      <p>
        {finished
          ? 'Локальні записи цієї сесії буде видалено.'
          : 'Пакет і прогрес буде видалено. Відкриті матеріали залишаться в особистому архіві. Персонаж збережеться, якщо його історію не завершено.'}
      </p>
      <button onClick={() => go('journal')}>Назад</button>
      <button className="danger" onClick={asyncAction(reset)}>
        {finished ? 'Стерти й почати знову' : 'Підтвердити завершення'}
      </button>
    </>
  )
}

export function Modules({ pilot }: Props) {
  const { library, go } = pilot
  return (
    <div className="tools">
      <h1>Модулі</h1>
      <button onClick={() => library()}>Пакети ігор</button>
      <div className="toolsGrid">
        <button onClick={() => go('device')}>{icon(icons.modules)} Мій КПК</button>
        <button onClick={() => go('boot')}>{icon('M6 3L21 12L6 21Z')} Запуск</button>
      </div>
    </div>
  )
}

export function Device({ pilot }: Props) {
  const { code, view, team, offline, finished, game, go } = pilot
  return (
    <>
      <h1>М.А.Р.С. / {code}</h1>
      {view === 'boot' && (
        <div className="startup">
          {icon(emblems[team])}
          <div />
        </div>
      )}
      <p>
        {offline} · {finished ? 'Гру завершено' : (game?.title ?? 'Тиша в ефірі')}
      </p>
      <p>Тестова сесія. Прогрес зберігається лише на цьому пристрої.</p>
      <button onClick={() => go('modules')}>До модулів</button>
    </>
  )
}

export function Reader({
  pilot,
  shareButton,
  report
}: Props & { shareButton: React.ReactNode; report: React.ReactNode }) {
  const { game, code, view, firstType, secondType, radio, photo, intro, go, title, back } = pilot
  return game ? (
    <div className="caseReader">
      <small>
        {code} / {view === 'radio' ? firstType : view === 'post' ? secondType : 'Текст'}
      </small>
      <h1>{view === 'radio' ? radio : view === 'post' ? photo : intro}</h1>
      {view === 'radio' ? (
        <>
          <p>{game.mapText}</p>
          <div className="pilotChart">
            <img src={game.map} alt={radio} />
          </div>
          <small>Гортайте карту в обидва боки</small>
        </>
      ) : view === 'post' ? (
        <>
          <p>{game.audioText}</p>
          <audio controls preload="metadata" src={game.audio} />
          <details>
            <summary>Текстова підказка для гри без звуку</summary>
            <p>{game.hint}</p>
          </details>
          {report}
        </>
      ) : (
        <p>{game.brief}</p>
      )}
      {shareButton}
      <button onClick={() => go('quest')}>До завдання · {title}</button>
      {back !== 'quest' && <button onClick={() => go(back)}>Назад</button>}
    </div>
  ) : (
    <div className="reader">
      {view === 'post' && <img src="/post.png" alt="Пост у секторі 07" />}
      <div>
        <small>{view === 'post' ? 'IMG / Пост' : view === 'radio' ? 'TXT / R-07' : 'TXT / Інструктаж'}</small>
        <h1>{view === 'post' ? photo : view === 'radio' ? radio : intro}</h1>
        <p>
          {view === 'post'
            ? 'Знімок отримано. Зв’язок із постом відновлено.'
            : view === 'radio'
              ? '«Сьомий, озовися. Зміна на посту. Перевір журнал біля входу».'
              : 'Зв’язок обірвався. Знайдіть рацію в черговій кімнаті та зчитайте її мітку.'}
        </p>
        {shareButton}
        <button className="primary" onClick={() => go('quest')}>
          До завдання · {title}
        </button>
        {back !== 'quest' && <button onClick={() => go(back)}>Назад</button>}
      </div>
    </div>
  )
}
