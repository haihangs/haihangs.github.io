const stage = document.querySelector('main.axis-view')
const svg = stage.querySelector('svg')
const {projects, coverTiles, home} = await fetch('../../assets/homepage/layout.json?v=flx-connections2').then(r => r.json())
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
const field = document.createElement('div')
field.className = 'field'
stage.append(field)

// The diameter belongs to the project. All three dimensions share the same slots.
const data = [
  ['ISL',20,1,'2023–2024','Sustainable Urban Design / Landscape','Urban Waterfronts'],
  ['UBM',36,2,'2025','Behavioral Mapping / Computer Vision','Pedestrian Movement'],
  ['IUS',36,2,'2025','Mixed Reality / Participatory Design','Urban Co-Design'],
  ['FIR',20,3,'2026','Photography / Data Visualization','Data Representation'],
  ['RTA',20,2,'2025','Computer Vision / Physical AI','Sandtray Therapy'],
  ['ORI',36,2,'2025','Actuation / Origami / Tangible Interface','Shape Change'],
  ['FLX',32,3,'Fall 2026','Computational Design / Shape Perception / Parametric Modeling / Product Design','Shape Perception','HS-FLX-C01','GSD course'],
  ['FOC',32,2,'2024–2025','UX Design / Time Management','Attention and Time'],
  ['ROB',36,3,'2026','Structural Optimization / Digital Production','Robotic Winding']
]
// Alternate positions between rows and use the wider row for label widths.
const upperColumns = Math.ceil(data.length / 2)
const lowerColumns = data.length - upperColumns
const slots = [
  [247,354], [393,525], [563,361], [635,611], [756,313],
  [836,499], [921,231], [1045,358], [1160,579]
]
const modes = [
  ['Physical','Digital',['ROB','ORI','ISL','FOC','RTA','IUS','FLX','UBM','FIR']],
  ['Spatial','Engineering',['ISL','UBM','IUS','FIR','FLX','ORI','RTA','FOC','ROB']],
  ['Research','Practical',['UBM','FIR','FLX','IUS','ORI','FOC','RTA','ISL','ROB']]
]
let mode = 1
let active = null
let frame = 0, lastFrame = 0, movement = null
let pointerX = 0, pointerY = 0
let scale, offsetX, offsetY, compact, stageWidth, stageHeight

const options = document.createElement('div')
options.className = 'axis-options'
options.setAttribute('role','group')
options.setAttribute('aria-label','Project order')
stage.insertBefore(options,field)
const buttons = modes.map(([from,to],i) => {
  const button = document.createElement('button')
  button.innerHTML = '<span>'+from+'</span><i aria-hidden="true"></i><span>'+to+'</span>'
  button.setAttribute('aria-label',from+' – '+to)
  button.setAttribute('aria-pressed',i===mode)
  button.onclick = () => changeMode(i)
  options.append(button)
  return button
})

const ticks = [...svg.querySelectorAll('circle:not([id])')]
function svgNode(tag,attrs) {
  const node = document.createElementNS(svg.namespaceURI,tag)
  for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,value)
  svg.insertBefore(node,svg.querySelector('#origin'))
  return node
}
const leader = svgNode('line',{stroke:'black','stroke-dasharray':'4 3'})
const year = svgNode('text',{'font-size':16})

