const $ = s => document.querySelector(s)
const world = $('#world'), main = $('main'), graph = $('#graph')
const [layout, {plans, lookup}] = await Promise.all(
  ['assets/homepage/layout.json?v=flx-connections2','work/Homepage-Relations/plans.json?v=parametric-computing'].map(url => fetch(url).then(r => r.json()))
)
const ids = Object.keys(layout.home)
const project = id => id.split('-')[1]
const demo = 'HS-ORI-G02'
const tiles = {}, pointers = new Map()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const duration = ms => reduced.matches ? 0 : ms
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
const label = field => field === 'Research Topic' ? 'Topic' : field
const rect = (x,y,w,h) => ({x,y,w,h})
const el = (tag, parent, text) => {
  const n = document.createElement(tag)
  if (text) n.textContent = text
  parent.append(n)
  return n
}
let center = null, hover = null, timer, phase = 0, camera, saved, home, moving = false
let narrow, dragged = false, gesture, pointerPosition, pendingTile
$('#count').textContent = ids.length + ' images / ' + Object.keys(layout.projects).length + ' projects'

const outlines = new Map()
function overview() {
  outlines.clear()
  narrow = innerWidth <= 700
  home = {}
  const columns = innerWidth > innerHeight ? Math.max(6, Math.ceil(innerWidth / 48)) : 6
  const rows = Math.ceil(ids.length / columns)
  const top = 74
  const navigationTop = document.querySelector('.home-views')?.getBoundingClientRect().top ?? innerHeight - 94
  const cellHeight = Math.max(1, (navigationTop - 12 - top) / rows)
  ids.forEach((id,i) => {
    const [x,y,w,h] = layout.home[id]
    if (!narrow) home[id] = rect(x,y,w,h)
    else {
      const col = i%columns, row = Math.floor(i/columns)
      const cw = (innerWidth-20)/columns
      const s = Math.min((cw-7)/w, Math.max(1,cellHeight-7)/h)
      home[id] = rect(10+(col+.5)*cw-w*s/2,top+(row+.5)*cellHeight-h*s/2,w*s,h*s)
    }
  })
}
function initial(related) {
  if (narrow && !related) return {x:0,y:0,z:1}
  const z = narrow ? Math.min(1.18,innerWidth/280) :
    Math.min(innerWidth/1383,(innerHeight-116)/784)
  if (!related) {
    // Keep the lower edge of the image field clear of the two view controls.
    const bottom = innerHeight*.939 - 86
    const fit = Math.min(z,Math.max(.25,(bottom-84)/700))
    return {z:fit,x:innerWidth/2-691.5*fit,y:Math.min(innerHeight/2-450*fit,bottom-800*fit)}
  }
  return {z,x:innerWidth/2-674*z,y:innerHeight/2+8-(narrow?436:458)*z}
}
let bounds
function measureField(photos={}) {
  const boxes=Object.values({...home,...photos})
  bounds={
    left:Math.min(...boxes.map(b=>b.x)),
    right:Math.max(...boxes.map(b=>b.x+b.w)),
    top:Math.min(...boxes.map(b=>b.y)),
    bottom:Math.max(...boxes.map(b=>b.y+b.h))
  }
}
function limitPan(point) {
  const {left,right,top,bottom}=bounds
  const z=camera.z
  // At minimum zoom keep three quarters of each span visible. At high
  // zoom allow the outermost images to travel as far as screen center.
  const keepX=Math.min((right-left)*z*.76,innerWidth/2)
  const keepY=Math.min((bottom-top)*z*.76,innerHeight/2)
  point.x=clamp(point.x,keepX-right*z,innerWidth-keepX-left*z)
  point.y=clamp(point.y,keepY-bottom*z,innerHeight-keepY-top*z)
}
const spaceNote = $('#space-note')
const minZoom = .28
let noteVisible = false, noteZoom
const statement = $('#connections')
const message = statement.textContent.replace('? ','?\n')
const typed = document.createTextNode('')
const pending = document.createElement('span')
pending.textContent = message
statement.setAttribute('aria-label',statement.textContent)
statement.replaceChildren(typed,pending)
let typing, showing=false, noteHeight, revealZoom, initialTop

