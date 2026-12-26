import { useLaunch } from './startup'
import { awardMessage } from './Achievements'
import { timedLine } from './eventTime'
import { balance, doseHarm, doseRate } from '../../../packages/game-domain/balance.ts'
import { announced } from '../../../packages/game-domain/items'
import { eligible, zones, zoneLabels } from '../../../packages/game-domain/field'
import { protection, suits } from '../../../packages/game-domain/equipment'
import { simulationKey } from '../infrastructure/progress'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Pilot, Page } from './usePilot'
import { skins } from './identity'
import { portrait } from './PlayerForm'

const routes: Page[] = ['quest', 'scan', 'journal', 'home', 'modules']

type Battery = EventTarget & { level: number }
function usePhoneCharge() {
  const [charge, setCharge] = useState<number | null>(null)
  useLayoutEffect(() => {
    const battery = navigator as Navigator & { getBattery?: () => Promise<Battery> }
    if (!battery.getBattery) return
    let closed = false
    let source: Battery | undefined
    const sync = () => {
      if (source && source.level >= 0 && source.level <= 1) setCharge(Math.round(source.level * 100))
    }
    void battery
      .getBattery()
      .then((value) => {
        if (closed) return
        source = value
        sync()
        source.addEventListener('levelchange', sync)
      })
      .catch(() => {}) // A browser can deny battery access. Omit the reading.
    return () => {
      closed = true
      source?.removeEventListener('levelchange', sync)
    }
  }, [])
  return charge
}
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
  > & {
    view: string
    sectorRoute?: (route: string) => void
    focus?: number[] | undefined
    mapData?: unknown
    training?: boolean
    service?: boolean
    authority?: boolean
    connected?: boolean
    zone?: string
  }
  children: ReactNode
  onFailure: () => void
}) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [simulation, setSimulation] = useState(false)
  const [panel, setPanel] = useState<HTMLElement | null>(null)
  useLaunch(panel?.ownerDocument)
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
  }, [simulation, onFailure, pilot.run.team])
  const { run, go, code, view, objective } = pilot
  const phoneCharge = usePhoneCharge()
  const previousAwards = useRef(run.field?.unseen ?? [])
  useLayoutEffect(() => {
    if (!panel || !run.field) return
    const added = run.field.unseen.filter((id) => !previousAwards.current.includes(id))
    previousAwards.current = run.field.unseen
    if (!added[0] || run.field.dead) return
    const detail = awardMessage(added[0]) + (added.length > 1 ? ' · ще ' + (added.length - 1) : '')
    panel.ownerDocument.dispatchEvent(new CustomEvent('pilot-award', { detail }))
  }, [panel, run.field])
  useLayoutEffect(() => {
    const el = frame.current!
    function navigate(event: Event) {
      const route = (event as CustomEvent<unknown>).detail
      if (typeof route !== 'string') return
      if (pilot.sectorRoute) return pilot.sectorRoute(route)
      if (route === 'library') return pilot.library()
      if (route === 'simulation' || route === 'home') {
        if (simulation !== (route === 'simulation')) setPanel(null)
        setSimulation(route === 'simulation')
        go('home')
      } else {
        const page = routes.find((name) => name === route)
        if (page) go(page)
      }
    }
    el.addEventListener('pilot-route', navigate)
    el.addEventListener('pilot-character', pilot.syncCharacter)
    return () => {
      el.removeEventListener('pilot-route', navigate)
      el.removeEventListener('pilot-character', pilot.syncCharacter)
    }
  }, [go, pilot, simulation])
  useLayoutEffect(() => {
    if (panel && pilot.focus)
      frame.current?.dispatchEvent(new CustomEvent('focus-pin', { detail: pilot.focus }))
  }, [panel, pilot.focus])
  const discoveries = []
  if (run.phase >= 2 || run.receivedSecond)
    discoveries.push({
      t: pilot.photo,
      detail: run.field || run.phase >= 2 ? pilot.secondType : 'Від гравця'
    })
  if (run.phase || run.receivedFirst)
    discoveries.push({ t: pilot.radio, detail: run.field || run.phase ? pilot.firstType : 'Від гравця' })
  return (
    <>
      <iframe
        key={String(simulation) + (run.field ? run.team : '')}
        data-mode={simulation ? 'simulation' : 'game'}
        ref={frame}
        title="КПК"
        src="/field/index.html"
        allow="camera; geolocation; accelerometer; gyroscope; magnetometer"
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
        data-sector={
          run.field
            ? JSON.stringify({
                hp: Math.round(run.field.hp),
                clock: Math.floor(run.field.time / 60) * 60,
                rad: Math.round(run.field.rad),
                zone: run.field.zone === 'clear' ? '' : pilot.zone,
                fieldZone: run.field.zone,
                phoneCharge,
                lowHealth: run.field.hp < 25,
                drinkLeft: Math.max(0, run.field.vodkaUntil - run.field.time),
                scienceLeft: Math.max(0, run.field.sciUntil - run.field.time),
                homeBase: eligible(run.team, run.field.zone),
                revivalBases: zones
                  .filter((z) => eligible(run.team, z))
                  .map((z) => zoneLabels[z])
                  .join(' / '),
                fieldDose: doseRate(run.field.zone),
                emissionRate: balance.emission.dosePerMinute,
                fieldHarm: +doseHarm(run.field).toFixed(2),
                mapData: pilot.mapData,
                training: pilot.training,
                service: pilot.service,
                authority: pilot.authority,
                fieldLeader: !!(run.field.leader || run.field.deputy),
                fieldTrader: !!run.field.trader,
                sensor: !!pilot.connected,
                sensorRules: true,
                newAwards: run.field.unseen.length,
                recent: run.field.history.slice(0, 3).map(timedLine),
                impacts: run.field.activity
                  .filter((e) => ['hp', 'dose', 'medicine', 'death', 'gear'].includes(e.source))
                  .slice(0, 2)
                  .map((e) => timedLine(e.line)),
                suit: Math.round(protection(run.field).anomaly),
                gearName: run.field.suit ? suits[run.field.suit.kind].name : 'Без костюма',
                gearDurability: run.field.suit ? Math.floor(run.field.suit.dur) : null,
                resistance: protection(run.field),
                reserve: run.field.reserve,
                immune: run.field.immune,
                safe: run.field.zone === 'shelter' || run.field.zone.startsWith('base') || run.field.immune,
                storm: !announced(run.field) ? 0 : Math.max(0, run.field.storm - run.field.duration),
                active: run.field.storm <= run.field.duration ? run.field.storm : 0,
                id: run.field.id,
                name: run.call,
                bio: run.bio,
                photo: portrait(run.field.profile),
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