const points = data.map(([id,diameter,tick,time,keywords,topic,coverTile,course],index) => {
  const [name,,detailPath] = projects[id]
  const destination = new URL('../../'+detailPath,location.href)
  destination.searchParams.set('from','coordinate')
  const link = document.createElement('a')
  link.className = 'cover'
  link.href = destination.href
  link.dataset.projectDetail = ''
  link.dataset.key = id
  link.setAttribute('aria-label',name)
  link.innerHTML = '<span class="cover-title"></span><div class="project-popup"><img alt=""><article><strong></strong></article></div>'
  const title = link.querySelector('.cover-title')
  title.textContent = name
  const popup = link.querySelector('.project-popup')
  const image = popup.querySelector('img')
  image.style.aspectRatio = coverTile ? home[coverTile][2]+' / '+home[coverTile][3] : '4 / 3'
  image.src = coverTile ? '../../'+coverTiles[coverTile] :
    '../../assets/project-covers/'+id+'.gif'+(id==='IUS' ? '?v=88793c42' : '')
  const article = popup.querySelector('article')
  article.querySelector('strong').textContent = name
  for (const [label,value] of [['Keywords',keywords],['Time',id==='FOC'?'Dec 2024 – May 2025':time],['For',course],['Topic',topic]]) {
    if (!value) continue
    const row = document.createElement('div')
    const text = document.createElement('span')
    text.textContent = value
    row.append(label,text)
    article.append(row)
  }
  field.append(link)
  const ray = svgNode('line',{class:'project-ray',x1:692,y1:450,stroke:'black','stroke-width':.9,'stroke-opacity':.252})
  const point = {
    id,diameter,tick,time,link,title,popup,ray,
    x:0,y:0,driftX:0,driftY:0,depth:4+(index*5%7)*.85
  }
  let previewOnTap = false
  link.onpointerenter = e => { if (e.pointerType!=='touch' && !movement) select(point) }
  link.onpointerleave = e => { if (e.pointerType!=='touch' && active===point) select(null) }
  link.onfocus = () => {
    if (link.matches(':focus-visible')) {
      if (movement) layout()
      select(point)
    }
  }
  link.onblur = () => { if (active===point) select(null) }
  link.onpointerdown = e => { previewOnTap = e.pointerType==='touch' && active!==point }
  link.onpointercancel = () => { previewOnTap = false }
  link.onclick = e => {
    if (previewOnTap && e.detail) {
      e.preventDefault()
      select(point)
    }
    previewOnTap = false
  }
  return point
})

function select(point) {
  active = point
  requestDraw()
  field.classList.toggle('inspecting',!!point)
  for (const item of points) {
    item.link.classList.toggle('open',item===point)
    item.ray.classList.toggle('muted',!!point && item!==point)
  }
  for (const [i,tick] of ticks.entries()) {
    const selected = point && (point.tick===i || (point.id==='ISL' && i===0) || (point.id==='FOC' && i===1))
    tick.setAttribute('fill',selected?'black':'white')
  }
  leader.style.display = year.style.display = point?'':'none'
  if (!point) return

  point.halfWidth = point.popup.offsetWidth/2
  point.halfHeight = point.popup.offsetHeight/2
  drawPoint(point)

  const tick = ticks[point.tick]
  const tx = tick.cx.baseVal.value, ty = tick.cy.baseVal.value
  leader.setAttribute('x1',tx)
  leader.setAttribute('y1',ty)
  const left = (point.x-offsetX)/scale < tx
  year.textContent = point.time
  year.setAttribute('x',tx+(left?12:-12))
  year.setAttribute('y',ty+(point.tick===1?-18:25))
  year.setAttribute('text-anchor',left?'start':'end')
}

function drawPoint(point) {
  const x = point.x + point.driftX
  const y = point.y + point.driftY
  point.link.style.left = x+'px'
  point.link.style.top = y+'px'
  // End at the circle perimeter even while the project is travelling.
  const dx = (x-offsetX)/scale-692, dy = (y-offsetY)/scale-450
  const length = Math.hypot(dx,dy)
  const fraction = length ? Math.max(0,1-point.radius/(scale*length)) : 0
  point.ray.setAttribute('x2',692+dx*fraction)
  point.ray.setAttribute('y2',450+dy*fraction)
  if (point!==active) return
  // Use the displayed center, including parallax. Only an edge can displace the popup.
  const cx = Math.max(point.halfWidth+8,Math.min(stageWidth-point.halfWidth-8,x))
  const cy = Math.max(point.halfHeight+8,Math.min(stageHeight-point.halfHeight-8,y))
  point.popup.style.setProperty('--shift-x',(cx-x)+'px')
  point.popup.style.setProperty('--shift-y',(cy-y)+'px')
  leader.setAttribute('x2',692+dx)
  leader.setAttribute('y2',450+dy)
}

function destinations() {
  const order = modes[mode][2]
  if (!compact) return points.map(({id}) => {
    const [x,y] = slots[order.indexOf(id)]
    return [offsetX+x*scale,offsetY+y*scale]
  })
  // Leave the two arcs clear. Reserve the tallest upper title before placing either row.
  const upperHeight = Math.max(...points.filter(p=>order.indexOf(p.id)%2===0)
    .map(p=>p.radius+p.title.offsetHeight))
  const middle = offsetY+450*scale
  const orbit = 184.662*scale
  return points.map(p => {
    const slot = order.indexOf(p.id)
    const lower = slot%2===1
    const columns = lower ? lowerColumns : upperColumns
    const column = Math.floor(slot/2)
    const stagger = column%2 * Math.min(22,Math.max(0,(stage.clientHeight-500)/10))
    return [(column+.5)*stage.clientWidth/columns,
      lower ? middle+orbit+20+p.radius+stagger : middle-orbit-24-upperHeight-stagger]
  })
}

