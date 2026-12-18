const thumbnails = Array.from(document.querySelectorAll('.tiles a'));
const viewer = document.querySelector('.project-gallery-viewer');
const track = viewer.querySelector('.slide-track');
const counter = viewer.querySelector('#counter');
let current = 0;
let opener;

let session = 0;
let pending = 0;
let sliding = false;
const cache = new Map();

function wrap(index) {
  return (index + thumbnails.length) % thumbnails.length;
}

function slideAt(index) {
  if (cache.has(index)) return cache.get(index);
  const item = thumbnails[index];
  const image = new Image();
  image.className = 'original';
  image.alt = item.getAttribute('aria-label').replace(/^Open /, '').split(', image ')[0];
  image.src = item.href;
  const slide = document.createElement('div');
  slide.className = 'slide';
  slide.append(image);
  cache.set(index, slide);
  return slide;
}

function updatePosition(index) {
  current = index;
  counter.textContent = (current + 1) + ' / ' + thumbnails.length;
  const neighbors = [wrap(index - 1), index, wrap(index + 1)];
  for (const key of cache.keys()) {
    if (!neighbors.includes(key)) cache.delete(key);
  }
  neighbors.forEach(slideAt);
}

async function step(direction) {
  pending += direction;
  if (sliding) return;
  sliding = true;
  const activeSession = session;
  while (pending && viewer.open && activeSession === session) {
    const move = Math.sign(pending);
    pending -= move;
    const index = wrap(current + move);
    const next = slideAt(index);
    await next.firstElementChild.decode().catch(() => {});
    if (!viewer.open || activeSession !== session) return;
    viewer.classList.remove('show-info');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (move > 0) track.append(next);
      else track.prepend(next);
      const start = move > 0 ? '0%' : '-100%';
      const end = move > 0 ? '-100%' : '0%';
      const animation = track.animate(
        [{ transform: 'translateX(' + start + ')' }, { transform: 'translateX(' + end + ')' }],
        { duration: 300, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'both' }
      );
      await animation.finished.catch(() => {});
      if (!viewer.open || activeSession !== session) return;
      animation.cancel();
    }
    track.replaceChildren(next);
    updatePosition(index);
  }
  sliding = false;
}

for (const [index, item] of thumbnails.entries()) {
  item.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    opener = item;
    session++;
    track.replaceChildren(slideAt(index));
    updatePosition(index);
    viewer.showModal();
  });
}
viewer.querySelector('.previous').addEventListener('click', () => step(-1));
viewer.querySelector('.next').addEventListener('click', () => step(1));
viewer.querySelector('.close').addEventListener('click', () => viewer.close());
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
viewer.addEventListener('close', () => {
  session++;
  pending = 0;
  sliding = false;
  track.getAnimations().forEach(animation => animation.cancel());
  viewer.classList.remove('show-info');
  cache.clear();
  opener?.focus({ preventScroll: true });
});

track.addEventListener('pointerup', event => {
  if (event.pointerType === 'touch' && event.target.matches('.original')) {
    viewer.classList.toggle('show-info');
  }
});
