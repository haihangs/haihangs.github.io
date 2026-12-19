// Use the same transition for top navigation and links into a project.
(() => {
  if (window.self !== window.top) return
  const key = 'portfolio-nav-entry'
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const readyEvent = document.currentScript.dataset.ready || 'DOMContentLoaded'
  let veil, leaving = false

  function cover() {
    veil?.remove()
    veil = document.createElement('div')
    veil.className = 'site-navigation-veil'
    veil.setAttribute('aria-hidden', 'true')
    veil.style.cssText = 'position:fixed;inset:0;background:white;pointer-events:none;z-index:2147483647'
    document.documentElement.append(veil)
    return veil
  }

  function clear() {
    leaving = false
    veil?.remove()
    veil = null
  }
  // Keep the outgoing page covered until the browser has actually replaced it.
  window.addEventListener('pageshow', event => {
    if (event.persisted) clear()
  })

  let entry
  try {
    entry = JSON.parse(sessionStorage.getItem(key))
    sessionStorage.removeItem(key)
  } catch {}
  if (entry?.url === location.href && Date.now() - entry.time < 15000 && !reduced.matches) {
    const arrival = cover()
    const timeout = setTimeout(reveal, 1500)
    function reveal() {
      clearTimeout(timeout)
      document.removeEventListener(readyEvent, reveal)
      if (veil !== arrival || leaving) return
      // Give the opaque arrival frame a paint opportunity before fading it.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (veil !== arrival || leaving) return
        const fade = arrival.animate([{opacity: 1}, {opacity: 0}], {
          duration: reduced.matches ? 0 : 540, easing: 'ease-out', fill: 'forwards'
        })
        fade.finished.then(() => arrival.remove(), () => arrival.remove())
      }))
    }
    document.addEventListener(readyEvent, reveal, {once: true})
  }

  document.addEventListener('click', async event => {
    const link = event.target.closest?.('.site-header a[href], a[data-project-detail][href]')
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || reduced.matches || link.hasAttribute('download') ||
        (link.target && link.target !== '_self')) return
    const next = new URL(link.href)
    if (next.origin !== location.origin ||
        (next.pathname === location.pathname && next.search === location.search)) return
    event.preventDefault()
    if (leaving) return
    leaving = true
    const opacity = veil?.isConnected ? Number(getComputedStyle(veil).opacity) : 0
    const departure = cover()
    await departure.animate([{opacity}, {opacity: 1}], {
      duration: 360, easing: 'ease-in-out', fill: 'forwards'
    }).finished
    if (veil !== departure) return
    try {
      sessionStorage.setItem(key, JSON.stringify({url: next.href, time: Date.now()}))
    } catch {}
    location.assign(next.href)
  })
})()
