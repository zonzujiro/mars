import { teams } from '../../../packages/game-domain/field'
export const factions = ['М.А.Р.С.', ...teams.slice(1)]
export const skins = ['neutral', 'ghost', 'chem', 'free', 'bandit', 'duty', 'will', 'msop']
export const orders = ['', 'Накази', 'Завдання', 'Завдання', 'Муткі']
export const emblems = [
  '',
  'M3 20V10L8 4H16L21 10V20L17 17L13 20L9 17L5 20Z M7 10L10 12 M17 10L14 12',
  'M8 3H16M10 3V10L3 20H21L14 10V3M7 15H17M11 17H13',
  'M5 21H19M8 21L10 10H14L16 21M8 10H16V6L12 3L8 6ZM2 5L6 7M22 5L18 7M2 11L6 9M22 11L18 9',
  'M3 5L21 19M21 5L3 19M4 9V4H9M15 4H20V9M4 15V20H9M15 20H20V15'
]
emblems.push(
  'M12 2L21 6V13L12 22L3 13V6Z M12 6V17M7 11H17',
  'M2 6L12 20L22 6L12 12Z',
  'M3 4H21V19H3Z M7 8H17M7 12H17M7 16H17'
)
export const icons = {
  tasks: 'M8 5H4V22H20V5H16M8 3H16V7H8ZM8 14L11 17L16 11',
  scan: 'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15M2 12H22',
  journal: 'M2 5H10L13 8H22V21H2ZM2 9H22',
  modules: 'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
  text: 'M4 2H15L20 7V22H4ZM8 11H16M8 15H16M8 19H13',
  photo: 'M3 3H21V21H3ZM3 17L9 10L14 15L17 12L21 16'
}
export function icon(path: string = '') {
  return (
    <svg
      aria-hidden="true"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d={path} />
    </svg>
  )
}
