// Üst çubuk (v80): solda geri / Kapat, sağda tek "Araçlar" menüsü (Not, Kronometre ve odak, Kalem)
import { h } from './util.js';

// Çalışma ekranı mı? (alt menü gizlenir, "Kapat" çıkar)
const WORK = [/^gramer\/(gunluk|hata|ek|konu|pratik|yanlis)/, /^alistirma\/./, /^kartlar\/(calis|yeni|eski-yeni|tara|bosluk|tahmin|yaz|es|aile|hafiza|serbest|sec)/,
  /^okuma\/[pgt]\/./, /^cikmis\/(sinav|yanlis|tip)\/./, /^deneme\/(sinav|yanlis)\/./, /^dersler\/(?!arac|defter)./];
const strip = hs => (hs || '').replace(/^#\/?/, '');
export const isWork = hs => WORK.some(r => r.test(strip(hs)));
// Liste ekranının üstü
const UP = { kartlar: ['calis', 'Çalış'], okuma: ['calis', 'Çalış'], sorular: ['calis', 'Çalış'], dersler: ['calis', 'Çalış'], cikmis: ['calis', 'Çalış'], deneme: ['calis', 'Çalış'], ek: ['calis', 'Çalış'],
  gramer: ['sorular', 'Soru'], cumle: ['sorular', 'Soru'], paragraf: ['sorular', 'Soru'], alistirma: ['sorular', 'Soru'], ayarlar: ['eksikler', 'Durumum'], notlar: ['eksikler', 'Durumum'] };
const NAME = { kartlar: 'Kelime', okuma: 'Okuma', dersler: 'Ders', cikmis: 'Çıkmış', deneme: 'Deneme' };
export function parentOf(hs) {
  const p = strip(hs).split('/');
  if (p.length > 1 && NAME[p[0]]) return ['#/' + p[0], NAME[p[0]]];
  const u = UP[p[0]];
  return u ? ['#/' + u[0], u[1]] : null;
}
// Kapat: çalışmaya nereden girildiyse oraya
const KEY = 'yokdil.from';
const from = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };

export function updateBar() {
  const b = document.getElementById('backBtn'); if (!b) return;
  const hs = location.hash, work = isWork(hs);
  document.body.classList.toggle('work', work);
  if (!work) { try { sessionStorage.setItem(KEY, hs || '#/bugun'); } catch {} }
  const up = parentOf(hs);
  b.classList.toggle('hidden', !work && !up);
  b.classList.toggle('close', work);
  b.href = work ? from() || '#/bugun' : up?.[0] || '#/bugun';
  b.textContent = work ? 'Kapat' : '‹ ' + (up?.[1] || '');
  openTools(false);
}
export function openTools(v) {
  const m = document.getElementById('toolsMenu'), b = document.getElementById('toolsBtn');
  if (!m) return;
  m.classList.toggle('hidden', !v); b.setAttribute('aria-expanded', String(v));
}

export function initTools() {
  const acts = document.querySelector('.top-actions');
  const time = h('span.tools-time');
  const btn = h('button.tools-btn', { id: 'toolsBtn', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'toolsMenu' }, h('span.tools-l', 'Araçlar'), time);
  const menu = h('div.tools-menu.hidden', { id: 'toolsMenu' });
  const lab = (el, t) => { if (!el) return; el.querySelectorAll('.btn-label').forEach(x => x.remove()); (el.querySelector('.sw-time') || null) ? el.insertBefore(h('span.tm-l', t), el.querySelector('.sw-time')) : el.append(h('span.tm-l', t)); menu.append(el); };
  lab(document.getElementById('noteTop'), 'Not al');
  lab(document.getElementById('swTop'), 'Kronometre ve odak');
  lab(document.getElementById('penFab'), 'Kalemle çiz');
  acts.append(btn, menu);
  btn.addEventListener('click', e => { e.stopPropagation(); openTools(menu.classList.contains('hidden')); });
  menu.addEventListener('click', () => openTools(false));
  document.addEventListener('click', e => { if (!acts.contains(e.target)) openTools(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') openTools(false); });
  // Süre işliyorsa düğmede görünür
  const sw = document.querySelector('#swTop .sw-time');
  const sync = () => { const t = sw?.textContent || ''; time.textContent = t; btn.classList.toggle('timing', !!t); };
  if (sw) new MutationObserver(sync).observe(sw, { childList: true, characterData: true, subtree: true });
  sync(); updateBar();
}
