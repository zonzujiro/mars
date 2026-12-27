// Only personal journal items can be selected. Story previews never post or upload.
let storyRun = '',
  fileContext
symbols.attach = 'M9 13l7-7a3 3 0 0 1 4 4L10 20a5 5 0 0 1-7-7L14 2M6 16l10-10'
function materialSection(i) {
  const notes = myNotes().filter((n) => orderOf(n) === i)
  const found = i < 2 && (s.progress[i] > 0 || s.received?.includes(i))
  return (
    '<div class="questFiles">' +
    (found ? btn('find:' + i, glyph('photo') + esc(evidence[i]) + ' ›', 'evidenceLink') : '') +
    (s.progress[i] < 0
      ? '<small>Додавання матеріалів після прийняття</small>'
      : btn(
          'questJournal:' + i,
          '<span>Мої матеріали · ' + notes.length + '</span><strong>+ Додати</strong>',
          'myFiles'
        ) + btn('importQuest:' + i, glyph('attach') + 'Фото, відео або аудіо', 'directImport')) +
    '</div>'
  )
}
function attachButtons() {
  return (
    '<div class="attachRow">' +
    btn('cameraMemo', glyph('photo') + 'Камера') +
    btn('importMemo', glyph('attach') + 'З файлів') +
    '</div>'
  )
}
function materialBody(n) {
  if (n.media) {
    const url = clipUrl(n)
    return (
      '<b>' +
      esc(n.title) +
      '</b>' +
      (n.kind === 'image'
        ? '<a href="' +
          url +
          '" target="_blank" rel="noopener"><img class="diaryPhoto" alt="' +
          esc(n.title) +
          '" src="' +
          url +
          '" loading="lazy"></a>'
        : '<video class="diaryPhoto" controls playsinline preload="metadata" src="' + url + '"></video>')
    )
  }
  return n.blob ? memoPlayer(n) : '<p>' + esc(n.text) + '</p>'
}
function finishedRun(id) {
  return id === runId ? s.ended : archives.find((r) => r.id === id)?.state?.ended
}
function storyCheck(n) {
  if (!finishedRun(n.run)) return ''
  return (
    '<label class="testimony"><input type="checkbox" data-testimony="' +
    n.id +
    '" ' +
    (n.selected ? 'checked' : '') +
    '>До свідчень</label>'
  )
}
function storyTools(id, notes) {
  const count = notes.filter((n) => n.selected).length
  return (
    '<div class="storyTools">' +
    btn('story:' + id, 'Свідчення · ' + count + '　›', 'wide', !count || !!writing) +
    '<small>Позначте записи для приватного перегляду</small></div>'
  )
}
function storyPreview(id, notes) {
  return (
    '<div class="chronicle">' +
    btn('storyBack', '‹ Хронологія', 'wide') +
    '<h2>Свідчення</h2><small>Приватна чернетка · не опубліковано</small><a class="previewSite" href="./chronicle#mine-' +
    encodeURIComponent(id) +
    '" target="_blank" rel="noopener">Переглянути на макеті сайту ↗</a>' +
    list(
      notes.filter((n) => n.selected).reverse(),
      (n) => '<section class="memo"><small>' + n.time + '</small>' + materialBody(n) + '</section>'
    ) +
    '</div>'
  )
}
document.addEventListener('change', async (e) => {
  const box = e.target
  if (!box.dataset.testimony) return
  const n = entries.find((t) => t.id === box.dataset.testimony)
  if (!n || !finishedRun(n.run)) {
    box.checked = !!n?.selected
    return
  }
  box.disabled = true
  await commitEntry({ ...n, selected: box.checked })
  box.disabled = false
  box.checked = !!entries.find((t) => t.id === n.id)?.selected
})
function materialAction(a, v) {
  if (a === 'story') {
    if (writing) return true
    storyRun = v
    area.scrollTop = 0
    return true
  }
  if (a === 'storyBack' || a === 'returnNotes') {
    storyRun = ''
    area.scrollTop = 0
    return a === 'storyBack'
  }
  if (!['importQuest', 'importMemo', 'cameraMemo'].includes(a)) return false
  if (!journalReady || micState || writing || s.ended) {
    flash('Завершіть запис і дочекайтеся збереження')
    return true
  }
  fileContext = contextEntry()
  if (a === 'importQuest') Object.assign(fileContext, linkFields(Number(v)))
  const el = $(a === 'cameraMemo' ? '#cameraInput' : '#mediaInput')
  el.value = ''
  el.click()
  return true
}
async function inspectMedia(file, kind) {
  const el = document.createElement(kind === 'image' ? 'img' : kind),
    url = URL.createObjectURL(file)
  try {
    return await new Promise((resolve, reject) => {
      const fail = () => reject(new Error('Не вдалося відкрити файл у цьому браузері'))
      const timeout = setTimeout(fail, 20000)
      el.onerror = () => {
        clearTimeout(timeout)
        fail()
      }
      el[kind === 'image' ? 'onload' : 'onloadeddata'] = () => {
        clearTimeout(timeout)
        if (kind === 'video' && !el.videoWidth) return fail()
        resolve(el.duration)
      }
      el.preload = 'auto'
      el.muted = true
      el.src = url
    })
  } finally {
    el.removeAttribute('src')
    URL.revokeObjectURL(url)
  }
}
async function importMemoFile(e) {
  const file = e.target.files[0],
    n = fileContext
  if (!file || !n || s.ended) return
  fileContext = null
  const kind = file.type.split('/')[0]
  if (!['audio', 'image', 'video'].includes(kind) || file.type === 'image/svg+xml')
    return flash('Виберіть фото, аудіо або відео')
  writing++
  try {
    let duration = await inspectMedia(file, kind)
    n.kind = kind
    n.ext = file.name.match(/\.([a-z0-9]{1,8})$/i)?.[1] || { image: 'jpg', video: 'mp4', audio: 'webm' }[kind]
    n.title =
      { image: 'Фото', video: 'Відео', audio: 'Аудіо' }[kind] +
      ' · ' +
      new Date(n.created).toLocaleTimeString('uk')
    if (kind === 'audio') {
      if (!Number.isFinite(duration)) {
        const ctx = new AudioContext()
        try {
          duration = (await ctx.decodeAudioData(await file.arrayBuffer())).duration
        } finally {
          ctx.close()
        }
      }
      if (!(duration > 0 && duration <= clipLimit()))
        return flash('Аудіо має тривати до ' + clipLimit() + ' с')
      n.seconds = Math.ceil(duration)
      n.duration = secs(n.seconds)
      n.blob = file.slice(0, file.size, file.type)
    } else n.media = file.slice(0, file.size, file.type)
    await commitEntry(n)
    if (entries.some((t) => t.id === n.id) && sheet && mode === 'play') {
      filterOrder = chosenOrder = n.questId < 0 ? null : n.questId
      viewRun = ''
      go('Журнал')
      section = 'Нотатки'
      render()
    }
    document.getElementById('memo-' + n.id)?.scrollIntoView({ block: 'nearest' })
  } catch (err) {
    flash(err.message || 'Не вдалося імпортувати файл')
  } finally {
    writing--
    e.target.value = ''
  }
}
for (const id of ['#cameraInput', '#mediaInput']) $(id).addEventListener('change', importMemoFile)
document.addEventListener(
  'play',
  (e) => {
    if (!e.target.closest?.('.memo')) return
    if (micState) {
      e.target.pause()
      return
    }
    audio.pause()
    for (const el of document.querySelectorAll('.memo audio,.memo video')) if (el !== e.target) el.pause()
  },
  true
)
