// Only the embedded simulator shares its parent page's footer.
if (!(window.self !== window.top && document.body.hasAttribute('data-embedded-tool')) &&
    !document.querySelector('.site-footer')) {
  const footer = document.createElement('footer');
  footer.id = 'contact';
  footer.className = 'site-footer';
  footer.innerHTML = `
    <div class="site-footer__contact">
      <div class="site-footer__label">CONTACT</div>
      <div class="site-footer__items">
        <a href="mailto:haihang_sun@gsd.harvard.edu">haihang_sun@gsd.harvard.edu</a>
        <span class="site-footer__separator">/</span>
        <a href="mailto:haihangs@mit.edu">haihangs@mit.edu</a>
      </div>
      <div class="site-footer__location">Boston, Massachusetts</div>
    </div>
    <div class="site-footer__social">
      <div class="site-footer__label">SOCIAL</div>
      <div class="site-footer__items">
        <a href="https://www.instagram.com/seonhoihong210/" target="_blank" rel="noopener noreferrer">INSTAGRAM</a>
        <a href="https://www.linkedin.com/in/haihang-sun-30ab20304/" target="_blank" rel="noopener noreferrer">LINKEDIN</a>
      </div>
    </div>
    <div class="site-footer__signature">@ Haihang Sun 2026</div>
  `;
  document.querySelector('main').after(footer);
}
