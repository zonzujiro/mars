// Limits on retained recordings per game. Existing longer clips stay accessible.
const audioBudget = 180
let clipTimer,
  limitNow = 60,
  chosenOrder = null,
  filterOrder = null
const secs = (n) => clock(Math.max(0, Math.floor(n))).slice(3)
const secondsOf = (n) =>
  Math.max(1, n.seconds ?? (n.duration ? n.duration.split(':').reduce((v, x) => v * 60 + Number(x), 0) : 60))
const remaining = () =>
  Math.max(0, audioBudget - myNotes().reduce((v, n) => v + (n.blob ? secondsOf(n) : 0), 0))
const clipLimit = () => Math.min(60, remaining())
const orderOf = (n) => n.questId ?? quests.findIndex((q) => q[0] === n.order)
const journalQuests = () => Array.from(quests.keys()).filter((i) => s.progress[i] >= 0)
const selectedQuest = () =>
  chosenOrder === -1
    ? -1
    : journalQuests().includes(chosenOrder)
      ? chosenOrder
      : mission().active
        ? s.track
        : -1
const linkFields = (i) => ({ questId: i, order: quests[i]?.[0] || '' })
function linkPicker(key, current) {
  const ids = [...new Set([-1, ...journalQuests(), current])]
  return (
    '<label class="linkPicker">' +
    glyph('quest') +
    '<select aria-label="Завдання для нотатки" data-link="' +
    key +
    '" ' +
    (key === 'compose' && micState ? 'disabled' : '') +
    '>' +
    list(
      ids,
      (i) =>
        '<option value="' +
        i +
        '" ' +
        (i === current ? 'selected' : '') +
        '>' +
        esc(quests[i]?.[0] || 'Лише хронологія') +
        '</option>'
    ) +
    '</select></label>'
  )
}
function memoLink(n) {
  return n.run === runId && !s.ended
    ? linkPicker(n.id, orderOf(n))
    : '<small>' + esc(n.order || 'Лише хронологія') + '</small>'
}
document.addEventListener('change', (e) => {
  const key = e.target.dataset.link
  if (!key) return
  const i = Number(e.target.value)
  if (key === 'compose') {
    chosenOrder = i
    filterOrder = null
    render()
    return
  }
  const n = myNotes().find((t) => t.id === key)
  if (n && !s.ended) commitEntry({ ...n, ...linkFields(i) })
})
function memoPlayer(n) {
  return (
    '<b>' +
    esc(n.title) +
    '</b><div class="tape">' +
    '<audio hidden preload="metadata" src="' +
    clipUrl(n) +
    '"></audio>' +
    '<button type="button" class="tapePlay" aria-label="Слухати запис">' +
    glyph('play') +
    '</button>' +
    '<input aria-label="Позиція аудіонотатки" type="range" min="0" max="' +
    Math.max(1, secondsOf(n)) +
    '" step=".01" value="0">' +
    '<time>' +
    secs(secondsOf(n)) +
    '</time></div>'
  )
}
function pauseClips(except) {
  for (const a of document.querySelectorAll('.tape audio')) if (a !== except) a.pause()
}
function updateTape(a) {
  const t = a.closest('.tape')
  if (!t) return
  const b = t.querySelector('button'),
    slider = t.querySelector('input')
  if (a.duration > 0 && isFinite(a.duration)) slider.max = a.duration
  const now = a.ended ? 0 : a.currentTime
  slider.value = now
  slider.style.setProperty('--position', (100 * now) / slider.max + '%')
  t.querySelector('time').textContent = secs(now ? now : Math.round(+slider.max))
  b.innerHTML = glyph(a.paused ? 'play' : 'pause')
  b.setAttribute('aria-label', a.paused ? 'Слухати запис' : 'Пауза')
}
const attached = new WeakSet()
function syncPlayers() {
  for (const a of document.querySelectorAll('.tape audio')) {
    if (!attached.has(a)) {
      attached.add(a)
      for (const type of ['loadedmetadata', 'timeupdate', 'pause', 'play', 'ended', 'durationchange'])
        a.addEventListener(type, () => updateTape(a))
    }
    updateTape(a)
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('.tapePlay')
  if (!b) return
  const a = b.parentNode.querySelector('audio')
  if (!a.paused) return a.pause()
  if (micState) return flash('Спочатку зупиніть запис')
  pauseClips(a)
  audio.pause()
  a.play().catch(() => flash('Не вдалося відтворити аудіо'))
})
document.addEventListener('input', (e) => {
  if (!e.target.matches('.tape input')) return
  const a = e.target.parentNode.querySelector('audio')
  a.currentTime = +e.target.value
  updateTape(a)
})
// Check and insert in the same transaction, including writes made by other tabs.
function insertClip(n) {
  return new Promise((resolve, reject) => {
    const tx = storeDB.transaction('entries', 'readwrite'),
      store = tx.objectStore('entries')
    const req = store.getAll()
    let over = false
    req.onsuccess = () => {
      const used = req.result
        .filter((e) => e.run === n.run && e.blob && e.id !== n.id)
        .reduce((sum, e) => sum + secondsOf(e), 0)
      over = used + secondsOf(n) > audioBudget
      if (!over) store.put(n)
    }
    tx.oncomplete = () => (over ? reject(new Error('audio-budget')) : resolve())
    tx.onabort = () => reject(tx.error)
  })
}
