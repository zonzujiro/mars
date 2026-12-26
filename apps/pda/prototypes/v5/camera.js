import decode from 'jsqr'
import { reticle } from './simulation/catalog.js'
import { b, sym, tag } from './views/controls.js'

export function bindCamera({
  $,
  presentSheet,
  close,
  dispatch,
  acquire = (options) => navigator.mediaDevices.getUserMedia(options),
  hidden = () => document.hidden
}) {
  let cam = 0,
    stream,
    timer
  function stopCamera() {
    cam++
    clearTimeout(timer)
    stream?.getTracks().forEach((t) => t.stop())
    stream = null
  }
  async function camera(portrait) {
    if (!portrait)
      presentSheet(
        'camera',
        '<div class="liveFinder"><div id="capture"></div>' +
          reticle +
          '</div>' +
          b('manual', 'Ввести код', 'row')
      )
    else if (!$('#capture')) $('#portrait').insertAdjacentHTML('afterend', '<div id="capture"></div>')
    $('#capture').innerHTML =
      '<div class="lens" role="status">' + sym(2) + tag('Очікуємо доступу до камери…') + '</div>'
    stopCamera()
    const id = cam
    try {
      const m = await acquire({
        video: { facingMode: portrait ? 'user' : 'environment' }
      })
      if (id !== cam || hidden()) {
        m.getTracks().forEach((t) => t.stop())
        return
      }
      stream = m
      $('#capture').innerHTML =
        '<video autoplay muted playsinline></video>' + (portrait ? b('snap', 'Зробити фото', 'primary') : '')
      const v = $('video')
      v.srcObject = m
      await v.play()
      if (!portrait) {
        const scan = () => {
          if (id !== cam) return
          const c = frame(v, 680),
            r = decode(c.getContext('2d').getImageData(0, 0, c.width, c.height).data, c.width, c.height)
          if (r) {
            close()
            dispatch('receive', r.data)
          } else timer = setTimeout(scan, 160)
        }
        scan()
      }
    } catch {
      if (id === cam) {
        stopCamera()
        $('#capture').innerHTML = tag('Камера недоступна. Перевірте дозвіл браузера.')
      }
    }
  }
  function frame(v, w) {
    const c = document.createElement('canvas')
    c.width = w
    c.height = Math.max(1, (w * v.videoHeight) / v.videoWidth)
    c.getContext('2d').drawImage(v, 0, 0, w, c.height)
    return c
  }
  function takePortrait() {
    const video = $('video')
    if (!video?.videoWidth) return
    const photo = frame(video, 240).toDataURL('image/jpeg', 0.8)
    $('#portrait').src = photo
    $('#portrait').hidden = false
    stopCamera()
    $('#capture').remove()
    return photo
  }
  return { camera, stopCamera, takePortrait }
}
