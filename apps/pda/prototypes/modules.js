// All data and progress in this presentation are synthetic.
const fieldModules = {
  map: ['Мапа', 'M2 5L9 2L15 5L22 2V19L15 22L9 19L2 22ZM9 2V19M15 5V22'],
  radio: [
    'Сигнали',
    'M12 10A2 2 0 1 0 12 14A2 2 0 1 0 12 10M7 7Q2 12 7 17M17 7Q22 12 17 17M4 4Q-4 12 4 20M20 4Q28 12 20 20'
  ],
  replay: ['Анімації', 'M6 3L21 12L6 21Z']
}
function overlay() {
  const d = document.querySelector('.pda'),
    focus = document.activeElement
  const panel = document.createElement('section')
  panel.className = 'modulePanel'
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-modal', 'true')
  panel.setAttribute('aria-labelledby', 'toolTitle')
  const outside = [...d.children, ...document.querySelectorAll('#bar,.rotate,.utility,#route')].filter(
    (el) => !el.inert
  )
  for (const child of outside) child.inert = true
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return
    const buttons = [...panel.querySelectorAll('button')]
    if (e.shiftKey && document.activeElement === buttons[0]) {
      e.preventDefault()
      buttons.at(-1).focus()
    } else if (!e.shiftKey && document.activeElement === buttons.at(-1)) {
      e.preventDefault()
      buttons[0].focus()
    }
  })
  d.append(panel)
  const close = () => {
    panel.remove()
    for (const child of outside) child.inert = false
    const target =
      focus === document.body && !panel.classList.contains('sequence')
        ? d.querySelector('[data-a=modules]')
        : focus
    target?.focus({ preventScroll: true })
  }
  return { panel, close }
}
function showModules() {
  const { panel, close } = overlay()
  const menu = () => {
    panel.innerHTML =
      '<div id="toolTitle">Модулі</div><div class="moduleChoices">' +
      Object.entries(fieldModules)
        .map(
          ([id, [name, path]]) =>
            '<button data-tool="' +
            id +
            '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
            path +
            '"/></svg>' +
            name +
            '<small>' +
            (id === 'replay' ? 'Повтор' : 'Концепт') +
            '</small></button>'
        )
        .join('') +
      '</div><button class="exitTool">До гри</button>'
    panel.querySelector('.exitTool').onclick = close
    panel.querySelectorAll('[data-tool]').forEach((el) => (el.onclick = () => open(el.dataset.tool)))
    panel.querySelector('button').focus({ preventScroll: true })
    panel.onkeydown = (e) => {
      if (e.key === 'Escape') close()
    }
  }
  function open(id) {
    if (id === 'replay') {
      close()
      return runSequence('boot', showModules, true)
    }
    const map = id === 'map'
    const drawing = map
      ? `<defs><pattern id="mesh" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" opacity=".18"/></pattern></defs>
   <rect width="320" height="230" fill="url(#mesh)" stroke="none"/>
   <g opacity=".37">${Array.from({ length: 13 }, (_, i) => '<path transform="translate(0 ' + (i * 19 - 18) + ')" d="M-5 42Q50 -29 124 20T240 5T342 54"/>').join('')}</g>
   <path stroke-width="6" opacity=".65" d="M95 -10Q40 58 105 98T142 242"/>
   <path stroke-dasharray="7 5" stroke-width="3" d="M39 191L106 149L192 152L227 65L292 32"/>
   <path stroke-width="3" d="M166 85h33v26h-33zM209 185h51v24h-51z"/>
   <circle cx="106" cy="149" r="9" fill="currentColor"/><path fill="currentColor" d="M279 70l-8 24 8-5 8 5Z"/>`
      : `<g transform="translate(160 115)"><circle r="101"/><circle r="70" opacity=".55"/><circle r="36"/><path opacity=".45" d="M-115 0H115M0 -115V115"/>
   <g class="sweep"><path fill="currentColor" opacity=".22" d="M0 0V-101A101 101 0 0 1 88 -50Z"/><path stroke-width="3" d="M0 0L88 -50"/></g>
   <circle class="pulse" cx="44" cy="-41" r="6" fill="currentColor"/><circle cx="-66" cy="30" r="5" fill="currentColor"/></g>`
    panel.innerHTML =
      '<div id="toolTitle">' +
      fieldModules[id][0] +
      ' · Концепт</div><svg class="scope" viewBox="0 0 320 230" aria-hidden="true">' +
      drawing +
      '</svg><p>' +
      (map ? 'Умовна схема місцевості. Без GPS.' : 'Bluetooth / Wi-Fi · Імітація без пошуку пристроїв.') +
      '</p><button class="exitTool">До модулів</button>'
    panel.querySelector('button').onclick = menu
    panel.querySelector('button').focus({ preventScroll: true })
    panel.onkeydown = (e) => {
      if (e.key === 'Escape') menu()
    }
  }
  menu()
}
function runSequence(id, done, replay = false) {
  const { panel, close } = overlay()
  const stages = {
    boot: [
      'Запуск термінала',
      'M.A.R.S.',
      '<g class="sweep"><circle r="78" stroke-dasharray="30 6 3 6" stroke-width="5"/><circle r="64" stroke-dasharray="88 12"/></g><path stroke-width="7" d="M-40 23L-22 -24L0 5L22 -24L40 23"/>'
    ],
    transfer: [
      'Отримання пакета',
      'Пакет гри',
      '<path d="M-88 34V65H88V34M-88 -34V-65H88V-34"/>' +
        Array.from(
          { length: 9 },
          (_, i) =>
            '<rect class="packet" style="animation-delay:' +
            -i * 0.1 +
            's" x="' +
            (i * 19 - 82) +
            '" y="-28" width="12" height="56" fill="currentColor"/>'
        ).join('')
    ],
    scan: [
      'Перевірка мітки',
      'QR · R-07',
      '<path stroke-width="5" d="M-68 -36V-68H-36M68 -36V-68H36M-68 36V68H-36M68 36V68H36"/><path stroke-width="10" d="M-42 -42H-16V-16H-42ZM16 -42H42V-16H16ZM-42 16H-16V42H-42ZM14 13H30V28H44M12 44H27"/><path class="beam" stroke-width="5" d="M-86 0H86"/>'
    ]
  }
  if (id === 'issue')
    stages.issue = [
      'Перепустку прийнято',
      teams[s.team].toUpperCase(),
      '<circle class="sweep" r="80" stroke-width="4" stroke-dasharray="32 6 3 6"/><path transform="translate(-60 -60) scale(5)" stroke-width="1.5" d="' +
        factions[faction][9] +
        '"/>'
    ]
  const [label, title, art] = stages[id]
  const duration = replay ? 2100 : id === 'scan' ? 650 : 1100
  panel.classList.add('sequence')
  panel.style.setProperty('--duration', duration + 'ms')
  panel.innerHTML =
    '<div id="toolTitle">' +
    title +
    '</div><svg class="scope" viewBox="-110 -100 220 200" aria-hidden="true">' +
    art +
    '</svg><div role="status">' +
    label +
    ' · Демо<div class="track"></div></div><button class="exitTool">Пропустити</button>'
  const finish = () => {
    clearTimeout(timer)
    if (!panel.isConnected) return
    close()
    const next = { boot: 'transfer', transfer: 'scan' }[id]
    if (replay && next) runSequence(next, done, true)
    else done()
  }
  const timer = setTimeout(finish, duration)
  const skip = panel.querySelector('button')
  skip.onclick = () => {
    replay = false
    finish()
  }
  skip.focus({ preventScroll: true })
  panel.onkeydown = (e) => {
    if (e.key === 'Escape') skip.click()
  }
}
