import { Playground } from './ui/Playground'
import { Sector } from './ui/Sector'
import { Field } from './ui/Field'
import { useCallback, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Library } from './games'

import '@fontsource-variable/oswald'
import '@fontsource-variable/roboto-condensed'
import { Instrument } from './ui/Instrument'
import './ui/panels.css'
import './pilot.css'
import { canReport } from '../../packages/game-domain/pilot'
import { usePilot, type Page } from './ui/usePilot'
import * as Screens from './ui/screens'
import { icon, icons, orders } from './ui/identity'
function App(props: Parameters<typeof usePilot>[0]) {
  const [fallback, setFallback] = useState(false)
  const failField = useCallback(() => setFallback(true), [])
  const pilot = usePilot(props)
  const {
    game,
    page,
    notice,
    run,
    team,
    phase,
    finished,
    view,
    share,
    go,
    open,
    intro,
    radio,
    photo,
    firstType,
    secondType
  } = pilot
  const task = orders[team] ?? 'Завдання'
  const received = (view === 'radio' && !phase) || (view === 'post' && phase < 2)
  const shareButton = !pilot.retired && (view === 'radio' || view === 'post') && !finished && (
    <>
      <button
        onClick={() => {
          share(view)
          go('share')
        }}
      >
        Поділитися за QR
      </button>
      {received && <small>Від гравця · Для завдання зчитайте оригінальну мітку.</small>}
    </>
  )
  const report = !pilot.retired && game && canReport(run) && (
    <button className="primary" onClick={() => go('report')}>
      Скласти донесення
    </button>
  )
  const art = <img className="fieldArt" src="/field/chronicle-4.jpeg" alt="" />
  const item = (dest: Page, name: string, subtitle: string) => (
    <button className="item" onClick={() => open(dest)}>
      {dest === 'post' && !game && <img className="evidence" src="/post.png" alt="" />}
      {icon(
        dest === 'post'
          ? game
            ? 'M2 10V14M6 6V18M10 2V22M14 8V16M18 5V19M22 10V14'
            : icons.photo
          : dest === 'radio' && game
            ? icons.photo
            : icons.text
      )}
      <span>
        {name}
        <small>{subtitle}</small>
      </span>
      ›
    </button>
  )
  const active = ['home', 'quest', 'tasks'].includes(page)
    ? 'tasks'
    : ['radio', 'post', 'brief'].includes(page)
      ? 'journal'
      : page
  const dock = (dest: 'tasks' | 'scan' | 'journal' | 'modules', name: string) => (
    <button
      data-a={dest}
      className={active === dest ? 'on' : ''}
      aria-pressed={active === dest}
      onClick={() => go(dest)}
    >
      {icon(icons[dest])}
      {name}
    </button>
  )
  const questFiles = (
    <div className="orderFiles">
      <h2>{phase ? 'Відкриті матеріали' : 'Інструктаж'}</h2>
      {phase === 0 && item('brief', intro, run.brief ? 'Прочитано' : 'Текст')}
      {(phase > 0 || run.receivedFirst) && item('radio', radio, phase ? firstType : 'Від гравця')}
      {(phase === 2 || run.receivedSecond) && item('post', photo, phase === 2 ? secondType : 'Від гравця')}
      {report}
    </div>
  )
  const screen =
    view === 'register' ? (
      <Screens.Register pilot={pilot} />
    ) : view === 'scan' ? (
      <Screens.Scan pilot={pilot} />
    ) : view === 'tasks' ? (
      <Screens.Tasks pilot={pilot} task={task} art={art} />
    ) : view === 'quest' || view === 'home' ? (
      <Screens.Quest pilot={pilot} art={art} questFiles={questFiles} />
    ) : view === 'report' && report ? (
      <Screens.Report pilot={pilot} />
    ) : view === 'share' ? (
      <Screens.Share pilot={pilot} />
    ) : view === 'journal' ? (
      <Screens.Journal pilot={pilot} item={item} />
    ) : view === 'finish' ? (
      <Screens.Finish pilot={pilot} />
    ) : view === 'modules' ? (
      <Screens.Modules pilot={pilot} />
    ) : view === 'device' || view === 'boot' ? (
      <Screens.Device pilot={pilot} />
    ) : (
      <Screens.Reader pilot={pilot} shareButton={shareButton} report={report} />
    )

  if (team && !finished && !fallback)
    return (
      <Field pilot={pilot} onFailure={failField}>
        {notice && <p role="alert">{notice}</p>}
        {screen}
      </Field>
    )
  const navigation = !!team && (
    <nav className="instrumentDock">
      {dock('tasks', task)}
      {!finished && dock('scan', 'Сканер')}
      {dock('journal', 'Журнал')}
      {dock('modules', 'Модулі')}
    </nav>
  )
  return (
    <Instrument
      view={view}
      team={team}
      call={run.call}
      dock={navigation}
      status={
        finished ? (
          'Архів'
        ) : team ? (
          'КПК / 05'
        ) : (
          <span
            className={pilot.offline.includes('офлайн') || pilot.offline.startsWith('APK') ? 'ready' : ''}
          >
            {pilot.offline}
          </span>
        )
      }
    >
      {fallback && !!team && !finished && (
        <div role="alert">
          Не вдалося відкрити панель КПК. Гра доступна в базовому режимі.
          <button onClick={() => setFallback(false)}>Повторити запуск КПК</button>
        </div>
      )}
      {notice && <p role="alert">{notice}</p>}
      {screen}
    </Instrument>
  )
}
createRoot(document.getElementById('root')!).render(
  document.documentElement.hasAttribute('data-playground') ? (
    <Playground />
  ) : (
    <Library>
      {(game, open, identity, complete, offline) =>
        game?.edition === 2 ? (
          <Sector
            key={game.installation}
            game={game}
            library={open}
            identity={identity}
            complete={complete}
            offline={offline}
          />
        ) : (
          <App
            offline={offline}
            identity={identity}
            complete={complete}
            key={game?.id ?? 'P1'}
            game={game}
            library={open}
          />
        )
      }
    </Library>
  )
)
