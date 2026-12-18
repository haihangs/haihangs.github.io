(() => {
  const root = document.documentElement
  const cursor = document.createElement('div')
  cursor.className = 'site-cursor'
  cursor.setAttribute('aria-hidden', 'true')
  // A modal gallery sits above the document, including fixed-position elements.
  function placeCursor() {
    const layer = document.querySelector('dialog:modal') || document.body
    if (cursor.parentElement !== layer) layer.append(cursor)
  }
  placeCursor()
  const dialogChanges = new MutationObserver(placeCursor)
  for (const dialog of document.querySelectorAll('dialog')) {
    dialogChanges.observe(dialog, {attributes: true, attributeFilter: ['open']})
  }

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const followTimeMs = 110
  let x, y, targetX, targetY, lastTime, frame

  function paint() {
    cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`
  }

  function follow(now) {
    const elapsed = Math.max(0, now - lastTime)
    const fraction = 1 - Math.exp(-elapsed / followTimeMs)
    lastTime = now
    if (reducedMotion.matches || Math.hypot(targetX - x, targetY - y) < 0.2) {
      x = targetX
      y = targetY
      frame = 0
    } else {
      x += (targetX - x) * fraction
      y += (targetY - y) * fraction
      frame = requestAnimationFrame(follow)
    }
    paint()
  }

  function hide() {
    cancelAnimationFrame(frame)
    frame = 0
    root.classList.remove('has-site-cursor')
  }

  function track(event) {
    const mouse = event.pointerType === 'mouse'
    const input = mouse ? 'mouse' : 'touch'
    if (root.dataset.homeInput !== input) root.dataset.homeInput = input
    if (!mouse) {
      hide()
      return
    }
    targetX = event.clientX
    targetY = event.clientY
    if (!root.classList.contains('has-site-cursor') || reducedMotion.matches) {
      x = targetX
      y = targetY
      paint()
      root.classList.add('has-site-cursor')
    } else if (!frame && (targetX !== x || targetY !== y)) {
      lastTime = performance.now()
      frame = requestAnimationFrame(follow)
    }
  }

  document.addEventListener('pointermove', track, {passive: true})
  document.addEventListener('pointerdown', track, {passive: true})
  document.documentElement.addEventListener('pointerleave', hide)
  document.addEventListener('keydown', hide)
  window.addEventListener('blur', hide)
  window.addEventListener('pagehide', hide)
})()
