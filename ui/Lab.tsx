import { useEffect, useRef, useState } from 'react'
import type { Game } from '../packages/files'
import type { FieldState } from '../domain/field'
import { Instrument } from './Instrument'

type Props = {game:Game; source:FieldState; offline:string; exit:()=>void}
export function Lab({game, source, offline, exit}:Props) {
  const authority = useRef(game.field?.authority)
  useEffect(() => {
    if (!authority.current || authority.current !== game.field?.authority) exit()
    window.addEventListener('pagehide',exit)
    return () => window.removeEventListener('pagehide',exit)
  },[exit,game.field?.authority])
  return <Instrument view="lab" team={source.faction} call="Симуляція" status="ТЕСТ"
    dock={<button onClick={exit}>Вийти й повернутися до гри</button>}>
    <h1>Симулятор</h1>
  </Instrument>
}
