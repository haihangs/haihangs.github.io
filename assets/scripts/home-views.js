// Run before first paint so a returning view never flashes at full opacity.
{
  const base = new URL('../../', document.currentScript.src)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const root = document.documentElement
  const key = 'home-view-entry'
  function reveal() {
    root.classList.remove('home-entering')
  }
  try {
    const entry = JSON.parse(sessionStorage.getItem(key))
    sessionStorage.removeItem(key)
    if (entry?.path === location.pathname && Date.now()-entry.time < 10000 && !reducedMotion.matches) {
      root.classList.add('home-entering')
      document.addEventListener('home-ready',()=>requestAnimationFrame(()=>requestAnimationFrame(reveal)),{once:true})
      setTimeout(reveal,1500)
    }
  } catch {}
  window.addEventListener('pageshow',event=>{
    if (event.persisted) {
      root.classList.remove('home-leaving')
      reveal()
    }
  })
  document.addEventListener('DOMContentLoaded',()=>{
    const nav = document.createElement('nav')
    nav.className = 'home-views'
    nav.setAttribute('aria-label','Project views')
    nav.innerHTML = `
      <a class="view-images" href="${new URL('homepage.html',base)}">
        <span class="image-symbol" aria-hidden="true"></span>
        <span class="view-label">ALL IMAGES</span>
      </a>
      <a class="view-coordinate" href="${new URL('work/tools/axis.html#b',base)}">
        <span class="coordinate-symbol" aria-hidden="true"><i></i></span>
        <span class="view-label">COORDINATE</span>
      </a>`
    const stage = document.querySelector('.axis-view')
    const symbol = nav.querySelector('.image-symbol')
    for (const [x,y] of [[33,9],[22,33],[12,13],[47,31],[22,19],[38,19],[33,37],[51,13],[13,29],[63,21]]) {
      const dot = document.createElement('i')
      dot.style.left = x+'px'
      dot.style.top = y+'px'
      symbol.append(dot)
    }
    nav.querySelector(stage?'.view-coordinate':'.view-images').setAttribute('aria-current','page')
    const container = stage || document.body
    container.append(nav)
    nav.addEventListener('click',event=>{
      const link = event.target.closest('a')
      if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      if (link.hasAttribute('aria-current')) {
        event.preventDefault()
        document.querySelector('#home').click()
        return
      }
      if (reducedMotion.matches) return
      event.preventDefault()
      if (root.classList.contains('home-leaving')) return
      root.classList.add('home-leaving')
      setTimeout(()=>{
        try {
          sessionStorage.setItem(key,JSON.stringify({path:link.pathname,time:Date.now()}))
        } catch {}
        location.assign(link.href)
      },200)
    })
  })
}
