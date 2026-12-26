const time = (n) => new Date(Math.floor(n) * 1000).toISOString().slice(14, 19)
async function waveform(blob) {
  const bytes = await blob.arrayBuffer()
  const ctx = new OfflineAudioContext(1, 1, 22050)
  const data = (await ctx.decodeAudioData(bytes)).getChannelData(0)
  const stride = Math.ceil(data.length / 52)
  const levels = []
  for (let i = 0; i < data.length; i += stride) {
    let power = 0
    for (let j = i; j < Math.min(i + stride, data.length); j++) power += data[j] ** 2
    levels.push(Math.sqrt(power / stride))
  }
  const peak = Math.max(0.0001, ...levels)
  return levels.map((x) => '<i style="height:' + Math.round(8 + (88 * x) / peak) + '%"></i>').join('')
}
export function player() {
  return '<div class="playback"><audio preload="metadata"></audio><button aria-label="Відтворити" disabled></button><div class="soundTrack"><div class="soundBars" aria-hidden="true"></div><input type="range" min="0" max="1" step="0.01" value="0" aria-label="Позиція запису" disabled></div><small>00:00</small></div>'
}
export function stopPlayers(root) {
  root.querySelectorAll('audio').forEach((a) => a.pause())
}
export function createPlayback() {
  let sample
  function recording() {
    return (sample ??= fetch('./radio0.mp3')
      .then(async (response) => {
        if (!response.ok) throw Error('Recording unavailable')
        const blob = await response.blob()
        return { url: URL.createObjectURL(blob), bars: waveform(blob).catch(() => '') }
      })
      .catch((error) => {
        sample = null
        throw error
      }))
  }
  return function connectPlayers(toast) {
    for (const holder of document.querySelectorAll('.playback')) {
      const [audio, btn, track, timer] = holder.children
      if (btn.onclick) continue
      const [bars, seek] = track.children
      const source = audio.getAttribute('src')
      const record = source
        ? fetch(source).then(async (r) => {
            if (!r.ok) throw Error()
            return { url: source, bars: waveform(await r.blob()) }
          })
        : recording()
      audio.onerror = () => {
        timer.textContent = 'Недоступно'
        btn.disabled = seek.disabled = true
      }
      record
        .then(async (data) => {
          if (!source) audio.src = data.url
          const html = await data.bars
          bars.innerHTML = html
          const played = bars.cloneNode(true)
          played.classList.add('played')
          track.insertBefore(played, seek)
        })
        .catch(() => {
          timer.textContent = 'Недоступно'
        })
      let frame
      const reduced = matchMedia('(prefers-reduced-motion: reduce)')
      function update() {
        const duration = Number.isFinite(audio.duration) ? audio.duration : 0
        const pos = audio.currentTime
        seek.max = duration || 1
        seek.value = pos
        seek.setAttribute('aria-valuetext', time(pos) + ' з ' + time(duration))
        btn.disabled = seek.disabled = !duration
        timer.textContent = time(Math.ceil(Math.max(0, duration - pos)))
        btn.classList.toggle('playing', !audio.paused)
        btn.setAttribute('aria-label', audio.paused ? 'Відтворити' : 'Пауза')
        track.style.setProperty('--progress', (100 * pos) / (duration || 1) + '%')
      }
      function animate() {
        if (audio.paused || !holder.isConnected || reduced.matches) return
        track.style.setProperty('--progress', (100 * audio.currentTime) / (audio.duration || 1) + '%')
        frame = requestAnimationFrame(animate)
      }
      btn.onclick = () => {
        if (!audio.paused) return audio.pause()
        document.querySelectorAll('audio').forEach((a) => {
          if (a !== audio) a.pause()
        })
        audio.play().catch((e) => {
          if (e.name !== 'AbortError' && holder.isConnected) timer.textContent = 'Недоступно'
        })
      }
      seek.oninput = () => {
        audio.currentTime = +seek.value
        update()
      }
      audio.onplaying = () => {
        cancelAnimationFrame(frame)
        animate()
      }
      audio.onpause = () => {
        cancelAnimationFrame(frame)
        update()
      }
      audio.onloadedmetadata = audio.ontimeupdate = audio.onplay = audio.onended = update
      update()
    }
  }
}
