import { useLayoutEffect } from 'react'

// The PDA can open directly into the embedded field or into the package library.
export function useLaunch(screen?: Document) {
  useLayoutEffect(() => {
    const launch = document.getElementById('launch')
    const win = screen?.defaultView
    if (!screen || !win || !launch) return
    let cancelled = false
    const reveal = () => {
      if (!cancelled) launch.remove()
      clearTimeout(deadline)
    }
    const deadline = window.setTimeout(reveal, 2000)
    const frame = requestAnimationFrame(() => {
      const pending: Promise<unknown>[] = []
      const backgrounds = new Set<string>()
      for (const el of screen.body.querySelectorAll('*')) {
        const rect = el.getBoundingClientRect()
        if (
          !rect.width ||
          !rect.height ||
          rect.bottom <= 0 ||
          rect.top >= win.innerHeight ||
          rect.right <= 0 ||
          rect.left >= win.innerWidth
        )
          continue
        const style = win.getComputedStyle(el)
        if (style.visibility !== 'visible') continue
        if (el.tagName === 'IMG') pending.push((el as HTMLImageElement).decode())
        for (const match of style.backgroundImage.matchAll(/url\("([^"]+)"\)/g)) {
          if (match[1]) backgrounds.add(match[1])
        }
      }
      for (const src of backgrounds) {
        const image = screen.createElement('img')
        image.fetchPriority = 'high'
        image.src = src
        pending.push(image.decode())
      }
      void Promise.allSettled([...pending, screen.fonts.ready]).then(reveal)
    })
    return () => {
      cancelled = true
      clearTimeout(deadline)
      cancelAnimationFrame(frame)
    }
  }, [screen])
}
