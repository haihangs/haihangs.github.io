const storageKey = 'oriform.spacing.v1';
const queries = {
  mobile: '(max-width: 700px)',
  medium: '(width > 700px) and (width < 1000px)',
  desktop: '(min-width: 1000px)'
};
const sections = [
  ['封面', '.hero'],
  ['Kresling Origami', '.overview'],
  ['Design Roadmap', '.roadmap'],
  ['Simulation', '.sim-section'],
  ['Prototyping', '.prototyping'],
  ['Technical Evaluation', '.evaluation'],
  ['Adaptive Desk Lamp', '.lamp'],
  ['Data Physicalization', '.data'],
  ['Scene Physicalization', '.scene']
];
let saved = {};
try { saved = JSON.parse(localStorage.getItem(storageKey)) || {}; } catch {}
let sheet;
let mode;

function fields(section, breakpoint) {
  if (section === '.hero') {
    if (breakpoint === 'mobile') return [
      ['封面上留白', section, 'padding-top'], ['资料区上留白', '.hero-details', 'margin-top'],
      ['资料区下留白', '.hero-details', 'margin-bottom'], ['按钮上留白', '.simulate-link', 'margin-top'],
      ['封面下留白', section, 'padding-bottom']
    ];
    return [['标题距顶部', '.hero-heading', 'top'], ['资料区距顶部', '.hero-details', 'top'],
      ['动图距顶部', '.hero-model', 'top'], ['按钮距顶部', '.simulate-link', 'top'], ['封面高度', section, 'height']];
  }
  const entries = [['章节上留白', section, 'padding-top'], ['标题到分隔线', section + ' h2', 'padding-bottom']];
  const extra = [
    ['p', '正文上留白'], ['h3', '小标题上留白'], ['#simulation', '模拟器上留白']
  ];
  for (const [child, label] of extra) {
    const selector = section + ' ' + child;
    if (document.querySelector(selector)) entries.push([label, selector, 'margin-top']);
  }
  for (const image of document.querySelectorAll(section + ' img[data-figure]')) {
    entries.push([image.dataset.figure + '上留白', '#' + image.id, 'margin-top']);
  }
  entries.push(['章节下留白', section, 'padding-bottom']);
  return entries;
}

function css() {
  return Object.entries(queries).map(([bucket, query]) => {
    const rules = [];
    for (const [, section] of sections) {
      for (const [, selector, property] of fields(section, bucket)) {
        const value = saved[bucket]?.[selector + '/' + property];
        if (Number.isFinite(value)) rules.push('  ' + selector + ' { ' + property + ': ' + value + 'px !important; }');
      }
    }
    return rules.length ? '@media ' + query + ' {\n' + rules.join('\n') + '\n}' : '';
  }).filter(Boolean).join('\n\n');
}

function apply() {
  sheet.textContent = css();
  try { localStorage.setItem(storageKey, JSON.stringify(saved)); } catch {}
}

const layer = document.createElement('div');
layer.className = 'spacing-guides';
const bar = document.createElement('div');
bar.className = 'spacing-tools';
bar.innerHTML = '<button type="button" aria-pressed="true">隐藏间距</button><button type="button">导出 CSS</button>';
document.body.append(layer, bar);
const styles = document.createElement('link');
styles.rel = 'stylesheet';
styles.href = 'assets/styles/oriform-spacing-editor.css';
sheet = document.createElement('style');
document.head.append(styles, sheet);