function updateStatement() {
  const zoomedOut = !center && !moving && camera.z<=noteZoom*(noteVisible ? 1.08 : 1)
  // Use the final on-screen composition, independent of gesture order or direction.
  const clusterY = camera.y+(bounds.top+bounds.bottom)*camera.z/2
  const showNote = zoomedOut && clusterY<=innerHeight*(noteVisible ? .46 : .4)
  if (showNote!==noteVisible) {
    noteVisible=showNote
    spaceNote.setAttribute('aria-hidden',String(!showNote))
  }
  const top = camera.y+bounds.top*camera.z
  const space = top-noteHeight-58
  // A small buffer keeps a trackpad gesture near the threshold from restarting the sentence.
  const scaledDown = camera.z<=revealZoom*(showing ? 1.045 : 1)
  const pulledDown = top-initialTop >= (showing ? 24 : 36)
  const visible = !center && !moving && (scaledDown || pulledDown)
    && space>=(showing ? 14 : 19)
  if (visible) {
    const gap = Math.min(space,Math.max(34,innerHeight*.065))
    const bottom = Math.min(top-gap,innerHeight*.34)
    statement.style.transform = 'translate(-50%,calc('+bottom+'px - 100%))'
  }
  if (visible===showing) return
  showing=visible
  clearTimeout(typing)
  statement.setAttribute('aria-hidden',String(!visible))
  if (!visible) return
  let count=reduced.matches ? message.length : 0
  function type() {
    typed.data=message.slice(0,count)
    pending.textContent=message.slice(count)
    if (count===message.length) return
    const delay=message[count-1]==='?' ? 260 : message[count-1]===',' ? 110 : 30
    count++
    typing=setTimeout(type,delay)
  }
  type()
}
function paintCamera() {
  limitPan(camera)
  const {x,y,z} = camera
  world.style.transform = 'translate('+x+'px,'+y+'px) scale('+z+')'
  updateStatement()
}
function place(id,r) {
  const b = tiles[id]
  b.style.transform = 'translate('+r.x+'px,'+r.y+'px) scale('+r.w/240+')'
  const front = layout.home[id][4] === 9
  const scale = 240/r.w
  b.style.boxShadow = center ? 'none' : '0 '+scale*(front?3:1.5)+'px '+scale*(front?9:4)+'px rgb(0 0 0 / '+(front?.15:.095)+')'
}
function focusIntoView(id) {
  stopGlide()
  const b = tiles[id].getBoundingClientRect()
  camera.x += clamp(b.left,12,Math.max(12,innerWidth-b.width-12))-b.left
  camera.y += clamp(b.top,80,Math.max(80,innerHeight-b.height-(center?180:100)))-b.top
  paintCamera()
}
for (const id of ids) {
  const cover = layout.coverTiles[id]
  const b = tiles[id] = el('button',$('#images'))
  b.className = 'tile'
  const index = ids.indexOf(id)
  b.style.setProperty('--period', (6+index%7*.65)+'s')
  b.style.setProperty('--delay', -(index*2.73%11)+'s')
  b.dataset.id = id
  const img = el('img',b)
  const [name] = layout.projects[project(id)]
  img.src = cover || 'assets/homepage/'+id+'.webp'
  img.alt = name+' · '+lookup[id].title
  img.style.aspectRatio = layout.home[id][2]+'/'+layout.home[id][3]
  img.style.objectFit = 'contain'
  b.onfocus = () => {
    if (!b.matches(':focus-visible') || moving) return
    focusIntoView(id)
    if (!center) highlight(id)
  }
  b.onblur = () => { if (!center && !moving && hover===id) highlight(null) }
  b.onclick = e => { e.stopPropagation(); if (!dragged || !e.detail) select(id) }
}

