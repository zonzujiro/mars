// Synthetic sector, drawn once. Coordinates are schematic, never a GPS fix.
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
const glyph = (name) => icon(symbols[name])
const control = (a, label, html, cls = '') =>
  '<button type="button" class="' +
  cls +
  '" data-a="' +
  a +
  '" aria-label="' +
  esc(label) +
  '" title="' +
  esc(label) +
  '">' +
  html +
  '</button>'
let orderIndex = 0,
  pointId = '',
  sealIndex = 0,
  zoom = 1,
  offset = [0, 0],
  mapTexture
const mapLayers = ['Усі', 'Бази', 'Укриття', 'Торговці', 'Завдання']
function points() {
  const places = [
    ['Адмінка', 17, 24, 1],
    ['Цитадель', 74, 19, 1],
    ['Околиці', 18, 78, 1],
    ['Маяк', 79, 81, 1],
    ['Бункер', 49, 46, 2],
    ['Торговець', 68, 64, 3]
  ]
  const targets = [
    [
      ['Пост', 29, 40],
      ['Схованка', 32, 60],
      ['Торговець', 68, 64]
    ],
    [
      ['Міст', 69, 33],
      ['Кар’єр', 41, 17],
      ['Вежа', 45, 84],
      ['Хіміки', 82, 48]
    ]
  ]
  for (const i of quests.keys()) {
    const t =
      i < 2 ? targets[i][s.progress[i]] : s.progress[i] >= 0 && !done(i) ? extraOrders[i - 2][4] : null
    if (t) places.push([...t, 4, i])
  }
  return places.filter((p, i) => {
    if (s.dead) return i < 4 && (s.team === 'free' || teams[i] === s.team)
    if (filter === 'Усі') return i !== 5 || s.progress[0] !== 2
    return mapLayers[p[3]] === filter || (filter === 'Укриття' && p[3] === 1)
  })
}
function terrainTexture() {
  if (mapTexture) return mapTexture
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
  return (mapTexture = canvas.toDataURL('image/jpeg', 0.92))
}
function marker(p) {
  const [label, x, y, type, index] = p,
    tracked = index === s.track
  const sym = ['', 'base', 'shelter', 'trade', 'quest'][type]
  return (
    '<button class="pin ' +
    (tracked ? 'tracked' : '') +
    '" data-a="point:' +
    label +
    '" style="left:' +
    x +
    '%;top:' +
    y +
    '%" aria-label="' +
    label +
    '">' +
    glyph(sym) +
    '<span>' +
    label +
    '</span></button>'
  )
}
function mapView() {
  const ps = points()
  return (
    '<div class="terrain"><div class="plane">' +
    list(ps, marker) +
    '</div>' +
    '<div class="legend">07　/　' +
    (s.dead ? 'Бази' : filter) +
    ' · без GPS</div>' +
    (s.dead ? '' : control('sheet:layers', 'Шари мапи', glyph('layers'), 'layers')) +
    '<div class="zoom">' +
    control('zoom:1', 'Збільшити', '+') +
    control('zoom:-1', 'Зменшити', '−') +
    '</div>' +
    (!ps.length ? '<span class="nothing">Немає активних точок</span>' : '') +
    '</div>'
  )
}
function layerList() {
  return (
    '<h2>Шари мапи</h2>' + list(mapLayers, (t) => btn('filter:' + t, row(t, t === filter ? '✓' : ''), 'wide'))
  )
}
function pointDetails() {
  const p = points().find((p) => p[0] === pointId)
  if (!p) return 'Точка недоступна'
  return (
    '<small>' +
    mapLayers[p[3]] +
    '</small><h2>' +
    p[0] +
    '</h2>' +
    (p[3] === 4
      ? quest(p[4])
      : p[3] === 3
        ? btn('go:Гроші', 'До торговця', 'primary')
        : '<p>Захист від викиду' +
          (p[3] === 1 && (s.team === 'free' || p[0] === factions[s.team][1]) ? ' · місце відродження' : '') +
          '</p>')
  )
}
function instrument() {
  const gauge = (label, n, symbol) => {
    if (['chem', 'free', 'bandit'].includes(faction)) {
      const scale =
        faction === 'free'
          ? '<svg viewBox="0 0 160 66"><path d="M11.6 51.5A79 79 0 0 1 148.4 51.5" fill="none" stroke="currentColor" stroke-width="2"/>' +
            Array.from(
              { length: 21 },
              (_, i) =>
                '<path transform="rotate(' +
                (i * 6 - 60) +
                ' 80 91)" d="M80 12v' +
                (i % 5 ? 5 : 11) +
                '" stroke="currentColor"/>'
            ).join('') +
            '<path d="M76 65L80 7L84 65" transform="rotate(' +
            (n * 1.2 - 60) +
            ' 80 91)" fill="var(--dial)"/></svg>'
          : '<i style="--level:' + n + '%"></i>'
      return control(
        'sheet:health',
        label + ' ' + reading(label, n),
        '<span>' + label + '</span><b>' + reading(label, n) + '</b>' + scale,
        'gauge scale ' + symbol
      )
    }
    const rays = Array.from(
      { length: 41 },
      (_, i) => '<path transform="rotate(' + (i * 6 - 120) + ' 80 80)" d="M80 4v' + (i % 5 ? 4 : 8) + '"/>'
    ).join('')
    return control(
      'sheet:health',
      label + ' ' + reading(label, n),
      '<svg viewBox="0 0 160 143"><g stroke="currentColor" opacity=".55" stroke-width="1.4">' +
        rays +
        '</g><g fill="none" stroke-width="8" stroke-linecap="round"><path d="M26.31 111A62 62 0 1 1 133.69 111" stroke="currentColor" opacity=".13"/><path d="M26.31 111A62 62 0 1 1 133.69 111" pathLength="100" stroke="var(--dial)" stroke-dasharray="' +
        n +
        ' 100"/></g><text x="80" y="94">' +
        reading(label, n) +
        '</text><text x="80" y="132" class="unit">' +
        label +
        '</text></svg>' +
        glyph(symbol),
      'gauge ' + symbol
    )
  }
  return '<div class="meters">' + gauge('Здоров’я', s.hp, 'heart') + gauge('Доза', s.rad, 'dose') + '</div>'
}
function consoleView(place) {
  const m = mission()
  return (
    '<div class="signal">' +
    glyph('sound') +
    place +
    '</div>' +
    actions() +
    (m.active
      ? '<div class="target">' +
        art(faction, questArt(m.i)) +
        btn(
          'sheet:task',
          '<small>' + m.title + ' · ' + m.stage + '</small><strong>' + m.step + '</strong>',
          'objective'
        ) +
        control('route:' + m.i, 'Показати на мапі', glyph('quest'), 'direction') +
        '</div>' +
        (playground ? questPager() : '')
      : task()) +
    '<div class="tools">' +
    btn('go:Спорядження', glyph('suit') + '<span>' + suits[s.suit] + ' · ' + s.suit * 10 + '%</span>') +
    btn('sheet:radio', glyph('sound') + '<span>Радіоефір</span>') +
    '</div>'
  )
}
function logbook() {
  const names = ['Завдання', 'Знахідки', 'Нотатки', 'Події']
  const strip =
    '<div class="chapters">' +
    list(names, (t) => btn('section:' + t, t, t === section ? 'selected' : '')) +
    '</div>'
  const entries = list([s.track, ...Array.from(quests.keys()).filter((i) => i !== s.track)], (i) => {
    const q = quests[i],
      p = s.progress[i],
      n = q.length - 3
    const img = art(faction, questArt(i))
    if (quests.length > 3 && i !== s.track) {
      const active = p >= 0 && !done(i)
      return (
        '<div class="briefOrder">' +
        btn(
          'order:' + i,
          img +
            '<span><small>' +
            (active ? 'Активне · ' + (p + 1) + ' / ' + n : done(i) ? 'Завершено' : 'Доступно') +
            '</small><strong>' +
            q[0] +
            '</strong></span>',
          'briefTitle'
        ) +
        (active ? control('route:' + i, 'На мапі · ' + q[0], icon(paths[1]), 'briefMap') : '') +
        '</div>'
      )
    }
    return (
      btn(
        'order:' + i,
        img +
          '<span class="coverTitle"><small>' +
          (done(i) ? 'Завершено' : p < 0 ? 'Доступно' : s.track === i ? 'Відстежується' : 'Активне') +
          ' · ' +
          q[1] +
          '</small><strong>' +
          q[0] +
          '</strong></span>' +
          '<span class="steps">' +
          Array.from(
            { length: n },
            (_, k) => '<i class="' + (k < p ? 'filled' : k === p ? 'currentStep' : '') + '"></i>'
          ).join('') +
          '</span>',
        'cover'
      ) +
      (p < 0 || done(i)
        ? ''
        : btn('route:' + i, '<span>' + q[p + 3] + '</span>' + icon(paths[1]), 'destination'))
    )
  })
  return (
    strip +
    (section === 'Завдання'
      ? '<div class="folio">' + entries + '</div>'
      : section === 'Знахідки'
        ? evidencePage()
        : section === 'Події'
          ? timeline()
          : '<label>Нотатка<textarea id="note" maxlength="180">' +
            esc(draft) +
            '</textarea></label>' +
            btn('note', 'Зберегти', 'primary') +
            list(s.notes, (n) => card(esc(n))))
  )
}
function viewfinder() {
  const keys = Object.keys(seals),
    k = keys[sealIndex]
  return (
    '<div class="scanbody"><div class="lens">' +
    art(faction) +
    '<span>ДЕМО · ' +
    (sealIndex + 1) +
    ' / ' +
    keys.length +
    '</span>' +
    '<div class="frame"><svg viewBox="-4 -4 29 29" aria-label="QR ' +
    k +
    '"><path fill="#171815" d="' +
    seals[k] +
    '"/></svg><i></i></div></div>' +
    '<div class="roll">' +
    control('roll:-1', 'Попередня мітка', '‹') +
    '<strong>' +
    (items[k]?.[0] || evidence[sealIndex - 6]) +
    '</strong>' +
    control('roll:1', 'Наступна мітка', '›') +
    '</div>' +
    '<div class="shutter">' +
    control('sheet:type', 'Ввести код', glyph('keys')) +
    control('capture', 'Зчитати демо-мітку', icon(paths[2])) +
    control('photoQR', 'Зчитати QR з фото', glyph('photo')) +
    '</div></div>'
  )
}
function acceptQR(k) {
  if (page !== 'Сканер' || mode !== 'play' || surface || sheet || code) return
  if (Object.hasOwn(items, k)) {
    act('scan', k)
    render()
    return
  }
  if (k === 'FIELD1' || k === 'FIELD2') {
    s.received = [...new Set([...(s.received || []), Number(k.at(-1)) - 1])]
    go('Журнал')
    section = 'Знахідки'
    render()
    return
  }
  flash('Ця мітка недоступна в демогрі')
}
$('#qrPhoto').onchange = async (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  try {
    const bitmap = await createImageBitmap(file),
      canvas = document.createElement('canvas')
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    canvas.width = bitmap.width * scale
    canvas.height = bitmap.height * scale
    const ctx = canvas.getContext('2d')
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const match = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)
    if (!match) throw Error()
    acceptQR(match.data.trim().toUpperCase())
  } catch {
    flash('Не вдалося зчитати QR. Введіть код вручну.')
  }
}
function resetZoom() {
  zoom = 1
  offset = [0, 0]
  drag = null
  ignoreUntil = 0
}
function transformPlane() {
  const el = $('.plane')
  if (!el) return
  offset = offset.map((v, i) => {
    const max = ((i ? el.clientHeight : el.clientWidth) * (zoom - 1)) / 2
    return Math.max(-max, Math.min(max, v))
  })
  el.style.transform = 'translate(' + offset[0] + 'px,' + offset[1] + 'px) scale(' + zoom + ')'
  el.style.setProperty('--counter', 1 / zoom)
}
let drag,
  ignoreUntil = 0
