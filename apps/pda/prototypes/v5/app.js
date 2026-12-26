import { bindStorage } from './storage.js'
import { bindWarningRow } from './render.js'
import '@fontsource-variable/oswald'
import '@fontsource-variable/roboto-condensed'
import './style.css'
import './field.css'
import '@fontsource-variable/exo-2'
import './stalker.css'
import './instrument.css'
import './panel.css'
import './field-details.css'
import './readouts.css'
import './tactical.css'
import './dashboard.css'
import './workbench.css'
import './scenes.css'
import './market.css'
import './spacing.css'
import './revival.css'
import './legacy.css'
import './surfaces.css'
import '@fontsource-variable/roboto'
import './awareness.css'
import './field-portrait.css'
import './preview.css'
import './audio.css'
import './appearance.css'
import { emptyOffice } from './simulation/events.js'
import { bindPreview } from './preview.js'
import { locationCheck } from './location.js'
import { connectPilot } from './pilot.js'
import { terrainTexture } from './visuals.js'
import { createSession, immutable } from './session.js'
import { scenarios } from './simulation/catalog.js'
import { execute } from './commands.js'
import { bindMap } from './mapViewport.js'
import { bindBrowser } from './browser.js'
import { bindGestures } from './gestures.js'

function mount() {
  const resizePreview = bindPreview()
  let texture
  const terrain = () => (texture ??= terrainTexture())
  const pilot = connectPilot()
  document.body.dataset.look = 'stalker'
  const $ = (q) => document.querySelector(q),
    screen = $('article'),
    modal = $('dialog')

  bindRotation({ $, resizePreview })
  const gps = locationCheck(screen, () => pilot?.snapshot?.mapData)
  const dock = (tactical) => (tactical ? ['Стан', 'Сканер', 'Модулі'] : ['Стан', 'Мапа', 'Сканер', 'Модулі']),
    teams = ['free', 'ghost', 'chem', 'bandit'],
    roles = ['Гравець', 'Керівник', 'Торговець', 'Організатор']
  immutable({ teams, roles })
  const key = pilot?.storageKey || 'mars.demo.v5.1'
  const choice = new URLSearchParams(location.search).get('flow')
  const flow = !pilot && Object.hasOwn(scenarios, choice) ? choice : ''
  const storage = bindStorage(
    { key, flow },
    pilot?.code === 'V5-SIM' ? () => window.sessionStorage : undefined
  )
  screen.tabIndex = -1
  let lastTick = Date.now()
  const tapeInk = document.querySelector('.callsignTape span')
  new ResizeObserver(() => {
    if (tapeInk.offsetWidth)
      tapeInk.style.setProperty(
        '--fit',
        Math.min(1, (0.9 * tapeInk.parentElement.clientWidth) / tapeInk.offsetWidth)
      )
  }).observe(tapeInk)
  const uid = () => crypto.randomUUID().slice(0, 12)
  const store = createSession()
  const viewport = bindMap(
    screen,
    () => store.read().tactical,
    (x, y) => action('pinAt:' + x + ':' + y),
    (i, x, y) => action('pilot:dragPin:' + i + ':' + x + ':' + y)
  )
  const browser = bindBrowser({ $, screen, modal, pilot, read: store.read, dispatch })
  const { demoScanner, toast, dismiss, syncHistory } = browser

  const { display } = watchFullscreen({ $ })

  const { renderContext } = createRenderContext({
    terrain,
    display,
    pilot,
    teams,
    demoScanner,
    viewport,
    flow,
    uid
  })
  const readModel = () => renderContext(store.read())
  const action = (cmd) => dispatch('action', cmd)
  viewport.bindPinChoices(modal, action)

  const go = (page) => dispatch('go', page)
  bindSectorEvents({ pilot, action, terrain, store, go, viewport })
  const draw = () => dispatch('draw')
  const ports = Object.freeze({
    placeWarning: bindWarningRow(screen),
    toggleFullscreen: async () => {
      try {
        if (display.fullscreenElement) await display.exitFullscreen()
        else await display.documentElement.requestFullscreen()
      } catch {
        toast('Браузер не дозволив змінити режим екрана')
      }
    },
    $,
    screen,
    modal,
    pilot,
    teams,
    roles,
    dock,
    storage,
    flow,
    gps,
    read: store.read,
    dispatch,
    uid,
    viewport,
    browser,
    renderContext
  })
  bindGestures({ read: store.read, screen, modal, $, dock, readModel, action, go, dismiss, demoScanner })
  function dispatch(operation, ...args) {
    store.update((previous) => {
      const state = pilot?.snapshot
      if (!state || !previous.p) return execute(previous, operation, args, ports)
      const { dead, teamName, ...values } = state
      if (dead && modal.open) modal.close()
      return execute(
        { ...previous, running: false, p: { ...previous.p, ...values, teamName, dead: false } },
        operation,
        args,
        ports
      )
    })
  }
  dispatch('init')
  pilot?.mount(draw, syncHistory, () => store.read().page)
  draw()
  if (pilot?.simulating && !flow) go('Симуляція')
  pilot?.ready()
  setInterval(() => {
    const now = Date.now(),
      seconds = Math.floor((now - lastTick) / 1000)
    if (!store.read().running) {
      lastTick = now
      return
    }
    if (seconds < 1) return
    lastTick += seconds * 1000
    dispatch('tick', seconds)
  }, 1000)
  if (!pilot && 'serviceWorker' in navigator)
    navigator.serviceWorker.register('/sw.js').catch(() => toast('Офлайн-кеш недоступний'))
}
mount()