// Connect the nearest groups with broad elbows, then trace only the outside.
// A coarse grid keeps small gaps between adjacent thumbnails out of the outline.
function perimeter(boxes) {
  const cell = narrow ? 6 : 10
  const pad = narrow ? 9 : 15
  const left = Math.min(...boxes.map(b=>b.x))-pad-cell
  const top = Math.min(...boxes.map(b=>b.y))-pad-cell
  const regions = boxes.map(b=>({
    l:Math.floor((b.x-pad-left)/cell), r:Math.ceil((b.x+b.w+pad-left)/cell),
    t:Math.floor((b.y-pad-top)/cell), b:Math.ceil((b.y+b.h+pad-top)/cell)
  }))
  const width = Math.max(...regions.map(b=>b.r))+2
  const height = Math.max(...regions.map(b=>b.b))+2
  const grid = new Uint8Array(width*height)
  function fill(l,t,r,b) {
    for(let y=t;y<b;y++) grid.fill(1,y*width+l,y*width+r)
  }
  for(const b of regions) fill(b.l,b.t,b.r,b.b)
  const joined = [regions.pop()]
  while(regions.length) {
    let best=Infinity, a, b
    for(const u of joined) for(const v of regions) {
      const dx=Math.max(0,u.l-v.r,v.l-u.r)
      const dy=Math.max(0,u.t-v.b,v.t-u.b)
      const cost=dx+dy+Math.min(dx,dy)*.4
      if(cost<best) { best=cost; a=u; b=v }
    }
    const x=Math.floor((a.l+a.r)/2), y=Math.floor((a.t+a.b)/2)
    const u=Math.floor((b.l+b.r)/2), v=Math.floor((b.t+b.b)/2)
    const half=Math.min(3,Math.floor(Math.min(a.r-a.l,a.b-a.t,b.r-b.l,b.b-b.t)/2))
    fill(Math.min(x,u)-half,y-half,Math.max(x,u)+half,y+half)
    fill(u-half,Math.min(y,v)-half,u+half,Math.max(y,v)+half)
    joined.push(b)
    regions.splice(regions.indexOf(b),1)
  }
  function trace() {
    let changed=true
    while(changed) {
      changed=false
      for(const step of [1,width]) {
        const length=step===1?width:height
        for(let i=0;i<grid.length/length;i++) {
          let last=-10
          for(let j=0;j<length;j++) {
            const pos=(step===1?i*width:i)+j*step
            if(!grid[pos]) continue
            if(j-last<=6 && j-last>1) {
              for(let k=1;k<j-last;k++) grid[pos-k*step]=1
              changed=true
            }
            last=j
          }
        }
      }
      for(let i=width+1;i<grid.length-width-1;i++) {
        if(!grid[i] && ((grid[i-1] && grid[i-width] && !grid[i-width-1]) ||
          (grid[i+1] && grid[i-width] && !grid[i-width+1]))) {
          grid[i]=1
          changed=true
        }
      }
    }
    const start=grid.indexOf(1), points=[]
    let p=start, dir=0
    const steps=[1,width,-1,-width], inside=[0,-1,-width-1,-width]
    do {
      const next=[(dir+3)%4,dir,(dir+1)%4].find(d=>grid[p+inside[d]])
      if(next!==dir || !points.length) points.push([p%width,Math.floor(p/width)])
      dir=next
      p+=steps[dir]
    } while(p!==start)
    return points
  }

  // Fill the cheapest inward step first. Working outwards keeps every
  // padded photograph inside and preserves large gaps between clusters.
  let corners=trace()
  while(true) {
    let best=null
    for(let i=0;i<corners.length;i++) {
      const [x,y]=corners[i]
      const [l,t]=corners.at(i-1), [r,b]=corners[(i+1)%corners.length]
      if((x-l)*(b-y)-(y-t)*(r-x)>=0) continue
      const w=Math.abs(r-l), h=Math.abs(b-t)
      const area=w*h
      if(area>90 && Math.min(w,h)>4) continue
      if(!best || area<best.area) best={area,l:Math.min(l,r),t:Math.min(t,b),r:Math.max(l,r),b:Math.max(t,b)}
    }
    if(!best) break
    fill(best.l,best.t,best.r,best.b)
    corners=trace()
  }
  const points=corners.map(([x,y])=>[left+x*cell,top+y*cell])
  const toward=(p,q)=>p.map((v,j)=>v+clamp((q[j]-v)/2,-14,14))
  return points.map((p,i)=>(i?'L':'M')+toward(p,points.at(i-1))+' Q'+p+' '+toward(p,points[(i+1)%points.length])).join(' ')+'Z'
}
// Only a real pointer move or the end of a camera gesture chooses a tile.
// Scaling and drifting tiles can fire enter/leave without any mouse movement.
function cancelHover() {
  clearTimeout(timer)
  pendingTile=null
}
function clearPointer() {
  pointerPosition=null
  cancelHover()
  if (!center && !moving && hover) highlight(null)
}
function canHover() {
  return pointerPosition && !center && !moving && !pointers.size && !inertia && !wheelFrame
}
function tileUnderPointer() {
  const {x,y}=pointerPosition
  return document.elementFromPoint(x,y)?.closest('.tile')?.dataset.id || null
}
function updateHover() {
  if (!canHover()) return
  const id=tileUnderPointer()
  if (id===pendingTile && id) return
  cancelHover()
  if (id===hover) return
  if (!id) {
    highlight(null)
    return
  }
  // A short dwell filters flyovers. Moving within one tile never restarts it.
  pendingTile=id
  timer=setTimeout(()=>{
    pendingTile=null
    if (!canHover()) return
    const hit=tileUnderPointer()
    if (hit!==hover) highlight(hit)
  },45)
}
document.documentElement.addEventListener('pointerleave',clearPointer)
window.addEventListener('blur',()=>{
  pointers.clear()
  stopGlide()
  clearPointer()
})
window.addEventListener('pointercancel',clearPointer)
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) clearPointer()
})
function highlight(id) {
  cancelHover()
  hover=id
  world.classList.toggle("still",!!id)
  const active=[], caption=$('#caption')
  caption.replaceChildren()
  const outline=$('#outline')
  outline.style.opacity=id?1:0
  if (id) {
    const [title,sub]=layout.projects[project(id)]
    el('b',caption,title)
    el('span',caption,sub)
  }
  for (const key of ids) {
    const b=tiles[key], same=id && project(id)===project(key)
    let r=home[key]
    if (id===demo && !narrow && layout.hover[key]) r=rect(...layout.hover[key])
    else if (id===key) {
      const s=Math.min(1.65,170/Math.max(r.w,r.h))
      r=rect(r.x-r.w*(s-1)/2,r.y-r.h*(s-1)/2,r.w*s,r.h*s)
    }
    if (same) active.push(r)
    place(key,r)
    b.style.opacity=!id || same ? 1 : .145
    b.classList.toggle('active',!!same)
    b.classList.toggle('hot',key===id)
  }
  if (id) {
    if (!outlines.has(id)) outlines.set(id,id===demo && !narrow ? layout.outline : [0,0,perimeter(active)])
    const [x,y,path]=outlines.get(id)
    outline.innerHTML='<path transform="translate('+x+' '+y+')" d="'+path+'"/>'
  }
}

