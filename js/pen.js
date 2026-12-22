// Basit kalem: okuma ve soru ekranlarında görünen ekrana parmakla/fareyle işaretleme.
// Çizim, sen "Temizle" ya da başka bir bölüme (Bugün vb.) geçene kadar durur; soru cevaplamak silmez.
import { h } from './util.js';

const PEN = '<svg viewBox="0 0 24 24"><path d="M4 15l7-7 3 3-7 7H4z"/><path d="M13 6l3 3"/><path d="M4 21h16"/></svg>';
// Yalnız soru çözerken (body.qmode) ve metin okurken görünür (css); listelerde ve kartlarda yok
const SHOW = /^#\/(okuma\/(p|g|t)\/|cikmis\/|deneme\/|gramer\/|alistirma\/)/;

export function initPen() {
  if (document.getElementById('penFab')) return;
  const cv = h('canvas', { id: 'penCanvas', 'aria-hidden': 'true' });
  const fab = h('button.pen-fab', { id: 'penFab', type: 'button', 'aria-label': 'Kalem', title: 'Kalem · işaretle' }, h('span', { html: PEN }));
  const penBtn = h('button.pen-tool.on', { type: 'button', 'aria-label': 'Kalem' }, h('span', { html: PEN }));
  const eraseBtn = h('button.pen-tool', { type: 'button', 'aria-label': 'Silgi' }, '⌫');
  const clearBtn = h('button.pen-tool', { type: 'button', 'aria-label': 'Hepsini temizle' }, 'Temizle');
  const closeBtn = h('button.pen-tool.pen-close', { type: 'button', 'aria-label': 'Kapat' }, '✕');
  const bar = h('div.pen-bar.hidden', penBtn, eraseBtn, clearBtn, closeBtn);
  document.body.append(cv, fab, bar);

  const ctx = cv.getContext('2d');
  let active = false, mode = 'pen', drawing = false, cur = null;
  const strokes = []; // kalıcı: her biri { mode, pts:[{x,y}] } — y İÇERİK koordinatı (kaydırmayla birlikte hareket eder)
  const scrollTop = () => window.scrollY || document.documentElement.scrollTop || 0;

  // off = o anki kaydırma; çizgiler içerik koordinatından ekran koordinatına indirilir (y - off)
  const drawStroke = (st, off) => {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (st.mode === 'erase') { ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = 26; }
    else { ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = '#e0533d'; ctx.lineWidth = 3; }
    ctx.beginPath();
    const p = st.pts;
    ctx.moveTo(p[0].x, p[0].y - off);
    for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y - off);
    if (p.length === 1) ctx.lineTo(p[0].x + 0.1, p[0].y - off);
    ctx.stroke();
  };
  let raf = 0;
  const redraw = () => { const off = scrollTop(); ctx.clearRect(0, 0, cv.width, cv.height); for (const st of strokes) drawStroke(st, off); };
  const redrawSoon = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; redraw(); }); };
  addEventListener('scroll', redrawSoon, { passive: true });

  // Çizim yüzeyini öğenin GERÇEK ekran boyutundan kur (PC'de zoom olsa da kayma olmaz), sonra mevcut çizimi geri çiz
  const resize = () => {
    const r = cv.getBoundingClientRect();
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    cv.width = Math.round((r.width || innerWidth) * dpr);
    cv.height = Math.round((r.height || innerHeight) * dpr);
    const sx = cv.width / (r.width || innerWidth), sy = cv.height / (r.height || innerHeight);
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    redraw();
  };
  resize();
  addEventListener('resize', resize);

  const wipe = () => { strokes.length = 0; redraw(); };
  const setActive = v => {
    active = v;
    if (v) resize();
    cv.classList.toggle('on', v);
    bar.classList.toggle('hidden', !v);
    fab.classList.toggle('hidden', v || !SHOW.test(location.hash));
  };
  const setMode = m => { mode = m; penBtn.classList.toggle('on', m === 'pen'); eraseBtn.classList.toggle('on', m === 'erase'); };

  fab.onclick = () => setActive(true);
  closeBtn.onclick = () => setActive(false);
  clearBtn.onclick = wipe;
  penBtn.onclick = () => setMode('pen');
  eraseBtn.onclick = () => setMode('erase');

  // içerik koordinatı: ekran y'si + o anki kaydırma
  const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: (e.clientY - r.top) + scrollTop() }; };
  cv.addEventListener('pointerdown', e => { if (!active) return; drawing = true; cur = { mode, pts: [pos(e)] }; strokes.push(cur); drawStroke(cur, scrollTop()); try { cv.setPointerCapture(e.pointerId); } catch {} });
  cv.addEventListener('pointermove', e => { if (!active || !drawing) return; const p = pos(e); cur.pts.push(p); drawStroke({ mode: cur.mode, pts: cur.pts.slice(-2) }, scrollTop()); });
  const end = () => { drawing = false; cur = null; };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);

  // Sayfa değişince: kalem düğmesini uygun ekranda göster. Çizim DURUR (soru cevaplamak silmez);
  // yalnız işaretlenmeyen bir bölüme (Bugün, Ayarlar vb.) geçince temizlenir.
  const onRoute = () => {
    const show = SHOW.test(location.hash);
    if (!show) { wipe(); setActive(false); }
    fab.classList.toggle('hidden', active || !show);
  };
  addEventListener('hashchange', onRoute);
  onRoute();
}