function bindRotation({ $, resizePreview }) {
  const rotation = $('#rotatePreview')
  rotation.onclick = async () => {
    const body = document.body,
      phone = $('#phone')
    if (body.classList.contains('rotating')) return
    const landscape = !body.classList.contains('previewLandscape')
    const motion = !matchMedia('(prefers-reduced-motion:reduce)').matches
    const turn = landscape ? 45 : -45
    const upright = { transform: 'none', opacity: 1 }
    const tilted = (angle) => ({ transform: 'rotate(' + angle + 'deg) scale(.8)', opacity: 0.35 })
    body.classList.remove('lab', 'sim')
    rotation.setAttribute('aria-pressed', String(landscape))
    body.classList.add('rotating')
    try {
      if (motion) await phone.animate([upright, tilted(turn)], { duration: 180, easing: 'ease-in' }).finished
      body.classList.toggle('previewLandscape', landscape)
      resizePreview()
      if (motion)
        await phone.animate([tilted(-turn), upright], { duration: 240, easing: 'ease-out' }).finished
    } finally {
      body.classList.remove('rotating')
    }
  }
}
function watchFullscreen({ $ }) {
  // The same-origin host owns the live overlay and must stay visible in fullscreen.
  const display = window.frameElement?.ownerDocument ?? document
  display.addEventListener(
    'fullscreenchange',
    () => {
      $('[data-do="fullscreen"]')?.setAttribute('aria-pressed', String(!!display.fullscreenElement))
    },
    { signal: displaySignal() }
  )
  function displaySignal() {
    const controller = new AbortController()
    window.addEventListener('pagehide', () => controller.abort(), { once: true })
    return controller.signal
  }
  return { display }
}
function createRenderContext({ terrain, display, pilot, teams, demoScanner, viewport, flow, uid }) {
  function renderContext({
    p,
    role,
    tactical,
    back,
    page,
    marked,
    layouts,
    layer,
    transfer,
    relay,
    paid,
    received,
    example
  }) {
    return {
      terrain,
      fullscreen: display.fullscreenEnabled ? !!display.fullscreenElement : undefined,
      p,
      role,
      tactical,
      back,
      page,
      marked,
      layouts,
      pilot,
      teams,
      demoScanner,
      zoom: viewport.zoom,
      layer,
      flow,
      transfer,
      relay,
      paid,
      received,
      example,
      uid,
      ledger: () => p.office || emptyOffice()
    }
  }
  return { renderContext }
}
function bindSectorEvents({ pilot, action, terrain, store, go, viewport }) {
  if (pilot?.sector) window.frameElement.addEventListener('preview-tactical', () => action('tactical'))
  if (pilot?.sector) window.frameElement.addEventListener('map-texture', (e) => e.detail(terrain()))
  if (pilot?.sector)
    window.frameElement.addEventListener('focus-pin', (e) => {
      if (store.read().layer & (1 << 6)) action('layer:6')
      go('Мапа')
      viewport.center(e.detail.map((n) => n / 100))
    })
}