function ink(parent) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  parent.append(svg)
  return svg
}
function line(svg,x,y,u,v,blue,ports=true) {
  const color=blue?'#284a9d':'#24231e'
  const point=(a,b)=>a+','+b
  for (let pass=0;pass<2;pass++) {
    let path='M'+point(x,y)
    const steps=Math.ceil(Math.hypot(u-x,v-y)/4)
    for(let j=1;j<steps;j++) {
      const t=j/steps, noise=Math.sin(j*47+v)*.32+pass*Math.sin(t*8)*.85
      path+='L'+point(x+(u-x)*t+noise,y+(v-y)*t+noise)
    }
    const p=document.createElementNS(svg.namespaceURI,'path')
    p.setAttribute('d',path+'L'+point(u,v))
    p.setAttribute('stroke',color)
    p.setAttribute('stroke-width',pass?.65:blue?1.5:1)
    p.setAttribute('opacity',pass?.45:blue?1:.78)
    svg.append(p)
  }
  if (blue && ports) for(const [cx,cy] of [[x,y],[u,v]]) {
    for(const r of [2,4]) {
      const c=document.createElementNS(svg.namespaceURI,'circle')
      for(const [k,val] of Object.entries({cx,cy,r,stroke:color,fill:r===2?color:'none'})) c.setAttribute(k,val)
      svg.append(c)
    }
  }
}
// Follow a straight edge when clear. Otherwise use the shortest visible
// segments through points just outside the card corners.
function connect(svg,start,end,boxes) {
  const obstacles=Object.values(boxes)
  function clear([x,y],[u,v]) {
    return obstacles.every(b=>{
      let lo=0, hi=1
      for(const [a,d,min,max] of [[x,u-x,b.x-3,b.x+b.w+3],[y,v-y,b.y-3,b.y+b.height+3]]) {
        if(!d) {
          if(a<min || a>max) return true
        } else {
          const t=(min-a)/d, q=(max-a)/d
          lo=Math.max(lo,Math.min(t,q))
          hi=Math.min(hi,Math.max(t,q))
        }
      }
      return lo>=hi
    })
  }
  const sign=Math.sign(end[0]-start[0])
  const a=[start[0]+sign*10,start[1]], b=[end[0]-sign*10,end[1]]
  if(clear(a,b)) return line(svg,...start,...end,true)
  const points=[a,b]
  for(const r of obstacles) for(const x of [r.x-14,r.x+r.w+14])
    for(const y of [r.y-14,r.y+r.height+14]) points.push([x,y])
  const dist=points.map(()=>Infinity),prev=[],done=new Set()
  dist[0]=0
  while(done.size<points.length) {
    let i=-1
    for(let j=0;j<points.length;j++) if(!done.has(j) && (i<0 || dist[j]<dist[i])) i=j
    if(i===1 || !isFinite(dist[i])) break
    done.add(i)
    points.forEach(([x,y],j)=>{
      const cost=dist[i]+Math.hypot(x-points[i][0],y-points[i][1])+20
      if(cost<dist[j] && clear(points[i],points[j])) {
        dist[j]=cost
        prev[j]=i
      }
    })
  }
  const route=[b,end]
  for(let i=prev[1];i!==undefined;i=prev[i]) route.unshift(points[i])
  route.unshift(start)
  for(let i=1;i<route.length;i++) line(svg,...route[i-1],...route[i],true,false)
  for(const [cx,cy] of [start,end]) {
    for(const r of [2,4]) {
      const c=document.createElementNS(svg.namespaceURI,'circle')
      for(const [k,val] of Object.entries({cx,cy,r,stroke:'#284a9d',fill:r===2?'#284a9d':'none'})) c.setAttribute(k,val)
      svg.append(c)
    }
  }
}
function buildGraph(id) {
  graph.replaceChildren()
  const {cards,branches,edges,starts}=plans[id]
  const links=ink(graph), boxes={}, photos={}
  const slots={[id]:[674,430]}
  const positions={
    project:[[355,605],[133,292]],
    method:[[965,222],[1230,269],[1495,240]],
    extension:[[965,646],[1230,656],[1495,655],[1760,480]]
  }
  for(const [name,list] of Object.entries(branches)) list.forEach((key,i)=>slots[key]=positions[name][i])
  // A branch reached via a project card must grow from that card's column.
  // Keep one horizontal step per actual edge, even beyond the viewport.
  const indirect=['method','extension'].filter(n=>branches[n].length && starts[n]!==id)
  // If the seed has only one neighbor, wrap the next hop above it.
  // Keep the actual edge sequence; the two project cards flank the seed.
  const wrap=edges.filter(e=>e.source===id).length===1
  if(wrap) {
    const [first,second]=branches.project
    slots[first]=[376,216]
    if(second) slots[second]=[972,216]
    for(const name of indirect) {
      const parent=starts[name]
      const side=parent===first && second ? -1 : 1
      const fork=indirect.filter(n=>starts[n]===parent).length>1
      const upper=fork && name==='method'
      const row=upper?226:646
      branches[name].forEach((key,i)=>{
        const offset=(!second?298:552)+265*i
        slots[key]=[674+side*offset,row]
      })
    }
  } else if(indirect.length) {
    const [first,second]=branches.project
    slots[first]=[385,430]
    const fromFirst=indirect.filter(n=>starts[n]===first)
    if(second) slots[second]=[120,fromFirst.length===1?235:430]
    for(const name of indirect) {
      const parent=starts[name]
      const [x,y]=slots[parent]
      const siblings=indirect.filter(n=>starts[n]===parent)
      let row=y
      if(siblings.length===2) row=name==='method'?(parent===first?48:226):(parent===first?812:645)
      else if(parent===first && second) row=634
      branches[name].forEach((key,i)=>slots[key]=[x-265*(i+1),row])
    }
  }
  const positionsByImage=layout.connectionPositions?.[id]
  Object.assign(slots,positionsByImage)
  for(const [key,fields] of Object.entries(cards)) {
    const exact=id===demo && layout.cards[key]
    const r=layout.home[key], central=key===id
    const w=exact?exact[2]:central?228:192
    const h=Math.min(central?230:205,(w-6)*r[3]/r[2])
    const imageWidth=Math.min(w-6,h*r[2]/r[3])
    const card=el(central?'a':'div',graph)
    card.className='card'
    card.dataset.id=key
    card.style.width=w+'px'
    card.style.paddingTop=h+4+'px'
    card.style.setProperty('--photo',h+4+'px')
    const rows={Project:el('strong',card,fields.Project)}
    rows.Project.style.fontSize=(central?15:exact && key==='HS-FIR-G01'?11:11.5)+'px'
    rows.Project.style.whiteSpace='normal'
    for(const [field,value] of Object.entries(fields)) {
      if(field==='Project') continue
      const row=rows[field]=el('div',card,label(field))
      el('span',row,value)
      if(row.offsetHeight>18 && exact) {
        row.style.marginInline='-1.5px'
        row.style.fontSize='9.5px'
      }
    }
    const height=card.offsetHeight
    const [x,y]=exact || [slots[key][0]-w/2,!wrap && slots[key][0]<200 && indirect.length ? slots[key][1]-height/2 : clamp(slots[key][1]-height/2,86,825-height)]
    card.style.left=x+'px'
    card.style.top=y+'px'
    card.classList.toggle('central',central)
    const border=ink(card)
    line(border,-5,-2,w+5,-2)
    line(border,w+2,-5,w+2,height+5)
    line(border,-4,height+2,w+5,height+2)
    line(border,-2,-5,-2,height+5)
    boxes[key]={x,y,w,height,rows,card}
    photos[key]=rect(x+(w-imageWidth)/2,y+4,imageWidth,h)
    if(central) {
      const link=el('a',graph,'View project')
      const detail=new URL(layout.projects[project(key)][2],location.href)
      if (new URLSearchParams(location.search).get('from')==='coordinate') detail.searchParams.set('from','coordinate')
      for(const entry of [card,link]) {
        entry.href=detail.href
        entry.dataset.projectDetail=''
        entry.draggable=false
        entry.addEventListener('click',zoomProjectPhoto)
      }
      card.tabIndex=-1
      tiles[key].setAttribute('aria-description','View project')
      link.style.left=x+w-link.offsetWidth+'px'
      link.style.top=y+height+15+'px'
    }
  }
  const mid=(b,f)=>b.y+b.rows[f].offsetTop+b.rows[f].offsetHeight/2
  // Shorten steep outer links using the actual field positions. Move the
  // whole branch together so its later links retain their original angles.
  if(wrap) for(const name of indirect) {
    const branch=branches[name]
    const {source,target,field}=edges.find(e=>e.target===branch[0])
    const gap=mid(boxes[target],field)-mid(boxes[source],field)
    if(gap<=240) continue
    let lift=Math.min(gap-220,slots[target][1]-470)
    for(const key of branch) {
      const b=boxes[key]
      lift=Math.min(lift,b.y-(key===target?134:86))
      for(const [other,a] of Object.entries(boxes)) {
        if(branch.includes(other) || a.y>=b.y || a.x+a.w+20<b.x || b.x+b.w+20<a.x) continue
        lift=Math.min(lift,b.y-a.y-a.height-(key===target?84:36))
      }
    }
    if(lift<=0) continue
    for(const key of branch) {
      const b=boxes[key]
      b.y-=lift
      b.card.style.top=b.y+'px'
      photos[key].y-=lift
    }
  }
  for(const {source,target,field,why} of edges) {
    const a=boxes[source],b=boxes[target],right=b.x>a.x
    connect(links,[a.x+(right?a.w:0),mid(a,field)],[b.x+(right?0:b.w),mid(b,field)],boxes)
    tiles[target].setAttribute('aria-description',why)
  }
  const notes={project:[344,479,-5],method:[604,249,-5],extension:[584,645,3]}
  for(const [name,list] of Object.entries(branches)) {
    if (!list.length) continue
    const {source,field}=edges.find(e=>e.target===list[0])
    const [x,y,angle]=notes[name]
    const n=el('span',graph,label(field)+': '+cards[source][field])
    n.className='note'
    n.style.transform='rotate('+angle+'deg)'
    n.style.fontSize=Math.min(23,23*(name==='project'?182:245)/n.offsetWidth)+'px'
    if(wrap && name==='project') {
      n.style.left=674-n.offsetWidth/2+'px'
      n.style.top=Math.min(boxes[id].y-76,175)+'px'
      continue
    }
    if (source!==id || positionsByImage?.[list[0]]) {
      const dest=boxes[list[0]]
      n.style.left=dest.x+(dest.w-n.offsetWidth)/2+'px'
      n.style.top=dest.y-48+'px'
      continue
    }
    n.style.left=Math.min(x,(name==='project'?535:813)-n.offsetWidth)+'px'
    n.style.top=(id===demo?y:name==='project'?Math.min(y,boxes[list[0]].y-45):name==='method'?Math.min(y,boxes[id].y-55):Math.max(y,boxes[id].y+boxes[id].height+62))+'px'
  }
  return photos
}

