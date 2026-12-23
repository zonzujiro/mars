import { simulationKey } from '../infrastructure/progress'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Pilot, Page } from './usePilot'
import { skins } from './identity'

const routes: Page[] = ['quest', 'scan', 'journal', 'home', 'modules']
export function Field({
  pilot,
  children,
  onFailure
}: {
  pilot: Pick<
    Pilot,
    | 'run'
    | 'go'
    | 'code'
    | 'objective'
    | 'library'
    | 'syncCharacter'
    | 'identity'
    | 'photo'
    | 'radio'
    | 'firstType'
    | 'secondType'
    | 'retired'
  > & { view: string; sectorRoute?: (route: string) => void; zone?: string }
  children: ReactNode
  onFailure: () => void
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [simulation, setSimulation] = useState(false)
  const [panel, setPanel] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const el = frame.current!
    function check() {
      if (el.contentDocument?.URL === 'about:blank') return
      const target = el.contentDocument?.querySelector<HTMLElement>('#pilotPanel[data-ready=true]')
      clearTimeout(timeout)
      if (target) setPanel(target)
      else onFailure()
    }
    const timeout = window.setTimeout(onFailure, 15000)
    el.addEventListener('pilot-ready', check)
    el.addEventListener('load', check)
    return () => {
      clearTimeout(timeout)
      el.removeEventListener('pilot-ready', check)
      el.removeEventListener('load', check)
    }
  }, [simulation, onFailure])
  const { run, go, code, view, objective } = pilot
  useLayoutEffect(() => {
    const el = frame.current!
    function navigate(event: Event) {
      const route = (event as CustomEvent).detail
      if (pilot.sectorRoute) return pilot.sectorRoute(route)
      if (route === 'library') return pilot.library()
      if (route === 'simulation' || route === 'home') {
        if (simulation !== (route === 'simulation')) setPanel(null)
        setSimulation(route === 'simulation')
        go('home')
      } else if (routes.includes(route)) go(route)
    }
    el.addEventListener('pilot-route', navigate)
    el.addEventListener('pilot-character', pilot.syncCharacter)
    return () => {
      el.removeEventListener('pilot-route', navigate)
      el.removeEventListener('pilot-character', pilot.syncCharacter)
    }
  }, [go, pilot, simulation])
  const discoveries = []
  if (run.phase >= 2 || run.receivedSecond)
    discoveries.push({ t: pilot.photo, detail: run.phase >= 2 ? pilot.secondType : 'Від гравця' })
  if (run.phase || run.receivedFirst)
    discoveries.push({ t: pilot.radio, detail: run.phase ? pilot.firstType : 'Від гравця' })
  return (
    <>
      <iframe
        key={String(simulation)}
        data-mode={simulation ? 'simulation' : 'game'}
        ref={frame}
        title="КПК"
        src="/field/index.html"
        allow="camera; geolocation"
        style={{
          visibility: panel ? 'visible' : 'hidden',
          position: 'fixed',
          inset: 0,
          width: '100%',
          height: '100%',
          border: 0
        }}
        data-storage-key={simulationKey(code, run.session, simulation)}
        data-team={['duty', 'will', 'msop'].includes(skins[run.team]) ? 'free' : skins[run.team]}
        data-sector={
          run.field
            ? JSON.stringify({
                hp: run.field.hp,
                rad: run.field.rad,
                zone: run.field.zone === 'clear' ? '' : pilot.zone,
                fieldZone: run.field.zone,
                safe: run.field.safe,
                storm: run.field.storm > 900 ? 0 : Math.max(0, run.field.storm - 600),
                active: run.field.storm <= 600 ? run.field.storm : 0,
                name: run.call,
                bio: run.bio,
                photo: run.field.profile.photo,
                cash: run.field.balance,
                teamName: run.team > 4 ? ['Долг', 'Воля', 'МСОП'][run.team - 5] : undefined,
                dead: !!run.field.dead
              })
            : undefined
        }
        data-retired={String(!simulation && pilot.retired)}
        data-call={run.call}
        data-bio={run.bio ?? ''}
        data-survivor={simulation ? '' : JSON.stringify(pilot.identity)}
        data-discoveries={JSON.stringify(discoveries)}
        data-code={code}
        data-objective={objective}
        data-page={view}
      />
      {panel &&
        view !== 'home' &&
        createPortal(
          <div className="pilotPage" data-view={view} key={view}>
            {children}
          </div>,
          panel
        )}
    </>
  )
}
