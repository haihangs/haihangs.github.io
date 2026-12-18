function setPortfolioLinks(header, coordinate) {
  for (const page of ['projects', 'about']) {
    const link = header.querySelector('.' + page + '-link');
    const url = new URL('../../' + page + '.html', document.currentScript.src);
    if (url.pathname === location.pathname) {
      link.setAttribute('aria-current', 'page');
      link.href = '#';
    } else {
      if (coordinate) url.searchParams.set('from', 'coordinate');
      link.href = url.href;
    }
  }
}

// The inline simulator uses the host project's header.
if (document.currentScript.hasAttribute('data-homepage')) {
  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <button class="site-header__name" id="home">HAIHANG SUN</button>
    <nav class="site-header__items">
      <a class="projects-link">PROJECTS</a>
      <a class="about-link">ABOUT</a>
      <button popovertarget="contact">CONTACT</button>
    </nav>
  `;
  setPortfolioLinks(header, document.currentScript.hasAttribute('data-coordinate'));
  document.body.prepend(header);
} else if (!(window.self !== window.top && document.body.hasAttribute('data-embedded-tool'))) {
  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <a class="site-header__name">HAIHANG SUN</a>
    <div class="site-header__items">
      <a class="projects-link">PROJECTS</a>
      <a class="about-link">ABOUT</a>
      <a href="#contact">CONTACT</a>
    </div>
  `;
  const home = header.querySelector('.site-header__name');
  // Keep the source on this history entry so tabs and direct visits stay independent.
  const detail = new URL(location.href);
  const fromCoordinate = detail.searchParams.get('from') === 'coordinate' ||
    history.state?.portfolioHome === 'coordinate';
  if (detail.searchParams.get('from') === 'coordinate') {
    detail.searchParams.delete('from');
    history.replaceState({...history.state, portfolioHome:'coordinate'}, '', detail);
  }
  const destination = fromCoordinate ? '../../work/tools/axis.html#b' : '../../homepage.html';
  setPortfolioLinks(header, fromCoordinate);
  home.href = new URL(destination, document.currentScript.src).href;
  document.querySelector('main').before(header);
  if (!document.body.hasAttribute('data-embedded-tool')) {
    const syncHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 0);
    syncHeader();
    window.addEventListener('scroll', syncHeader, { passive: true });
    window.addEventListener('pageshow', syncHeader);
  }
}