let markers = [];
let pending = 0;
function layout() {
  pending = 0;
  const pageHeight = document.querySelector('main').offsetHeight;
  const items = markers.map(marker => {
    const { element, property } = marker;
    const rect = element.getBoundingClientRect();
    const value = parseFloat(getComputedStyle(element).getPropertyValue(property)) || 0;
    let y = rect.top;
    if (property === 'margin-top') y -= value / 2;
    if (property === 'margin-bottom') y = rect.bottom + value / 2;
    if (property === 'padding-top') y += value / 2;
    if (property === 'padding-bottom') y = rect.bottom - value / 2;
    if (property === 'height') y = rect.bottom;
    return { marker, value, y: Math.max(18, Math.min(pageHeight - 18, y + scrollY)) };
  }).sort((a, b) => a.y - b.y);
  let last = -40;
  for (const { marker, value, y } of items) {
    // Keep adjacent controls usable even when a gap is set to zero.
    const center = Math.max(y, last + 32);
    marker.guide.style.top = y + 'px';
    marker.box.style.top = (center - y) + 'px';
    last = center;
    if (document.activeElement !== marker.input) marker.input.value = Math.round(value * 10) / 10;
  }
}
function schedule() {
  if (!pending) pending = requestAnimationFrame(layout);
}
function build() {
  mode = Object.keys(queries).find(key => matchMedia(queries[key]).matches);
  layer.replaceChildren();
  markers = [];
  for (const [chapter, section] of sections) {
    for (const [name, selector, property] of fields(section, mode)) {
      const element = document.querySelector(selector);
      const guide = document.createElement('div');
      guide.className = 'spacing-line';
      const box = document.createElement('div');
      box.className = 'spacing-handle';
      box.innerHTML = '<button type="button"></button><input type="number" step="0.1"><small>px</small><button type="button" class="restore">↺</button>';
      const [grip, reset] = box.querySelectorAll('button');
      const input = box.querySelector('input');
      const label = chapter + ' · ' + name;
      grip.textContent = '↕ ' + name;
      grip.title = '上下拖动或使用方向键调整' + label;
      input.setAttribute('aria-label', label);
      reset.title = '还原' + label;
      reset.setAttribute('aria-label', reset.title);
      input.min = property.startsWith('margin') ? -120 : 0;
      input.max = section === '.hero' ? 2000 : 800;
      const key = selector + '/' + property;
      function set(value) {
        const next = Math.min(Number(input.max), Math.max(Number(input.min), value));
        (saved[mode] ??= {})[key] = Math.round(next * 10) / 10;
        apply();
        schedule();
      }
      let drag;
      grip.onpointerdown = event => {
        if (event.button !== 0 || !event.isPrimary) return;
        drag = { id: event.pointerId, y: event.clientY, start: parseFloat(getComputedStyle(element).getPropertyValue(property)) || 0 };
        grip.setPointerCapture(event.pointerId);
      };
      grip.onpointermove = event => {
        if (drag?.id === event.pointerId) set(drag.start + event.clientY - drag.y);
      };
      grip.onlostpointercapture = () => { drag = null; };
      grip.onkeydown = event => {
        if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        set(Number(input.value) + (event.key === 'ArrowDown' ? 1 : -1) * (event.shiftKey ? 10 : 1));
      };
      input.oninput = () => {
        if (input.value && input.validity.valid) set(input.valueAsNumber);
      };
      input.onblur = schedule;
      reset.onclick = () => { delete saved[mode]?.[key]; apply(); schedule(); };
      guide.append(box);
      layer.append(guide);
      markers.push({ element, property, guide, box, input });
    }
  }
  schedule();
}
const [toggle, download] = bar.querySelectorAll('button');
toggle.onclick = () => {
  layer.hidden = !layer.hidden;
  toggle.textContent = layer.hidden ? '显示间距' : '隐藏间距';
  toggle.setAttribute('aria-pressed', String(!layer.hidden));
};
download.onclick = () => {
  const url = URL.createObjectURL(new Blob([css() + '\n'], {type: 'text/css'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'oriform-spacing.css';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
// Map previously saved image spacing to the same position in the new figure sequence.
for (const bucket of Object.values(saved)) {
  for (const [, section] of sections) {
    const first = document.querySelector(section + ' img[data-figure]');
    if (!first) continue;
    const oldKey = section + ' img:first-of-type/margin-top';
    if (Number.isFinite(bucket[oldKey])) {
      bucket['#' + first.id + '/margin-top'] ??= bucket[oldKey];
      delete bucket[oldKey];
    }
  }
  const oldLampGap = '.lamp img + img/margin-top';
  if (Number.isFinite(bucket[oldLampGap])) {
    bucket['#lamp-focus/margin-top'] ??= bucket[oldLampGap];
    delete bucket[oldLampGap];
  }
}
apply();
build();
for (const query of Object.values(queries)) matchMedia(query).addEventListener('change', build);
new ResizeObserver(schedule).observe(document.querySelector('main'));
window.addEventListener('resize', schedule);
document.fonts.ready.then(schedule);
