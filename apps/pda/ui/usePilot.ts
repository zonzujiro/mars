import { simulation } from '../../../packages/contracts/input.ts'
import { useEffectEvent, useState, useEffect } from 'react'
import { saveProgress, type Identity } from '../packages/lifecycle'
import type { Game } from '../packages/files'
import { interact, submitReport, type Evidence, type Run } from '../../../packages/game-domain/pilot'
import { openedMaterials } from '../../../packages/game-domain/archive'
import { skins } from './identity'
import { empty } from '../../../packages/game-domain/pilot'
import { openProgress, simulationKey } from '../infrastructure/progress'
export type Page =
  | 'home'
  | 'quest'
  | 'scan'
  | 'tasks'
  | 'journal'
  | 'brief'
  | 'radio'
  | 'post'
  | 'report'
  | 'share'
  | 'modules'
  | 'finish'
  | 'boot'
  | 'device'
export function usePilot({
  game,
  library,
  identity,
  complete,
  offline
}: {
  offline: string
  identity?: Identity | undefined
  complete: (run: Run) => Promise<void>
  game: Game | null
  library: (offer?: string) => void
}) {
  const code = game?.['id'] ?? 'P1'
  const [progress] = useState(() => openProgress(code))
  const [run, setRun] = useState(progress.initial)
  const [answer, setAnswer] = useState('')
  const [call, setCall] = useState(identity?.call ?? '')
  const [bio, setBio] = useState(identity?.bio ?? '')
  const [page, show] = useState<Page>(run.team && !run.finished ? 'home' : 'quest')
  const [back, returnTo] = useState<Page>('quest')
  const [notice, message] = useState(
    progress.unavailable ? 'Не вдалося прочитати прогрес. Перевірте сховище й перезавантажте КПК.' : ''
  )
  const { team, phase, finished } = run
  const [sharing, share] = useState<Evidence>('radio')
  const [retired, block] = useState(false)
  function syncCharacter() {
    if (!run.team) return
    try {
      const { p, history: archive } = simulation(
        localStorage.getItem(simulationKey(code, run.session, false)) ?? 'null'
      )
      if (!p) return
      block(!!p['ended'])
      if (p['ended']) {
        show('home')
        return
      }
      if (archive.length > (run.generation ?? identity?.history?.length ?? 0)) {
        block(true)
        setAnswer('')
        const { name, team, bio } = p
        if (
          typeof name !== 'string' ||
          typeof team !== 'string' ||
          (bio !== undefined && typeof bio !== 'string')
        )
          return
        const next = {
          ...empty,
          call: name,
          bio: bio ?? '',
          team: skins.indexOf(team),
          ...(run.session !== undefined ? { session: run.session } : {}),
          generation: archive.length,
          past: openedMaterials(run)
        }
        if (next.team > 0)
          void save(next, 'home').then((ok) => {
            if (ok) block(false)
          })
      }
    } catch {
      /* The field reports invalid saves and preserves the original bytes. */
    }
  }
  const syncSession = useEffectEvent(syncCharacter)
  useEffect(() => syncSession(), [run.session])
  useEffect(() => {
    if (!run.team) return
    function changed(e: StorageEvent) {
      if (e.key !== simulationKey(code, run.session, false)) return
      if (!e.newValue) {
        location.reload()
        return
      }
      try {
        const current = simulation(e.newValue).p
        const previous = e.oldValue ? simulation(e.oldValue).p : undefined
        // The embedded frame also fires storage events on this window.
        // Saving an activation draft for an already retired player must not tear down the camera.
        if ((current?.['ended'] && !previous?.['ended']) || current?.['id'] !== previous?.['id'])
          location.reload()
      } catch {
        /* A malformed external save cannot replace the current player. */
      }
    }
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [run.session, run.team, code])
  function go(p: Page) {
    if (retired && ['scan', 'report', 'quest', 'tasks', 'share'].includes(p)) {
      show('journal')
      message('Історію персонажа завершено.')
      return
    }
    message('')
    show(p)
  }
  async function save(r: Run, p: Page) {
    try {
      if (!(await saveProgress(code, r, () => progress.persist(r), game?.installation))) {
        message('Прогрес недоступний або змінений. Перезавантажте КПК.')
        return
      }
    } catch {
      message('Немає доступу до сховища. Прогрес не збережено.')
      return
    }
    setRun(r)
    go(p)
    return true
  }
  function read(value: string) {
    if (retired) return

    const result = interact(run, game, value, call)
    if ('error' in result) return message(result.error)
    const { event } = result
    returnTo(event === 'receivedFirst' || event === 'receivedSecond' ? 'journal' : 'quest')
    void save(
      event === 'registered'
        ? {
            ...result.run,
            generation: identity?.history?.length ?? 0,
            bio: bio.trim(),
            session: crypto.randomUUID()
          }
        : result.run,
      (
        {
          registered: 'home',
          foundFirst: 'radio',
          foundSecond: 'post',
          receivedFirst: 'radio',
          receivedSecond: 'post'
        } as const
      )[event]
    )
  }
  const view = !team && page !== 'scan' ? 'register' : page
  const label = (game ? run.reported : phase === 2) ? '✓ Виконано' : finished ? 'Не завершено' : 'Активне'
  const objective = game
    ? run.reported
      ? game.result
      : finished
        ? 'Розслідування закрито.'
        : game.steps[phase]
    : phase === 2
      ? 'Зв’язок відновлено.'
      : phase
        ? 'Зчитайте мітку на посту.'
        : 'Знайдіть рацію в черговій кімнаті. Зчитайте її мітку.'
  const title = game?.title ?? 'Зникла зміна'
  const intro = 'Вступ до гри'
  const radio = game?.mapTitle ?? 'Останній сеанс'
  const photo = game?.audioTitle ?? 'Фото з поста'
  const firstType = game ? 'Карта' : 'Текст · R-07'
  const secondType = game ? 'Аудіо' : 'Зображення · Пост'
  const open = (dest: Page) => {
    returnTo(page)
    if (retired && dest === 'brief' && !run.brief) return
    if (dest === 'brief' && !run.brief) void save({ ...run, brief: true }, dest)
    else go(dest)
  }
  async function reset() {
    try {
      await complete(run)
    } catch {
      message('Не вдалося завершити гру. Перевірте сховище та перезавантажте КПК.')
    }
  }
  function reportChoice(i: number) {
    if (retired) return
    if (!game) return
    const result = submitReport(run, game, answer, i)
    if ('error' in result) return message(result.error)
    void save(result.run, 'quest')
  }
  return {
    syncCharacter,
    retired,
    bio,
    setBio,
    identity,
    objective,
    game,
    library,
    code,
    run,
    answer,
    setAnswer,
    call,
    setCall,
    page,
    back,
    notice,
    offline,
    team,
    phase,
    finished,
    sharing,
    share,
    go,
    read,
    view,
    label,
    title,
    intro,
    radio,
    photo,
    firstType,
    secondType,
    open,
    reset,
    reportChoice
  }
}
export type Pilot = ReturnType<typeof usePilot>
