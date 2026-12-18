const directory = document.querySelector('#directory')
const controls = document.querySelector('.controls')
const heading = document.querySelector('h1')
const template = document.querySelector('#project-card')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const filters = ['All', 'Interaction', 'Engineering', 'Spatial']
// The desktop grid uses the line breaks from the Projects board.
const subtitleSecondLines = {
  FIR: '2,965 photographs',
  ORI: 'for Actuation Systems',
  IUS: 'for Participatory Urban Design',
  UBM: 'to Pedestrian Analysis'
}
const entries = [
  ['ROB', ['Engineering'], '2026', 'Robotic / Digital Production / Making'],
  ['FIR', ['Interaction'], '2026', 'Photography / Data Visualization / Fireworks'],
  ['ORI', ['Interaction', 'Engineering'], '2025', 'Actuation / Tangible Interface / Origami'],
  ['IUS', ['Interaction', 'Engineering', 'Spatial'], '2025', 'Mixed Reality / Participatory Design'],
  ['FOC', ['Interaction', 'Engineering'], '2024–2025', 'Time Management / Tangible interaction'],
  ['RTA', ['Interaction', 'Engineering'], '2025', 'Computer Vision / Physical AI'],
  ['FLX', ['Interaction'], '2026', 'Computational Design / Shape Perception'],
  ['UBM', ['Spatial'], '2025', 'Behavioral Mapping / Pedestrian Tracking'],
  ['ISL', ['Spatial'], '2023–2024', 'Sustainable Urban Design / Landscape']
]
const coordinate = new URLSearchParams(location.search).get('from') === 'coordinate'
if (coordinate) {
  document.querySelector('.site-header a[href="about.html"]').href = 'about.html?from=coordinate'
  document.querySelector('.site-header__name').href = 'work/tools/axis.html#b'
  document.querySelector('[aria-current="page"]').href = 'projects.html?from=coordinate'
}
const {projects} = await fetch('assets/homepage/layout.json?v=directory-flx', {cache: 'no-cache'}).then(response => {
  if (!response.ok) throw new Error('Could not load the project directory')
  return response.json()
})
// During an update the directory and its catalog can briefly have different versions.
const cards = entries.filter(([id]) => Array.isArray(projects[id]) && projects[id][2]).map(([id, categories, year, keywords]) => {
  const [title, subtitle, detailPath] = projects[id]
  const destination = new URL(detailPath, document.baseURI)
  if (coordinate) destination.searchParams.set('from', 'coordinate')
  const card = template.content.firstElementChild.cloneNode(true)
  const imageLink = card.querySelector('.image-link')
  const titleLink = card.querySelector('.title')
  card.dataset.id = id
  imageLink.href = destination
  imageLink.setAttribute('aria-label', title)
  card.querySelector('img').src = 'assets/project-covers/' + id + '.gif'
  card.querySelector('source').srcset = id === 'FLX'
    ? 'assets/form-lexicon/cover-still.webp'
    : 'assets/project-covers/' + id + '.webp'
  if (id === 'UBM' && title.includes(' for ')) {
    const split = title.indexOf(' for ')
    titleLink.append(title.slice(0, split), document.createElement('br'), title.slice(split))
  } else {
    titleLink.textContent = title
  }
  card.querySelector('.year').textContent = year
  const subtitleElement = card.querySelector('.subtitle')
  const secondLine = subtitleSecondLines[id]
  const lineBreakAt = secondLine ? subtitle.indexOf(secondLine) : -1
  if (lineBreakAt > 0) {
    const lineBreak = document.createElement('br')
    lineBreak.className = 'grid-break'
    subtitleElement.append(subtitle.slice(0, lineBreakAt), lineBreak, subtitle.slice(lineBreakAt))
  } else {
    subtitleElement.textContent = subtitle
  }
  card.querySelector('.keywords').textContent = keywords
  directory.append(card)
  return {card, categories, titleLink, destination}
})

function readState() {
  const query = new URLSearchParams(location.search)
  const filter = filters.find(name => name.toLowerCase() === query.get('filter')) || 'All'
  return {filter, view: query.get('view') === 'list' ? 'list' : 'grid'}
}

