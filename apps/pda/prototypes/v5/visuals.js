import { immutable } from './session.js'
// Stable v5 rendering primitives shared by the playground and installed PDA.
const factions = {
  ghost: [
    'Привид',
    'Адмінка',
    'Група «Альфа»',
    'Накази',
    'Зведення',
    'Наказ',
    'Перевірити зв’язок із постом',
    'Пост не відповідає. Знайдіть рацію в черговій кімнаті й перевірте останній сеанс.',
    '#384d3c',
    'M3 20V10L8 4H16L21 10V20L17 17L13 20L9 17L5 20Z M7 10L10 12 M17 10L14 12'
  ],
  chem: [
    'Х.І.М.І.К.',
    'Цитадель',
    'Реєстр обладнання',
    'Завдання',
    'Реєстр',
    'Протокол',
    'Відновити запис зміни',
    'У журналі бракує останнього сеансу. Перевірте рацію в черговій кімнаті.',
    '#4d4934',
    'M8 3H16M10 3V10L3 20H21L14 10V3M7 15H17M11 17H13'
  ],
  bandit: [
    'Бандити',
    'Околиці',
    'Бар Лиса',
    'Муткі',
    'Схованка',
    'Справа',
    'Куди поділася зміна?',
    'У барі кажуть, пост замовк посеред розмови. Глянь, що залишилось у рації в черговій кімнаті.',
    '#66382f',
    'M3 5L21 19M21 5L3 19M4 9V4H9M15 4H20V9M4 15V20H9M15 20H20V15'
  ],
  free: [
    'Вільні',
    'Маяк',
    'Польові нотатки',
    'Завдання',
    'Щоденник',
    'Спостереження',
    'Що сталося на посту?',
    'З Маяка чули уривок передачі. Для експедиції варто звірити його із записом рації в черговій кімнаті.',
    '#4d685e',
    'M5 21H19M8 21L10 10H14L16 21M8 10H16V6L12 3L8 6ZM2 5L6 7M22 5L18 7M2 11L6 9M22 11L18 9'
  ]
}
// Additional sector identities use the registration marks. No workshop quest text.
for (const [key, name, paint, mark] of [
  ['duty', 'Долг', '#984d45', 'M12 2L21 6V13L12 22L3 13V6Z M12 6V17M7 11H17'],
  ['will', 'Воля', '#69945b', 'M2 6L12 20L22 6L12 12Z'],
  ['msop', 'МСОП', '#577790', 'M3 4H21V19H3Z M7 8H17M7 12H17M7 16H17']
])
  factions[key] = [name, name, 'Завдання', 'Завдання', 'Журнал', '', '', '', paint, mark]
const paths = [
  'M2 12h5l3-8 4 16 3-8h5',
  'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15M15 6v15',
  'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M3 12h18',
  'M5 3h15v18H5zM9 3v18M12 8h5M12 12h5',
  'M4 6h16M4 12h16M4 18h16'
]
const icon = (d) =>
  '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="' +
  d +
  '"/></svg>'
