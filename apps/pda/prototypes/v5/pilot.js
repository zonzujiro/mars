import './pilot.css'

// Only the owning pilot can attach this adapter. No game keys, answers or
// progress writes cross the boundary. Simulation events only request navigation.
export function connectPilot() {
  const frame = window.frameElement
  if (!frame?.dataset.storageKey) return null
  const data = frame.dataset
  const simulating = data.mode === 'simulation'
  document.body.classList.toggle('simulating', simulating)
  const routes = { Сканер: 'scan', Журнал: 'journal', 'Завдання фракції': 'quest' }
  const open = (route) => frame.dispatchEvent(new CustomEvent('pilot-route', { detail: route }))
  return {
    sector: !!data.sector,
    get snapshot() {
      return data.sector ? JSON.parse(data.sector) : null
    },
    changed() {
      if (!simulating) frame.dispatchEvent(new Event('pilot-character'))
    },
    storageKey: data.storageKey,
    name: data.call,
    bio: data.bio,
    survivor: data.survivor ? JSON.parse(data.survivor) : null,
    team: data.team,
    code: data.code,
    discoveries: () => JSON.parse(data.discoveries),
    simulating,
    ready() {
      document.getElementById('pilotPanel').dataset.ready = 'true'
      frame.dispatchEvent(new Event('pilot-ready'))
    },
    get objective() {
      return data.objective
    },
    opened: () => data.page !== 'home',
    open,
    back: () => open(data.sector && data.page === 'finish' ? 'journal' : 'home'),
    route(target) {
      if (data.sector && target === 'Хронологія') {
        open('timeline')
        return true
      }
      if (data.sector && target === 'Досягнення') {
        open('awards')
        return true
      }
      if (data.sector && target === 'Гаманець') {
        open('wallet')
        return true
      }
      if (data.sector && target === 'Спорядження') {
        open('equipment')
        return true
      }
      if (data.sector && target === 'Профіль') {
        open('profile')
        return true
      }
      if (!Object.hasOwn(routes, target)) return false
      open(routes[target])
      return true
    },
    recovery(stage, character) {
      if (data.sector) return
      const bar = document.getElementById('revivalControls')
      bar.hidden = !stage
      if (!stage) return
      const action = bar.querySelector('button')
      const travel = stage === 'travel'
      const searching = stage === 'search' && character.searching
      action.dataset.do = travel ? 'base:' + character.team : searching ? 'search' : 'jump'
      action.textContent = travel
        ? 'На базу'
        : searching
          ? 'Обшук завершено'
          : stage === 'search'
            ? 'Пропустити очікування'
            : '+30 с'
    },
    mount(draw, history, currentPage) {
      document.body.classList.add('integrated')
      document.body.classList.toggle('liveSector', !!data.sector)
      const strip = document.createElement('div')
      strip.id = 'pilotStrip'
      function button(route, text) {
        const btn = document.createElement('button')
        btn.dataset.do = 'pilot:' + route
        btn.textContent = text
        strip.append(btn)
      }
      button('home', 'До гри · ' + data.code)
      button('quest', data.code + ' · Завдання')
      button('journal', 'Журнал')
      button('scan', 'Сканер')
      button('library', 'Пакети ігор')
      button('simulation', 'Симуляція')
      if (!data.sector) document.querySelector('#phone section').prepend(strip)
      const recovery = document.createElement('div')
      recovery.id = 'revivalControls'
      recovery.hidden = true
      recovery.textContent = 'Демо · Відродження'
      recovery.append(document.createElement('button'))
      if (!data.sector) strip.after(recovery)
      const panel = document.createElement('div')
      panel.id = 'pilotPanel'
      document.querySelector('article').after(panel)
      function update() {
        document.body.classList.toggle('retiredPilot', data.retired === 'true')
        document.body.classList.toggle('sectorDead', !!(data.sector && JSON.parse(data.sector).dead))
        panel.hidden = data.page === 'home'
        document.body.classList.toggle('playing', !panel.hidden)
        const selected = panel.hidden ? currentPage() : data.page === 'scan' ? 'Сканер' : ''
        for (const button of document.querySelectorAll('nav button')) {
          button.classList.toggle('active', button.dataset.do === 'go:' + selected)
        }
        panel.scrollTop = 0
        history()
      }
      new MutationObserver((changes) => {
        if (
          data.sector &&
          changes.every((c) => ['data-sector', 'data-objective'].includes(c.attributeName))
        ) {
          if (data.page === 'home') draw()
          return
        }
        if (data.sector || changes.some((c) => c.attributeName !== 'data-page')) draw()
        update()
      }).observe(frame, {
        attributes: true,
        attributeFilter: ['data-sector', 'data-retired', 'data-page', 'data-objective', 'data-discoveries']
      })
      queueMicrotask(update)
    }
  }
}