const wait = ms => new Promise(resolve=>setTimeout(resolve,duration(ms)))
async function transition(next, instant=false) {
  stopGlide()
  world.classList.add('still')
  const token=++phase
  cancelHover()
  const previous=center
  if (!center && next) saved={...camera}
  moving=true
  hover=null
  pointerPosition=null
  center=next
  updateStatement()
  const cards=next?plans[next].cards:{}
  $('#caption').replaceChildren()
  $('#outline').style.opacity=0
  $('#count').hidden=!!next
  $('#back').hidden=!next
  const opacity=getComputedStyle(graph).opacity
  graph.getAnimations().forEach(a=>a.cancel())
  graph.style.opacity=0
  if(previous && !instant) graph.animate([{opacity},{opacity:0}],duration(155))
  for(const id of ids) {
    const b=tiles[id]
    b.tabIndex=!next || cards[id]?0:-1
    b.style.pointerEvents=next && !cards[id]?'none':'auto'
    b.style.opacity=!next?1:cards[id]?1:.08
    b.classList.toggle('active',!!cards[id])
    b.classList.toggle('hot',id===next)
    b.removeAttribute('aria-description')
  }
  if (!instant) await wait(next?270:155)
  if (token!==phase) return
  const before=Object.fromEntries(ids.map(id=>[id,tiles[id].getBoundingClientRect()]))
  const photos=next?buildGraph(next):{}
  measureField(photos)
  if(!next) graph.replaceChildren()
  camera=next?initial(true):saved || initial(false)
  paintCamera()
  const ms=instant?0:duration(next?720:570)
  const flights=[]
  for(const id of ids) {
    const b=tiles[id], r=before[id]
    b.getAnimations().forEach(a=>a.cancel())
    b.style.transition='none'
    place(id,photos[id] || home[id])
    const start='translate('+((r.left-camera.x)/camera.z)+'px,'+((r.top-camera.y)/camera.z)+'px) scale('+r.width/(240*camera.z)+')'
    if(ms) flights.push(b.animate([{transform:start},{transform:b.style.transform}],
      {duration:ms,easing:'cubic-bezier(.48,0,.16,1)',fill:'backwards'}))
  }
  await Promise.allSettled(flights.map(a=>a.finished))
  if(token!==phase) return
  for(const b of Object.values(tiles)) b.style.transition=''
  graph.style.opacity=1
  if(next && !instant) {
    graph.animate([{opacity:0},{opacity:1}],duration(230))
    for(const p of graph.querySelectorAll(':scope > svg path')) {
      const len=p.getTotalLength()
      p.animate([{strokeDasharray:len+'px',strokeDashoffset:len},{strokeDasharray:len+'px',strokeDashoffset:0}],{duration:duration(380),easing:'ease-out'})
    }
    for(const n of graph.querySelectorAll('.note')) n.animate([{opacity:0},{opacity:1}],{delay:duration(190),duration:duration(240),fill:'backwards'})
  }
  moving=false
  updateStatement()
  world.classList.toggle("still",!!next)
  if (!next) updateHover()
  if (document.activeElement.matches('.tile:focus-visible')) tiles[next || previous]?.focus({preventScroll:true})
}
// Enlarge the central photo underneath the shared page fade.
function zoomProjectPhoto(event) {
  if(moving || (dragged && event.detail)) { event.preventDefault(); return }
  if(event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || reduced.matches) return
  stopGlide()
  const photo=tiles[center]
  if(!photo) return
  const r=photo.getBoundingClientRect()
  const scale=Math.min(1.5,innerWidth*.9/r.width,innerHeight*.8/r.height)
  const width=r.width*scale, height=r.height*scale
  const x=(innerWidth-width)/2, y=(innerHeight-height)/2
  const end='translate('+((x-camera.x)/camera.z)+'px,'+((y-camera.y)/camera.z)+'px) scale('+width/(240*camera.z)+')'
  photo.animate([{transform:photo.style.transform},{transform:end}],
    {duration:360,easing:'cubic-bezier(.32,0,.16,1)'})
}
function select(id) {
  if (moving || !plans[id]) return
  if (id===center) {
    graph.querySelector('.central').click()
    return
  }
  const state={saved:center?saved:camera}
  // Only an entry opened from the overview has an overview to go back to.
  if (!center || history.state?.id) state.id=id
  if(center) history.replaceState(state,'','#'+id)
  else history.pushState(state,'','#'+id)
  transition(id)
}
function back() {
  if(center) {
    if(history.state?.id) history.back()
    else { history.replaceState(null,'',location.pathname); transition(null) }
  }
}
window.onpopstate=()=>{
  const id=location.hash.slice(1)
  transition(plans[id]?id:null)
}
$('#back').onclick=back
$('#home').onclick=()=>{
  stopGlide()
  if(center) {
    saved=initial(false)
    back()
    return
  }
  const from=getComputedStyle(world).transform
  camera=initial(false)
  paintCamera()
  highlight(null)
  if(!reduced.matches) {
    world.getAnimations().forEach(a=>a.cancel())
    world.animate([{transform:from,opacity:.72},{transform:world.style.transform,opacity:1}],
      {duration:460,easing:'cubic-bezier(.22,.68,.24,1)'})
  }
}
window.onkeydown=e=>{
  if(e.key==='Escape' && !$(':popover-open')) {
    if(center) back()
    else highlight(null)
  }
}
main.onclick=e=>{
  if(dragged && e.detail) { e.preventDefault(); return }
  if(e.target.closest('a')) return
  const card=e.target.closest('.card')
  if(card) select(card.dataset.id)
  else back()
}
let inertia=0, sample, vx=0, vy=0, target, coasting=false
let wheelFrame=0, wheelTarget, wheelX, wheelY, wheelTime, smoothing
function stopGlide() {
  cancelAnimationFrame(wheelFrame)
  wheelFrame=0
  cancelAnimationFrame(inertia)
  inertia=0
  target=null
  coasting=false
  vx=vy=0
}
// The pointer and the released glide drive the same target. Keep the
// time constant independent of the display's refresh rate.
function follow(x,y) {
  target={x,y}
  limitPan(target)
  if(inertia) return
  let last=performance.now()
  function tick(now) {
    const dt=Math.max(0,now-last)
    last=now
    if(coasting) {
      const decay=Math.exp(-dt/190)
      target.x+=vx*190*(1-decay)
      target.y+=vy*190*(1-decay)
      const {x,y}=target
      limitPan(target)
      if(target.x!==x) vx=0
      if(target.y!==y) vy=0
      vx*=decay
      vy*=decay
      coasting=Math.hypot(vx,vy)>.025
    }
    const amount=1-Math.exp(-dt/130)
    camera.x+=(target.x-camera.x)*amount
    camera.y+=(target.y-camera.y)*amount
    if(!coasting && Math.hypot(target.x-camera.x,target.y-camera.y)<.15) {
      Object.assign(camera,target)
      inertia=0
    } else inertia=requestAnimationFrame(tick)
    paintCamera()
    if (!inertia) updateHover()
  }
  inertia=requestAnimationFrame(tick)
}
function zoom(x,y,z,base=camera,fromX=x,fromY=y) {
  z=clamp(z,minZoom,3.5)
  camera={x:x-(fromX-base.x)*z/base.z,y:y-(fromY-base.y)*z/base.z,z}
  paintCamera()
}
// Interpolate magnification in log space so opposite gestures feel symmetric.
function stepWheel(now) {
  const dt=Math.max(0,now-wheelTime)
  wheelTime=now
  const gap=Math.log(wheelTarget/camera.z)
  const remaining=gap*Math.exp(-dt/smoothing)
  const done=Math.abs(remaining)<.0001
  zoom(wheelX,wheelY,done ? wheelTarget : wheelTarget*Math.exp(-remaining))
  wheelFrame=done ? 0 : requestAnimationFrame(stepWheel)
  if (done) updateHover()
}
main.addEventListener('wheel',e=>{
  e.preventDefault()
  if(moving || pointers.size) return
  cancelHover()
  pointerPosition={x:e.clientX,y:e.clientY}
  if(inertia) stopGlide()
  if(hover) highlight(null)
  const unit=e.deltaMode===1 ? 16 : e.deltaMode===2 ? innerHeight : 1
  const dx=e.deltaX*unit, dy=e.deltaY*unit
  if(!e.ctrlKey && (e.shiftKey || Math.abs(dx)>Math.abs(dy))) {
    stopGlide()
    camera.x-=e.shiftKey ? dy || dx : dx
    if(!e.shiftKey) camera.y-=dy
    paintCamera()
    updateHover()
    return
  }
  if(!dy) return updateHover()
  wheelX=e.clientX
  wheelY=e.clientY
  smoothing=e.ctrlKey ? 24 : unit!==1 || Math.abs(dy)>=50 ? 82 : 42
  const change=clamp(-dy*(e.ctrlKey ? .01 : .0016),-.22,.22)
  // Discard residual motion as soon as the user reverses direction.
  const base=wheelFrame && (wheelTarget-camera.z)*change>0 ? wheelTarget : camera.z
  wheelTarget=clamp(base*Math.exp(change),minZoom,3.5)
  if(reduced.matches) {
    stopGlide()
    zoom(wheelX,wheelY,wheelTarget)
    updateHover()
  } else if(!wheelFrame) {
    wheelTime=performance.now()
    wheelFrame=requestAnimationFrame(stepWheel)
  }
},{passive:false})
function fingers() {
  const [a,b=a]=pointers.values()
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)||1,base:{...camera}}
}
main.onpointerdown=e=>{
  if(e.button!==0 || moving) return
  cancelHover()
  pointerPosition=null
  stopGlide()
  sample={x:e.x,y:e.y,t:e.timeStamp}
  if(!pointers.size) dragged=false
  pointers.set(e.pointerId,e)
  gesture=fingers()
  if(pointers.size>1) dragged=true
}
window.addEventListener('pointermove',e=>{
  if(e.pointerType!=='touch') pointerPosition={x:e.clientX,y:e.clientY}
  if(!pointers.has(e.pointerId)) {
    if(e.pointerType!=='touch') updateHover()
    return
  }
  pointers.set(e.pointerId,e)
  const {x,y,d}=fingers()
  if(!dragged && Math.hypot(x-gesture.x,y-gesture.y)<5) return
  dragged=true
  if(!center && pointers.size===1 && sample) {
    const dt=Math.max(8,e.timeStamp-sample.t)
    vx=.35*vx+.65*clamp((x-sample.x)/dt,-1.6,1.6)
    vy=.35*vy+.65*clamp((y-sample.y)/dt,-1.6,1.6)
    sample={x,y,t:e.timeStamp}
  }
  if(main.hasPointerCapture(e.pointerId)===false) main.setPointerCapture(e.pointerId)
  if(hover) highlight(null)
  if(pointers.size===1 && e.pointerType==='mouse' && !reduced.matches) {
    follow(gesture.base.x+x-gesture.x,gesture.base.y+y-gesture.y)
    gesture={x,y,d,base:{...target,z:camera.z}}
  } else {
    zoom(x,y,gesture.base.z*d/gesture.d,gesture.base,gesture.x,gesture.y)
    gesture=fingers()
  }
})
function release(e) {
  if(!pointers.delete(e.pointerId)) return
  if(pointers.size) {
    gesture=fingers()
    sample=null
  } else if(dragged && !center && !moving && !reduced.matches && sample &&
    e.type==='pointerup' && e.timeStamp-sample.t<85 && Math.hypot(vx,vy)>.06) {
    coasting=true
    follow(target?.x ?? camera.x,target?.y ?? camera.y)
  } else if (dragged && e.type==='pointerup') updateHover()
}
window.addEventListener('pointerup',release)
window.addEventListener('pointercancel',release)
function reset() {
  stopGlide()
  overview()
  measureField()
  camera=initial(false)
  noteZoom=Math.max(minZoom+.02,camera.z*.55)
  initialTop=camera.y+bounds.top*camera.z
  noteHeight=statement.offsetHeight
  revealZoom=Math.min(innerWidth*.59/(bounds.right-bounds.left),camera.z*.9)
  saved={...camera}
  paintCamera()
  highlight(null)
  if(center) transition(center,true)
  else { phase++; moving=false }
}
await Promise.all([document.fonts.ready,document.fonts.load('23px Caveat')])
reset()
world.getBoundingClientRect()
world.classList.add('ready')
document.dispatchEvent(new Event('home-ready'))
const entry=location.hash.slice(1)
if (entry === 'projects') {
  location.replace('projects.html' + location.search)
}
if(plans[entry]) {
  saved=history.state?.saved || camera
  transition(entry,true)
}
window.onresize=reset
