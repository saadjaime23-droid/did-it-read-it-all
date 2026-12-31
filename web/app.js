const $ = (id) => document.getElementById(id), words = JSON.parse($('words').textContent), d = words.desk, lang = document.documentElement.lang;
const canvas = $('sheets'), pen = canvas.getContext('2d'), slider = $('pages'), radios = [...document.querySelectorAll('[name=reader]')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const PAGE = 333, LINES = 14, PINK = '#ff8fd0', INK = '#15151a', PALE = '#d3d4dc', EDGE = '#8d8f9c';
// How long each line of a page is. The last one of a paragraph is short.
const LENGTH = [1, 0.94, 0.98, 0.55, 1, 0.96, 0.92, 1, 0.38, 0.97, 1, 0.93, 0.99, 0.7];

const reader = () => d.readers[Number(radios.find((each) => each.checked)?.value ?? 0)];
/** [from, to] of each part that gets read, in pages. */
function parts() {
  const total = Number(slider.value), { window, keeps = 1, cuts } = reader();
  if (window / PAGE >= total) return [[0, total]];
  const fits = (window * keeps) / PAGE;
  if (cuts === 'no') return [];
  if (cuts === 'start') return [[total - fits, total]];
  if (cuts === 'end') return [[0, fits]];
  return [[0, fits / 2], [total - fits / 2, total]];
}
const size = (pages) => (pages < 0.95 ? `${Math.max(1, Math.round(pages * 250 / 10) * 10)} ${lang === 'es' ? 'palabras' : 'words'}` : `${Math.round(pages)} ${d.pages[Math.round(pages) === 1 ? 0 : 1]}`);
function verdict() {
  const total = Number(slider.value), { window, keeps = 1, cuts } = reader(), all = window / PAGE >= total, fits = (window * keeps) / PAGE;
  $('amount').textContent = `${total} ${d.pages[total === 1 ? 0 : 1]}`;
  slider.setAttribute('aria-valuetext', $('amount').textContent);
  const kind = all ? 'all' : cuts, amount = size(cuts === 'end' ? fits : Math.max(0.05, total - fits));
  $('verdict').textContent = d.say[kind].replace('%', amount);
  $('verdict').dataset.kind = kind;
}

let shown = 1, before = [], frame = 0, start = 0;
function layout() {
  const width = canvas.clientWidth, total = Number(slider.value), gap = width < 520 ? 10 : 16;
  let across = Math.max(3, Math.min(width < 520 ? (total > 60 ? 9 : 6) : (total > 60 ? 16 : 12), Math.ceil(Math.sqrt(total * (width < 520 ? 0.9 : 3.2)))));
  const w = Math.min(width < 520 ? 92 : 128, (width - gap * (across - 1)) / across), h = w * 1.32, tag = width < 520 ? 26 : 30;
  return { width, total, gap, across, w, h, tag, height: tag + Math.ceil(total / across) * (h + gap) - gap + tag };
}
function draw() {
  const { width, total, gap, across, w, h, tag, height } = layout(), ratio = Math.min(2, devicePixelRatio || 1), read = parts();
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) { canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); canvas.style.height = `${height}px`; }
  pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.clearRect(0, 0, width, height);
  const pad = w * 0.12, step = (h - pad * 2) / LINES, thick = Math.max(1.1, step * 0.26), all = read.reduce((sum, [a, b]) => sum + b - a, 0), limit = all * shown;
  for (let i = 0; i < total; i++) {
    const x = (i % across) * (w + gap), y = tag + Math.floor(i / across) * (h + gap);
    pen.fillStyle = '#fff'; pen.strokeStyle = EDGE; pen.lineWidth = 1.2; pen.beginPath(); pen.rect(x + 0.6, y + 0.6, w - 1.2, h - 1.2); pen.fill(); pen.stroke();
    for (let line = 0; line < LINES; line++) {
      const from = i + line / LINES, to = from + 1 / LINES, long = (w - pad * 2) * LENGTH[(line + i * 5) % LINES], top = y + pad + line * step;
      // The marker goes in the order of reading, over what is read.
      let done = 0, marked = null;
      for (const [a, b] of read) { const one = Math.max(a, from), two = Math.min(b, to, a + limit - done); if (two > one) marked = [(one - from) * LINES, (two - from) * LINES]; done += b - a; }
      if (marked) { pen.fillStyle = PINK; const wobble = Math.sin(i * 7.3 + line * 2.1) * step * 0.06; pen.fillRect(x + pad + long * marked[0] - 1.5, top + step * 0.06 + wobble, long * (marked[1] - marked[0]) + 3, step * 0.88); }
      const ink = marked ? thick * 0.7 : thick; pen.fillStyle = marked ? INK : PALE; pen.globalAlpha = marked ? 0.42 : 1; pen.fillRect(x + pad, top + step * 0.5 - ink / 2, long, ink); pen.globalAlpha = 1;
    }
  }
  const talk = ['start', 'middle'].includes(reader().cuts); pen.fillStyle = INK; pen.font = `600 ${width < 520 ? 14 : 16}px Literata, Georgia, serif`; pen.textBaseline = 'alphabetic';
  pen.textAlign = 'left'; pen.fillText(talk ? d.first : d.document, 0, tag - 9);
  const last = (total - 1) % across, right = last * (w + gap) + w, label = talk ? d.last : d.end, wide = pen.measureText(label).width;
  pen.textAlign = 'right'; pen.fillText(label, Math.max(wide, right), height - 7);
}
function go() {
  verdict(); cancelAnimationFrame(frame);
  if (calm.matches) { shown = 1; draw(); return; }
  start = performance.now(); const tick = (now) => { shown = Math.min(1, (now - start) / 900); shown = 1 - (1 - shown) ** 2; draw(); if (shown < 1) frame = requestAnimationFrame(tick); }; frame = requestAnimationFrame(tick);
}
radios.forEach((each) => each.addEventListener('change', go));
slider.addEventListener('input', () => { cancelAnimationFrame(frame); shown = 1; verdict(); draw(); });
document.querySelector('.choose').addEventListener('submit', (event) => event.preventDefault());
new ResizeObserver(() => draw()).observe(canvas.parentElement);
document.fonts?.ready.then(draw);
go();

for (const button of document.querySelectorAll('[data-copy]')) button.addEventListener('click', async () => {
  const code = $(button.dataset.copy);
  try { await navigator.clipboard.writeText(code.textContent); button.textContent = words.copied; setTimeout(() => { button.textContent = words.copy; }, 1600); } catch { getSelection().selectAllChildren(code); }
});
if (location.hash) document.querySelector(`details${CSS.escape(location.hash).replace(/^\\#/, '#')}`)?.setAttribute('open', '');
