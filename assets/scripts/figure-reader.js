(() => {
  const figures = document.querySelectorAll('[data-inspect]')
  if (!figures.length) return

  const reader = document.createElement('dialog')
  reader.className = 'figure-reader'
  reader.innerHTML = `
    <div class="figure-reader__tools">
      <button type="button" data-size="smaller" aria-label="Zoom out">−</button>
      <button type="button" data-size="larger" aria-label="Zoom in">+</button>
      <button type="button" data-close aria-label="Close enlarged figure" autofocus>×</button>
    </div>
    <div class="figure-reader__scroll" tabindex="0" aria-label="Enlarged figure">
      <div class="figure-reader__sheet"></div>
    </div>`
  document.body.append(reader)
  const viewport = reader.querySelector('.figure-reader__scroll')
  const sheet = reader.querySelector('.figure-reader__sheet')
  const smaller = reader.querySelector('[data-size="smaller"]')
  const larger = reader.querySelector('[data-size="larger"]')
  let opener, aspect, width, maximum

  function fitWidth() {
    return Math.min(viewport.clientWidth, viewport.clientHeight * aspect)
  }

  function resize(next, x, y) {
    const fit = fitWidth()
    width = Math.max(fit, Math.min(maximum, next))
    sheet.style.setProperty('--drawing-width', width + 'px')
    viewport.scrollLeft = x * viewport.scrollWidth - viewport.clientWidth / 2
    viewport.scrollTop = y * viewport.scrollHeight - viewport.clientHeight / 2
    smaller.disabled = width <= fit + 1
    larger.disabled = width >= maximum - 1
  }

  function zoom(factor) {
    const x = (viewport.scrollLeft + viewport.clientWidth / 2) / viewport.scrollWidth
    const y = (viewport.scrollTop + viewport.clientHeight / 2) / viewport.scrollHeight
    resize(width * factor, x, y)
  }
  smaller.onclick = () => zoom(1 / 1.6)
  larger.onclick = () => zoom(1.6)
  reader.querySelector('[data-close]').onclick = () => reader.close()
  reader.addEventListener('close', () => {
    sheet.replaceChildren()
    opener?.focus({preventScroll: true})
  })
  let drag
  viewport.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    drag = {x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop}
    viewport.setPointerCapture(event.pointerId)
    viewport.focus({preventScroll: true})
  })
  viewport.addEventListener('pointermove', event => {
    if (!drag || !viewport.hasPointerCapture(event.pointerId)) return
    viewport.scrollLeft = drag.left + drag.x - event.clientX
    viewport.scrollTop = drag.top + drag.y - event.clientY
  })
  viewport.addEventListener('lostpointercapture', () => { drag = null })
  viewport.addEventListener('dragstart', event => event.preventDefault())
  window.addEventListener('resize', () => {
    if (reader.open) zoom(1)
  })

  for (const figure of figures) {
    const board = figure.hasAttribute('data-detail-board')
    const source = board ? figure : figure.querySelector('img, svg')
    if (!source) continue
    const title = figure.dataset.inspect || source.getAttribute('alt') || source.getAttribute('aria-label')
    const trigger = document.createElement('button')
    trigger.type = 'button'
    trigger.className = 'inspect-figure'
    trigger.setAttribute('aria-label', 'Enlarge ' + title)
    trigger.setAttribute('aria-haspopup', 'dialog')
    trigger.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="8" cy="8" r="5.2"/><path d="M12 12l5 5M5.5 8h5M8 5.5v5"/></svg>'
    figure.append(trigger)
    trigger.onclick = event => {
      const bounds = source.getBoundingClientRect()
      const art = source.cloneNode(true)
      art.removeAttribute('data-inspect')
      art.querySelector('.inspect-figure')?.remove()
      if (board) art.style.setProperty('--height', figure.dataset.detailBoard)
      if (art.matches('img')) art.loading = 'eager'
      aspect = bounds.width / bounds.height
      opener = trigger
      reader.setAttribute('aria-label', title)
      sheet.replaceChildren(art)
      reader.showModal()
      maximum = Math.max(2400, fitWidth() * 2)
      const x = event.detail ? (event.clientX - bounds.left) / bounds.width : .5
      const y = event.detail ? (event.clientY - bounds.top) / bounds.height : .5
      resize(Math.max(1200, bounds.width * 1.35), x, y)
    }
  }
})()