const symbols = {
  base: 'M3 10l9-7 9 7v11H3zM9 21v-7h6v7',
  shelter: 'M2 18h20M3 18v-4a9 9 0 0 1 18 0v4M9 18v-6h6v6',
  trade: 'M5 8h14l2 13H3zM8 9V6a4 4 0 0 1 8 0v3',
  quest: 'M6 22V3M6 4Q10 1 14 4T21 4V14Q18 17 14 14T6 14',
  pack: 'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 4l9 5',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  heart: 'M12 21L3 12C-2 5 7 0 12 6C17 0 26 5 21 12Z',
  dose: 'M2 12A10 10 0 0 1 7 3.34L10 8.54A4 4 0 0 0 8 12ZM17 3.34A10 10 0 0 1 22 12H16A4 4 0 0 0 14 8.54ZM17 20.66A10 10 0 0 1 7 20.66L10 15.46A4 4 0 0 0 14 15.46ZM11 12h2',
  suit: 'M4 5l8-3 8 3v7q0 6-8 10-8-4-8-10z',
  sound: 'M3 9v6m4-9v12m5-16v20m5-15v10m4-8v6',
  photo: 'M3 5h18v14H3zM3 17l6-6 4 4 3-3 5 5M15 8h2',
  keys: 'M2 5h20v14H2zM5 9h2m2 0h2m2 0h2m2 0h2M6 12h2m2 0h2m2 0h2M8 15h8'
}
Object.assign(symbols, {
  wallet: 'M3 7l15-4v4M3 7h18v14H3zM21 12h-7v5h7M17 14h1',
  swap: 'M3 7h17l-4-4M21 17H4l4 4',
  send: 'M2 10L22 2l-8 20-3-9zM11 13L22 2',
  badge: 'M7 14l-2 8 7-4 7 4-2-8M12 2a7 7 0 1 0 .1 0z',
  settings: 'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h4m4 0h10M8 4h4v4H8zM14 10h4v4h-4zM7 16h4v4H7z',
  time: 'M12 2a10 10 0 1 0 .1 0M12 6v6l4 3',
  graph: 'M4 21v-7h3v7zM11 21V4h3v17zM18 21V9h3v12z',
  moon: 'M20 15A9 9 0 0 1 9 3a9.5 9.5 0 1 0 11 12Z',
  helmet: 'M3 15v-2a9 9 0 0 1 18 0v2H3M6 15v4l5 3h2l5-3v-4M10 4v5m4-5v5',
  drop: 'M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2z',
  person: 'M12 3a4 4 0 1 0 .1 0M4 21v-2a8 6 0 0 1 16 0v2Z',
  lost: 'M4 4l16 16M7 17l10-10-5-5v20l5-5M6 7l3 3',
  check: 'M4 12l5 5L20 6',
  close: 'M5 5l14 14M19 5L5 19',
  play: 'M6 3l14 9-14 9z',
  pause: 'M7 4v16M17 4v16',
  star: 'M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z'
})
function terrainTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 1400
  const g = canvas.getContext('2d')
  g.scale(1.2, 1.4)
  let seed = 704
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const { sin, cos } = Math
  const relief = (x, y) =>
    sin(0.017 * x + cos(y * 0.009) * 2) +
    1.3 * sin(0.012 * y + sin(x * 0.013)) +
    0.35 * cos(0.022 * x + 0.033 * y) +
    0.12 * sin(0.05 * x + 0.044 * y)
  for (let y = 0; y < 1000; y += 2)
    for (let x = 0; x < 1000; x += 2) {
      const z = relief(x, y),
        slope = relief(x + 4, y + 3) - z
      const a = Math.floor(7 * z + random() * 10 + slope * 82)
      g.fillStyle = 'rgb(' + (49 + a) + ',' + (64 + a) + ',' + (54 + a) + ')'
      g.fillRect(x, y, 2, 2)
      if (Math.floor(z * 4) !== Math.floor(relief(x + 2, y + 2) * 4)) {
        g.fillStyle = '#d8dc9a38'
        g.fillRect(x, y, 2, 2)
      }
    }
  for (let i = 0; i < 9500; i++) {
    const x = random() * 1000,
      y = random() * 1000
    if (relief(x, y) > 0.6) continue
    g.fillStyle = random() > 0.5 ? '#0a251d66' : '#12271c88'
    g.beginPath()
    g.arc(x, y, random() * 6 + 1, 0, 7)
    g.fill()
  }
  function line(d, w, color, dash = []) {
    g.strokeStyle = color
    g.lineWidth = w
    g.setLineDash(dash)
    g.stroke(new Path2D(d))
  }
  const river = 'M420 -20C460 100 300 220 550 280S740 390 641 452S602 560 762 540S930 648 1030 618'
  line(river, 34, '#9fb0a650')
  line(river, 29, '#18353e')
  line(river, 19, '#284e5a')
  for (const d of [
    'M-5 150L178 240 219 315 392 368 500 460 489 676 454 841 502 1005',
    'M-5 883L188 780 302 729 490 676 673 642 790 810 1020 892',
    'M748 -5L740 190 690 330 624 415 500 460 321 603 188 780',
    'M742 190L918 205 1005 340',
    'M624 415L824 482 992 421'
  ]) {
    line(d, 13, '#212823')
    line(d, 8, '#8b886f')
    line(d, 2, '#c2be95', [10, 6])
  }
  line(
    'M0 470L238 460 410 170 740 190M679 640L773 720 920 727M489 676L324 603M454 841L790 810',
    3,
    '#c2af80',
    [9, 7]
  )
  for (const [x, y] of [
    [170, 240],
    [740, 190],
    [188, 780],
    [790, 810],
    [490, 460],
    [680, 640],
    [340, 375]
  ]) {
    g.save()
    g.translate(x, y)
    g.rotate(random() - 0.5)
    for (let i = 0; i < 20; i++) {
      const a = random() * 132 - 66,
        b = random() * 110 - 55,
        w = random() * 23 + 8
      g.fillStyle = '#182121'
      g.fillRect(a - 3, b + 3, w + 4, 14)
      g.fillStyle = '#96988c'
      g.fillRect(a, b, w, 10)
    }
    g.restore()
  }
  for (let i = 0; i <= 1000; i += 100) line('M' + i + ' 0v1000M0 ' + i + 'h1000', 1.5, '#d6e9da32')
  return canvas.toDataURL('image/jpeg', 0.92)
}
immutable({ factions, paths, symbols })
export { factions, paths, icon, symbols, terrainTexture }
