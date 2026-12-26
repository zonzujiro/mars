// Private browser journal. No audio or text leaves this origin.
symbols.mic = 'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8'
const journalKey = 'mars.v4.field.1'
const newId = () => crypto.randomUUID()
let runId,
  storeDB,
  journalReady = false,
  entries = [],
  archives = [],
  viewRun = '',
  lastStamp = '',
  storageIssue = ''
let micState = '',
  capture,
  elapsedStart,
  liveTimer,
  analyzer,
  micContext,
  requestNo = 0,
  writing = 0,
  unsaved = null
const clipUrls = new Map()
const myNotes = (id = runId) => entries.filter((n) => n.run === id)
function journalStore(table, method, value) {
  return new Promise((resolve, reject) => {
    const tx = storeDB.transaction(table, method === 'getAll' ? 'readonly' : 'readwrite')
    const store = tx.objectStore(table),
      req = method === 'getAll' ? store.getAll() : store[method](value)
    tx.oncomplete = () => resolve(req.result)
    tx.onabort = () => reject(tx.error)
  })
}
async function loadJournal() {
  try {
    storeDB = await new Promise((resolve, reject) => {
      const req = indexedDB.open(journalKey, 1)
      req.onupgradeneeded = () => {
        for (const name of ['entries', 'runs']) req.result.createObjectStore(name, { keyPath: 'id' })
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    runId = localStorage.getItem(journalKey) || newId()
    localStorage.setItem(journalKey, runId)
    const [notes, runs] = await Promise.all(['entries', 'runs'].map((t) => journalStore(t, 'getAll')))
    entries = notes.sort((a, b) => b.created - a.created)
    archives = runs.sort((a, b) => b.started - a.started)
    for (const n of entries)
      if (!archives.some((r) => r.id === n.run)) archives.push({ id: n.run, started: n.created })
    const prev = archives.find((r) => r.id === runId)
    if (prev?.state) {
      Object.assign(s, prev.state)
      if (s.ended) page = 'Підсумок'
    }
    journalReady = true
  } catch {
    storageIssue = 'Сховище недоступне. Дозвольте локальне збереження в браузері.'
  }
  render()
}
function journalTick() {
  showMicBar()
  syncPlayers()
  if (!journalReady || !runId) return
  const stamp = [
    s.time,
    s.log.length,
    s.ended,
    s.online,
    s.dead,
    s.track,
    s.zone,
    s.hp,
    s.rad,
    s.suit,
    s.helmet,
    s.money,
    s.cash,
    s.storm,
    s.leader,
    s.recruit,
    s.battery
  ].join('/')
  if (lastStamp === stamp) return
  lastStamp = stamp
  const old = archives.find((r) => r.id === runId)
  if (!old && !myNotes().length && !s.ended) return
  const snapshot = { id: runId, started: old?.started || Date.now(), state: structuredClone(s) }
  archives = [snapshot, ...archives.filter((r) => r.id !== runId)]
  journalStore('runs', 'put', snapshot).catch(() => {
    lastStamp = ''
    flash('Історію гри не збережено')
  })
}
function contextEntry() {
  return {
    id: newId(),
    run: runId,
    created: Date.now(),
    time: clock(s.time),
    eventCount: s.log.length,
    hp: s.online ? Math.round(s.hp) : null,
    rad: s.online ? Math.round(s.rad) : null,
    ...linkFields(selectedQuest())
  }
}
async function commitEntry(n) {
  writing++
  try {
    if (n.blob && !entries.some((e) => e.id === n.id)) await insertClip(n)
    else await journalStore('entries', 'put', n)
    if (filterOrder !== null && orderOf(n) !== filterOrder) filterOrder = null
    entries = [n, ...entries.filter((e) => e.id !== n.id)].sort((a, b) => b.created - a.created)
    lastStamp = ''
    if (n.text && draft.trim() === n.text) {
      draft = ''
      if ($('#note')) $('#note').value = ''
    }
    if (unsaved === n) unsaved = null
    if (!finishedRun(n.run)) flash('Збережено на пристрої')
  } catch (error) {
    if (n.blob && !entries.some((e) => e.id === n.id)) unsaved = n
    flash(
      error.message === 'audio-budget'
        ? 'Ліміт 3 хв. Завантажте запис окремо.'
        : 'Не збережено. Перевірте вільне місце.'
    )
  } finally {
    writing--
    render()
  }
}
function clipUrl(n) {
  if (!clipUrls.has(n.id)) clipUrls.set(n.id, URL.createObjectURL(n.blob || n.media))
  return clipUrls.get(n.id)
}
function clipLink(n) {
  const ext = n.ext || (n.blob.type.includes('mp4') ? 'm4a' : n.blob.type.includes('ogg') ? 'ogg' : 'webm')
  return '<a href="' + clipUrl(n) + '" download="MARS-' + n.created + '.' + ext + '">Завантажити</a>'
}
function noteRow(n) {
  const details = [n.hp !== null ? 'Здоров’я ' + n.hp + '% · Доза ' + n.rad + '%' : 'Без датчика']
    .filter(Boolean)
    .join(' · ')
  return (
    '<section class="memo" id="memo-' +
    n.id +
    '"><small>' +
    n.time +
    ' · ' +
    new Date(n.created).toLocaleDateString('uk') +
    '</small>' +
    materialBody(n) +
    storyCheck(n) +
    memoLink(n) +
    '<small>' +
    esc(details) +
    '</small><div class="memoOps">' +
    (n.blob || n.media ? clipLink(n) + btn('renameMemo:' + n.id, 'Назва') : '') +
    btn('removeMemo:' + n.id, 'Видалити') +
    '</div></section>'
  )
}
function historyView(id) {
  const run = id === runId ? s : archives.find((a) => a.id === id)?.state
  const notes = myNotes(id)
  if (storyRun === id && run?.ended) return storyPreview(id, notes)
  const rows = (run?.log || []).map(([time, msg], index) => ({
    time,
    index: run.log.length - index,
    html: '<div class="historyEvent"><time>' + time + '</time>' + esc(msg) + '</div>'
  }))
  for (const n of notes)
    rows.unshift({ time: n.time, html: noteRow(n), index: (n.eventCount ?? 0) + 0.5, created: n.created })
  rows.sort((a, b) => a.time.localeCompare(b.time) || a.index - b.index || a.created - b.created)
  return (
    '<div class="chronicle"><h2>Хронологія</h2>' +
    (run?.ended ? storyTools(id, notes) : '') +
    list(rows, (r) => r.html) +
    '</div>'
  )
}
function fieldJournal() {
  if (viewRun) return btn('returnNotes', '‹ До нотаток', 'wide') + historyView(viewRun)
  if (!journalReady) return '<p role="status">' + (storageIssue || 'Відкриваємо щоденник…') + '</p>'
  return (
    '<div class="composer">' +
    linkPicker('compose', selectedQuest()) +
    attachButtons() +
    btn(
      'record',
      glyph('mic') +
        (micState === 'live'
          ? 'Стоп · зберегти'
          : micState === 'waiting'
            ? 'Скасувати'
            : clipLimit()
              ? 'Записати · ' + clipLimit() + ' с'
              : 'Ліміт записів'),
      'voiceStart'
    ) +
    '<div class="micBudget">Залишилось ' +
    secs(remaining()) +
    ' з 03:00 на гру</div>' +
    '<label><textarea id="note" rows="2" aria-label="Нотатка" maxlength="4000" placeholder="Польова нотатка…">' +
    esc(draft) +
    '</textarea></label>' +
    '<div class="memoOps">' +
    btn('past:' + runId, 'Хронологія') +
    btn('note', 'Зберегти текст') +
    '</div></div>' +
    '<small class="privateInfo">Лише в цьому браузері · без публікації</small>' +
    (filterOrder === null ? '' : btn('clearOrder', 'Усі нотатки ‹ ' + esc(quests[filterOrder][0]), 'wide')) +
    list(
      myNotes().filter((n) => filterOrder === null || orderOf(n) === filterOrder),
      noteRow
    ) +
    list(
      archives.filter((r) => r.id !== runId),
      (r) => btn('past:' + r.id, 'Гра · ' + new Date(r.started).toLocaleString('uk') + ' ›', 'wide')
    )
  )
}
function recorderFace(back, small) {
  const clips = myNotes().filter((n) => n.blob)
  if (back)
    return (
      '<span class="recentClips">' +
      (list(
        clips.slice(0, small ? 2 : 3),
        (n) => '<span>' + n.time.slice(0, 5) + ' · ' + esc(n.title) + '</span>'
      ) || 'Ще немає аудіо') +
      '</span>'
    )
  return (
    '<strong class="micClock">' +
    (micState === 'live' ? durationText() : '00:00') +
    '</strong><span>' +
    (micState === 'live'
      ? 'Запис…'
      : clipLimit() + ' с · ' + (selectedQuest() < 0 ? 'Хронологія' : esc(quests[selectedQuest()][0]))) +
    '</span>'
  )
}
function durationText() {
  return clock(Math.floor((performance.now() - elapsedStart) / 1000)).replace(/^00:/, '')
}
function micButton() {
  return control(
    'record',
    micState ? 'Зупинити' : 'Записати голос',
    micState ? icon('M6 6h12v12H6z') : glyph('mic'),
    'micButton'
  )
}
function showMicBar() {
  const bar = $('#micBar')
  if (surface && bar.parentElement !== rigView) rigView.prepend(bar)
  if (!surface && bar.parentElement === rigView) $('#top').after(bar)
  bar.hidden = !micState && !unsaved
  $('#system').classList.toggle('withMic', !bar.hidden)
  const html = unsaved
    ? 'Не збережено ' + clipLink(unsaved) + btn('retryMemo', 'Повторити') + btn('discardMemo', '×')
    : micState === 'live'
      ? '<b class="micClock">00:00</b><span>/ ' +
        secs(limitNow) +
        '</span><canvas width="150" height="36" aria-label="Рівень звуку"></canvas>' +
        btn('record', 'Стоп · зберегти')
      : micState === 'waiting'
        ? 'Дозвіл на мікрофон…' + btn('record', 'Скасувати')
        : micState
          ? 'Збереження…'
          : ''
  refresh(bar, html)
}
function pulseMic() {
  if (micState !== 'live') return
  document.querySelectorAll('.micClock').forEach((t) => (t.textContent = durationText()))
  const canvas = $('#micBar canvas')
  if (!canvas || !analyzer) return
  const data = new Uint8Array(analyzer.fftSize)
  analyzer.getByteTimeDomainData(data)
  const g = canvas.getContext('2d')
  g.clearRect(0, 0, 150, 36)
  g.strokeStyle = '#ffb4a1'
  g.lineWidth = 2
  g.beginPath()
  data.forEach((n, i) => g.lineTo((i * 150) / data.length, 18 + (n - 128) * 0.7))
  g.stroke()
}
function releaseMic(stream) {
  clearTimeout(clipTimer)
  clearInterval(liveTimer)
  stream?.getTracks().forEach((t) => t.stop())
  micContext?.close().catch(() => {})
  micContext = analyzer = null
}
function stopMic() {
  if (micState === 'waiting') {
    requestNo++
    micState = ''
    render()
    return
  }
  if (micState !== 'live') return
  micState = 'saving'
  if (capture.state !== 'inactive') capture.stop()
  releaseMic(capture.stream)
  render()
}
async function toggleMic() {
  if (micState) return stopMic()
  if (unsaved || writing) return flash('Спочатку збережіть попередній запис')
  if (!journalReady) return flash(storageIssue || 'Зачекайте на сховище')
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
    return flash('Для запису відкрийте в сучасному браузері через HTTPS або localhost')
  limitNow = clipLimit()
  if (!limitNow) return flash('Використано 3 хв аудіо за гру. Видаліть зайві записи.')
  const link = linkFields(selectedQuest())
  const token = ++requestNo
  micState = 'waiting'
  render()
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    if (token !== requestNo || s.ended) {
      stream.getTracks().forEach((t) => t.stop())
      return
    }
    audio.pause()
    document.querySelectorAll('audio,video').forEach((a) => a.pause())
    const bits = [],
      note = { ...contextEntry(), ...link },
      rec = new MediaRecorder(stream, { audioBitsPerSecond: 48000 })
    capture = rec
    try {
      micContext = new AudioContext()
      analyzer = micContext.createAnalyser()
      analyzer.fftSize = 256
      micContext.createMediaStreamSource(stream).connect(analyzer)
      micContext.resume().catch(() => {})
    } catch {}
    rec.ondataavailable = (e) => {
      if (e.data.size) bits.push(e.data)
      if (micState === 'live' && performance.now() - elapsedStart >= limitNow * 1000) stopMic()
    }
    rec.onerror = () => {
      flash('Запис перервано')
      stopMic()
    }
    rec.onstop = async () => {
      releaseMic(stream)
      micState = ''
      capture = null
      if (!bits.length) {
        render()
        flash('Немає аудіоданих. Спробуйте ще раз.')
        return
      }
      note.blob = new Blob(bits, { type: bits[0].type || rec.mimeType })
      note.seconds = Math.min(limitNow, Math.ceil((performance.now() - elapsedStart) / 1000))
      note.duration = secs(note.seconds)
      note.title = 'Запис · ' + new Date(note.created).toLocaleTimeString('uk')
      await commitEntry(note)
    }
    rec.start(1000)
    elapsedStart = performance.now()
    micState = 'live'
    clipTimer = setTimeout(stopMic, limitNow * 1000)
    liveTimer = setInterval(pulseMic, 80)
    render()
  } catch (e) {
    if (token !== requestNo) return
    releaseMic(stream)
    micState = ''
    render()
    flash(
      e.name === 'NotAllowedError'
        ? 'Дозвольте доступ до мікрофона в браузері'
        : e.name === 'NotSupportedError'
          ? 'Мікрофон недоступний у цьому браузері. Спробуйте Chrome через localhost або HTTPS.'
          : 'Мікрофон недоступний. Перевірте пристрій.'
    )
  }
}
function journalAction(a, v) {
  if (a === 'questJournal') {
    filterOrder = Number(v)
    chosenOrder = filterOrder
    viewRun = ''
    go('Журнал')
    section = 'Нотатки'
    return true
  }
  if (a === 'clearOrder') {
    filterOrder = chosenOrder = null
    return true
  }
  if (a === 'notes' || a === 'go' || a === 'section' || a === 'track') {
    filterOrder = chosenOrder = null
  }
  if (a === 'listen') pauseClips()
  if (materialAction(a, v)) return true
  if (a === 'record') {
    toggleMic()
    return true
  }
  if (a === 'listen' && micState) {
    flash('Спершу зупиніть запис')
    return true
  }
  if (a === 'retryMemo') {
    if (unsaved) commitEntry(unsaved)
    return true
  }
  if (a === 'discardMemo') {
    if (confirm('Відкинути незбережений запис?')) unsaved = null
    return true
  }
  return noteAction(a, v)
}
function noteAction(a, v) {
  if (a === 'note') {
    if (writing) return true
    const text = $('#note').value.trim()
    if (text) commitEntry({ ...contextEntry(), text })
    else flash('Напишіть нотатку')
    return true
  }
  if (a === 'past' || a === 'returnNotes') {
    viewRun = v || ''
    area.scrollTop = 0
    return true
  }
  if (a === 'notes' || a === 'section' || a === 'go') viewRun = ''
  if (a === 'renameMemo' || a === 'removeMemo') {
    const n = entries.find((e) => e.id === v)
    if (!n || writing) return true
    if (a === 'renameMemo') {
      const title = prompt('Назва запису', n.title)?.trim()
      if (title) commitEntry({ ...n, title: title.slice(0, 100) })
    } else if (confirm('Видалити запис із пристрою?')) {
      journalStore('entries', 'delete', v)
        .then(() => {
          entries = entries.filter((e) => e.id !== v)
          if (clipUrls.has(v)) {
            URL.revokeObjectURL(clipUrls.get(v))
            clipUrls.delete(v)
          }
          render()
        })
        .catch(() => flash('Не вдалося видалити'))
    }
    return true
  }
  return journalResetAction(a, v)
}
function journalResetAction(a, v) {
  if (['finish', 'reset', 'sample'].includes(a) && (micState || writing || unsaved)) {
    flash('Спочатку завершіть і збережіть запис')
    return true
  }
  if (a === 'reset' || a === 'sample') {
    if (!journalReady) {
      if (storageIssue) location.reload()
      else flash('Зачекайте')
      return true
    }
    if (!s.ended && !confirm('Розпочати нову гру? Попередні записи залишаться в історії.')) return true
    localStorage.setItem(journalKey, newId())
    location.reload()
    return true
  }
  return false
}
window.addEventListener('beforeunload', (e) => {
  if (micState || writing || unsaved) {
    e.preventDefault()
    e.returnValue = ''
  }
})
// A short tap uses the ordinary click handler. Holding the mic records only until release.
let voicePress,
  skipVoiceTap = false
area.addEventListener('pointerdown', (e) => {
  skipVoiceTap = false
  if (!e.isPrimary || e.button !== 0 || micState || !e.target.closest('.micButton')) return
  const press = { id: e.pointerId, x: e.clientX, y: e.clientY }
  voicePress = press
  press.timer = setTimeout(() => {
    if (voicePress !== press || micState || page !== 'Стан' || sheet || surface || editing) return
    press.active = true
    toggleMic()
  }, 480)
})
area.addEventListener(
  'click',
  (e) => {
    if (skipVoiceTap && e.detail && e.target.closest('.micButton')) {
      e.preventDefault()
      e.stopPropagation()
      skipVoiceTap = false
    }
  },
  true
)
function releaseVoice(e) {
  if (!voicePress || (e.pointerId != null && e.pointerId !== voicePress.id)) return
  const press = voicePress
  clearTimeout(press.timer)
  voicePress = null
  if (press.active) {
    skipVoiceTap = true
    stopMic()
  }
}
window.addEventListener('pointermove', (e) => {
  if (voicePress && !voicePress.active && Math.hypot(e.clientX - voicePress.x, e.clientY - voicePress.y) > 10)
    releaseVoice(e)
})
for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, releaseVoice)