function paintVisuals() {
  const host = $('article')
  host.classList.toggle('recovering', mode === 'dead')
  host.classList.toggle('atlas', mode === 'play' && page === 'Мапа')
  if (!mapTexture && s.name) $('#phone').style.setProperty('--terrain', 'url(' + terrainTexture() + ')')
  transformPlane()
}
function visualAction(a, v) {
  if (a === 'zoom') {
    zoom = Math.max(1, Math.min(3, zoom + Number(v) * 0.5))
    transformPlane()
    return true
  }
  if (a === 'filter') {
    filter = v
    resetZoom()
    sheet = ''
    return true
  }
  if (a === 'point') {
    if (performance.now() < ignoreUntil || s.dead) return true
    pointId = v
    sheet = 'point'
    expanded = false
    $('#drawer').scrollTop = 0
    return true
  }
  if (a === 'order') {
    orderIndex = Number(v)
    sheet = 'order'
    expanded = false
    $('#drawer').scrollTop = 0
    return true
  }
  if (a === 'roll') {
    const n = Object.keys(seals).length
    sealIndex = (sealIndex + Number(v) + n) % n
    return true
  }
  if (a === 'capture') {
    acceptQR(Object.keys(seals)[sealIndex])
    return true
  }
  if (a === 'photoQR') {
    $('#qrPhoto').click()
    return true
  }
  if (a === 'route' || a === 'shelter') resetZoom()
  return false
}
rigView.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.plane,.lens')
  if (!el) return
  drag = { el, x: e.clientX, y: e.clientY, offset: [...offset], target: e.target }
})
rigView.addEventListener('pointermove', (e) => {
  if ((playground && pinching) || !drag || !drag.el.matches('.plane')) return
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y
  if (Math.hypot(dx, dy) < 6) return
  drag.target.setPointerCapture(e.pointerId)
  ignoreUntil = performance.now() + 250
  if (zoom === 1) zoom = 1.5
  offset = [drag.offset[0] + dx, drag.offset[1] + dy]
  transformPlane()
})
window.addEventListener('pointerup', (e) => {
  if (drag?.el.matches('.lens') && Math.abs(e.clientX - drag.x) > 45) {
    visualAction('roll', e.clientX < drag.x ? 1 : -1)
    render()
  }
  drag = null
})
window.addEventListener('pointercancel', () => (drag = null))
window.addEventListener('resize', transformPlane)
