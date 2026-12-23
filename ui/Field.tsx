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
  pilot: Pilot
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
      if (route === 'library') return pilot.library()
      if (route === 'simulation' || route === 'home') {
        if (simulation !== (route === 'simulation')) setPanel(null)
        setSimulation(route === 'simulation')
        go('home')
      } else if (routes.includes(route)) go(route)
    }
    el.addEventListener('pilot-route', navigate)
    return () => el.removeEventListener('pilot-route', navigate)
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
        data-team={skins[run.team]}
        data-call={run.call}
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