function updateControls({filter, view}) {
  heading.textContent = filter
  for (const button of controls.querySelectorAll('[data-filter], [data-view]')) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === filter || button.dataset.view === view))
  }
}

let requested = readState()
let revision = 0
const movements = new Map()
let fade

function applyLayout({filter, view}, animate) {
  const origin = directory.getBoundingClientRect()
  // Capture the painted positions before interrupting an earlier rearrangement.
  const before = new Map()
  if (animate) {
    for (const {card} of cards) {
      if (!card.hidden) before.set(card, {rect: card.getBoundingClientRect(), opacity: getComputedStyle(card).opacity})
    }
  }
  for (const animation of movements.values()) animation.cancel()
  movements.clear()
  directory.dataset.layout = view
  for (const {card, categories, titleLink, destination} of cards) {
    const visible = filter === 'All' || categories.includes(filter)
    const old = before.get(card)
    card.classList.remove('exiting')
    card.style.removeProperty('inset')
    card.style.removeProperty('width')
    card.inert = !visible
    card.hidden = !visible && !old
    if (view === 'list') titleLink.href = destination
    else titleLink.removeAttribute('href')
    if (!visible && old) {
      card.classList.add('exiting')
      card.style.inset = (old.rect.top - origin.top) + 'px auto auto ' + (old.rect.left - origin.left) + 'px'
      card.style.width = old.rect.width + 'px'
    }
  }
  if (!animate) return
  for (const {card} of cards) {
    if (card.hidden) continue
    const old = before.get(card)
    const end = card.getBoundingClientRect()
    const leaving = card.inert
    const start = old
      ? {opacity: old.opacity, transform: 'translate(' + (old.rect.left - end.left) + 'px,' + (old.rect.top - end.top) + 'px)'}
      : {opacity: 0, transform: 'translateY(10px)'}
    const finish = {opacity: leaving ? 0 : 1, transform: 'translate(0,0)'}
    const animation = card.animate([start, finish], {
      duration: leaving ? 150 : 480,
      easing: 'cubic-bezier(.32,0,.18,1)',
      fill: 'both'
    })
    movements.set(card, animation)
    animation.finished.then(() => {
      if (movements.get(card) !== animation) return
      if (leaving) card.hidden = true
      movements.delete(card)
      animation.cancel()
    }, () => {})
  }
}

async function change(next, replayView = false) {
  requested = next
  const token = ++revision
  const alpha = getComputedStyle(directory).opacity
  fade?.cancel()
  updateControls(next)
  if (reducedMotion.matches || (!replayView && directory.dataset.layout === next.view)) {
    applyLayout(next, !reducedMotion.matches)
    return
  }
  fade = directory.animate([{opacity: alpha}, {opacity: 0}], {duration: 200, easing: 'ease-in-out', fill: 'both'})
  await fade.finished.catch(() => {})
  if (revision !== token) return
  applyLayout(next, false)
  fade.cancel()
  fade = directory.animate([{opacity: 0}, {opacity: 1}], {duration: 320, easing: 'ease-out'})
}

controls.addEventListener('click', event => {
  const button = event.target.closest('button')
  if (!button) return
  if (button.id === 'filter-toggle') {
    const choices = document.querySelector('#filter-choices')
    choices.hidden = !choices.hidden
    button.setAttribute('aria-expanded', String(!choices.hidden))
    return
  }
  if (button.getAttribute('aria-pressed') === 'true') {
    if (button.dataset.view) change(requested, true)
    return
  }
  const next = {filter: button.dataset.filter || requested.filter, view: button.dataset.view || requested.view}
  const url = new URL(location.href)
  if (next.filter === 'All') url.searchParams.delete('filter')
  else url.searchParams.set('filter', next.filter.toLowerCase())
  if (next.view === 'grid') url.searchParams.delete('view')
  else url.searchParams.set('view', next.view)
  history.pushState(null, '', url)
  change(next)
})
addEventListener('popstate', () => change(readState()))
reducedMotion.addEventListener('change', () => change(requested))
applyLayout(requested, false)
updateControls(requested)
document.dispatchEvent(new Event('directory-ready'))