function layout() {
  movement = null
  field.classList.remove('sorting')
  const matrix = svg.getScreenCTM()
  const bounds = stage.getBoundingClientRect()
  scale = matrix.a
  offsetX = matrix.e-bounds.left
  offsetY = matrix.f-bounds.top
  stageWidth = stage.clientWidth
  stageHeight = stage.clientHeight
  compact = stageWidth<=900 && stageHeight>stageWidth*.8
  const dotScale = compact ? .8 : Math.max(.65,scale)
  field.style.setProperty('--label-gap',(compact?5:7*scale)+'px')
  field.style.setProperty('--label-size',(compact?Math.min(12,stageWidth/34):Math.max(9,12*scale))+'px')
  field.style.setProperty('--label-width',(compact?stageWidth/upperColumns-3:Math.max(104,178*scale))+'px')
  field.style.setProperty('--popup-width',Math.min(256,stageWidth-16)+'px')
  for (const p of points) {
    p.radius = p.diameter*dotScale/2
    p.link.style.setProperty('--diameter',p.radius*2+'px')
  }
  const ends = destinations()
  points.forEach((p,i)=>{
    p.x = ends[i][0]
    p.y = ends[i][1]
    if (reducedMotion.matches) p.driftX = p.driftY = 0
    drawPoint(p)
  })
  select(active)
}

function changeMode(next) {
  if (mode===next) return
  mode = next
  select(null)
  buttons.forEach((button,i)=>button.setAttribute('aria-pressed',i===mode))
  const [from,to] = modes[mode]
  const labels = svg.querySelectorAll('#ends text')
  labels[0].textContent = from
  labels[1].textContent = to
  if (reducedMotion.matches) {
    layout()
    return
  }
  movement = {
    starts:points.map(p=>[p.x,p.y]),
    ends:destinations(),
    startTime:performance.now()
  }
  field.classList.add('sorting')
  requestDraw()
}

function requestDraw() {
  if (frame) return
  lastFrame = performance.now()
  frame = requestAnimationFrame(draw)
}

function draw(now) {
  const elapsed = Math.max(0,now-lastFrame)
  lastFrame = now
  const t = movement ? Math.max(0,Math.min(1,(now-movement.startTime)/420)) : 1
  const eased = t*t*(3-2*t)
  let following = false
  points.forEach((p,i)=>{
    if (movement) {
      const [x,y] = movement.starts[i]
      const [toX,toY] = movement.ends[i]
      p.x = x+(toX-x)*eased
      p.y = y+(toY-y)*eased
    }
    // Retain the original depth and damping while keeping the popup on the moving dot.
    const amount = reducedMotion.matches ? 0 : (active===p ? 2.5 : p.depth)*scale
    const targetX = pointerX*amount, targetY = pointerY*amount*.8
    const blend = reducedMotion.matches ? 1 : 1-Math.exp(-elapsed/(75+p.depth*6))
    p.driftX += (targetX-p.driftX)*blend
    p.driftY += (targetY-p.driftY)*blend
    if (Math.hypot(p.driftX-targetX,p.driftY-targetY)<.02) {
      p.driftX = targetX
      p.driftY = targetY
    } else following = true
    drawPoint(p)
  })
  if (movement && t===1) {
    movement = null
    field.classList.remove('sorting')
  }
  frame = movement || following ? requestAnimationFrame(draw) : 0
}

function settle() {
  pointerX = pointerY = 0
  requestDraw()
}
window.addEventListener('pointermove',e=>{
  if (e.pointerType!=='mouse' || reducedMotion.matches) return
  pointerX = 2*e.clientX/innerWidth-1
  pointerY = 2*e.clientY/innerHeight-1
  requestDraw()
},{passive:true})
document.documentElement.addEventListener('pointerleave',settle)
window.addEventListener('resize',layout)
reducedMotion.addEventListener('change',layout)
window.addEventListener('blur',()=>{
  settle()
  select(null)
})
window.addEventListener('pagehide',()=>select(null))
window.addEventListener('keydown',e=>{ if (e.key==='Escape') select(null) })
window.addEventListener('pointerdown',e=>{
  if (e.pointerType==='touch') settle()
  if (!e.target.closest('.cover')) select(null)
})
document.querySelector('#home').addEventListener('click',()=>changeMode(1))
layout()
document.fonts.ready.then(layout)
