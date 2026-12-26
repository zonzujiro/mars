import { useLaunch } from './startup'
import type { ReactNode } from 'react'
import { icon, emblems, skins, factions } from './identity'

type Props = {
  view: string
  team?: number
  call?: string
  status?: ReactNode
  dock?: ReactNode
  children: ReactNode
}

// The host shell is independent of field startup. Its page components and
// panel styles are also used in the active instrument's portal.
export function Instrument({ view, team = 0, call, status, dock, children }: Props) {
  useLaunch(view === 'loading' ? undefined : document)
  return (
    <main className="instrument" data-skin={skins[team]} data-view={view}>
      <div className="housing">
        <div className="glassV5">
          <header className="instrumentBar">
            {team ? (
              <>
                {icon(emblems[team])}
                <strong>{factions[team]}</strong>
                <span className="pilotName">{call}</span>
              </>
            ) : (
              <>
                <svg
                  viewBox="0 0 36 36"
                  width="32"
                  height="32"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  aria-hidden="true"
                >
                  <path d="M18 2 33 10.5v15L18 34 3 25.5v-15Z" />
                  <path d="M10 24V13l8 8 8-8v11M15 11l3 3 3-3" />
                </svg>
                <strong>M.A.R.S.</strong>
              </>
            )}
            <span className="deviceStatus">{status ?? 'КПК / 05'}</span>
          </header>
          <div className="pilotPage" key={view}>
            {children}
          </div>
          {dock}
        </div>
      </div>
    </main>
  )
}
