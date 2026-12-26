export function bindPreview() {
  const stage = document.querySelector('#preview')
  const options = document.querySelector('#previewSizes .sizeOptions')
  const scaleLabel = document.querySelector('#previewScale')
  const available = matchMedia('(display-mode:browser) and (min-width:560px) and (min-height:561px)')
  const sizes = [
    [320, 568],
    [375, 667],
    [390, 844],
    [430, 932]
  ]
  for (let i = 0; i < sizes.length; i++) {
    const button = document.createElement('button')
    button.setAttribute('aria-pressed', 'false')
    options.append(button)
  }
  let selected = 0
  function resizePreview() {
    const landscape = document.body.classList.contains('previewLandscape')
    const choices = sizes.map(([w, h]) => (landscape ? [h, w] : [w, h]))
    choices.forEach(([w, h], i) => {
      const btn = options.children[i + 1]
      btn.textContent = w
      btn.title = w + ' × ' + h + ' px'
    })
    const auto = selected === 0 && document.body.dataset.previewWidth === '390'
    const fixed = available.matches && (selected > 0 || auto)
    document.body.classList.toggle('previewFixed', fixed)
    if (!fixed) {
      scaleLabel.textContent = ''
      return
    }
    let [w, h] = choices[auto ? 2 : selected - 1]
    const fit = Math.min(1, stage.clientWidth / w, stage.clientHeight / h)
    // Resize the default viewport itself so the 44px controls stay full size.
    if (auto) {
      w = Math.min(stage.clientWidth, Math.max(landscape ? 560 : 320, Math.round(w * fit)))
      h = Math.min(stage.clientHeight, Math.max(landscape ? 320 : 560, Math.round(h * fit)))
    }
    const scale = auto ? 1 : fit
    stage.style.setProperty('--phone-width', w + 'px')
    stage.style.setProperty('--phone-height', h + 'px')
    stage.style.setProperty('--preview-scale', scale)
    scaleLabel.textContent = w + ' × ' + h + ' · ' + Math.round(scale * 100) + '%'
  }
  options.onclick = (event) => {
    const button = event.target.closest('button')
    if (!button || document.body.classList.contains('rotating')) return
    selected = Array.from(options.children).indexOf(button)
    for (const item of options.children) item.setAttribute('aria-pressed', String(item === button))
    document.body.classList.remove('lab', 'sim')
    resizePreview()
  }
  new ResizeObserver(resizePreview).observe(stage)
  available.addEventListener('change', resizePreview)
  resizePreview()
  return resizePreview
}
