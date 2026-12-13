// Basit kalem: okuma ve soru ekranlarında görünen ekrana parmakla/fareyle çizip işaretleme.
// Çizim ekrana (görünür alana) yapılır, sayfa değişince silinir. Bu cihazda tutulmaz.
import { h } from './util.js';

const PEN = '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg>';
const SHOW = /^#\/(okuma|sorular|cumle|paragraf|cikmis|deneme|kartlar|dersler|gramer|alistirma)/;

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
  let active = false, mode = 'pen', drawing = false, last = null;
  const clear = () => ctx.clearRect(0, 0, cv.width, cv.height);
  // Çizim yüzeyini öğenin GERÇEK ekran boyutundan kur (PC'de zoom olsa da kayma olmaz)
  const resize = () => {
    const r = cv.getBoundingClientRect();
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    cv.width = Math.round((r.width || innerWidth) * dpr);
    cv.height = Math.round((r.height || innerHeight) * dpr);
    const sx = cv.width / (r.width || innerWidth), sy = cv.height / (r.height || innerHeight);
    ctx.setTransform(sx, 0, 0, sy, 0, 0); // 1 CSS px = 1 çizim birimi (öğenin kendi ölçeğinde)
  };
  resize();
  addEventListener('resize', resize);

  const setActive = v => {
    active = v;
    if (v) resize(); // açarken yüzeyi güncel ekran boyutuna göre kur (zoom/çevirme sonrası doğru)
    cv.classList.toggle('on', v);
    bar.classList.toggle('hidden', !v);
    fab.classList.toggle('hidden', v || !SHOW.test(location.hash));
  };
  const setMode = m => { mode = m; penBtn.classList.toggle('on', m === 'pen'); eraseBtn.classList.toggle('on', m === 'erase'); };

  fab.onclick = () => setActive(true);
  closeBtn.onclick = () => setActive(false);
  clearBtn.onclick = clear;
  penBtn.onclick = () => setMode('pen');
  eraseBtn.onclick = () => setMode('erase');

  const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const line = (a, b) => {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (mode === 'erase') { ctx.globalCompositeOperation = 'destination-out'; ctx.lineWidth = 26; }
    else { ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = '#e0533d'; ctx.lineWidth = 3; }
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  };
  cv.addEventListener('pointerdown', e => { if (!active) return; drawing = true; last = pos(e); line(last, { x: last.x + 0.1, y: last.y }); try { cv.setPointerCapture(e.pointerId); } catch {} });
  cv.addEventListener('pointermove', e => { if (!active || !drawing) return; const p = pos(e); line(last, p); last = p; });
  const end = () => { drawing = false; };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);

  // Sayfa değişince çizimi sil, kalemi kapat, FAB'ı uygun ekranda göster
  const onRoute = () => { clear(); setActive(false); fab.classList.toggle('hidden', !SHOW.test(location.hash)); };
  addEventListener('hashchange', onRoute);
  onRoute();
}
