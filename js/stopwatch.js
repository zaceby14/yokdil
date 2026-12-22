// Kronometre (üst çubuk). Bu cihazda tutulur, senkron edilmez. Sayfa değişse/yenilense de çalışmaya devam eder.
import { h, toast } from './util.js';

const KEY = 'yokdil.sw';
const FKEY = 'yokdil.focus';
export const FDUR = 25 * 60000; // 25 dk odak (Pomodoro)
// Saf: kalan süre (ms)
export const fLeft = (f, now = Date.now()) => Math.max(0, f.running ? (f.left ?? f.dur) - (now - (f.start ?? now)) : (f.left ?? f.dur));
export const fStart = (f, now = Date.now()) => f.running || fLeft(f) <= 0 ? f : { ...f, running: true, start: now };
export const fPause = (f, now = Date.now()) => f.running ? { ...f, running: false, left: fLeft(f, now), start: 0 } : f;
export const fReset = (dur = FDUR) => ({ running: false, start: 0, left: dur, dur });
// Saf: geçen süre (ms)
export const elapsed = (s, now = Date.now()) => (s.acc || 0) + (s.running && s.start ? now - s.start : 0);
// Saf: 75000 → "01:15", 3725000 → "1:02:05"
export function fmt(ms) {
  const t = Math.max(0, Math.floor(ms / 1000)), hh = Math.floor(t / 3600), mm = Math.floor(t / 60) % 60, ss = t % 60;
  const p = n => String(n).padStart(2, '0');
  return hh ? `${hh}:${p(mm)}:${p(ss)}` : `${p(mm)}:${p(ss)}`;
}
// Saf durum geçişleri
export const start = (s, now = Date.now()) => s.running ? s : { ...s, running: true, start: now };
export const stop = (s, now = Date.now()) => s.running ? { ...s, running: false, acc: elapsed(s, now), start: 0 } : s;
export const reset = () => ({ running: false, start: 0, acc: 0, laps: [] });
export const lap = (s, now = Date.now()) => ({ ...s, laps: [...(s.laps || []), elapsed(s, now)].slice(-20) });

const load = () => { try { return { ...reset(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return reset(); } };
const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const loadF = () => { try { return { ...fReset(), ...JSON.parse(localStorage.getItem(FKEY) || '{}') }; } catch { return fReset(); } };

function focusDone() {
  try { navigator.vibrate?.([200, 100, 200]); } catch {}
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) { const a = new AC(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.value = 0.08; o.start(); setTimeout(() => { o.stop(); a.close(); }, 450); }
  } catch {}
  toast('Odak bitti 🎉 5 dk mola ver, sonra yeni 25 dk.');
}

export function initStopwatch() {
  const anchor = document.querySelector('.top-actions a[data-r="eksikler"]');
  if (!anchor || document.getElementById('swTop')) return;
  const lbl = h('span.sw-time');
  const btn = h('button.icon-btn.sw-top', { id: 'swTop', type: 'button', 'aria-label': 'Kronometre ve 25 dk odak', title: 'Kronometre + 25 dk odak', 'aria-expanded': 'false' },
    h('span', { html: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5M12 2.5V5M18.5 6.5l1.5-1.5"/></svg>' }), h('span.btn-label', 'Odak'), lbl);
  anchor.before(btn);

  const big = h('div.sw-big', '00:00');
  const goBtn = h('button.btn.primary.sw-go', { type: 'button' });
  const lapBtn = h('button.btn.sw-lap', { type: 'button' }, 'Tur');
  const rstBtn = h('button.btn.sw-reset', { type: 'button' }, 'Sıfırla');
  const laps = h('ol.sw-laps');
  // Odak (25 dk geri sayım) — kronometrenin yanında
  const fBig = h('div.sw-big.foc-big', '25:00');
  const fGo = h('button.btn.primary.foc-go', { type: 'button' });
  const fAdd = h('button.btn.foc-add', { type: 'button', title: '+5 dk' }, '+5 dk');
  const fRst = h('button.btn.foc-reset', { type: 'button' }, 'Sıfırla');
  const focBlock = h('div.foc-block',
    h('div.sw-head2', h('b', 'Odak · 25 dk'), h('span.small.muted', 'çalışma süresi')),
    fBig, h('div.sw-row', fGo, fAdd, fRst));

  const panel = h('div.sw-panel.hidden', { id: 'swPanel', role: 'dialog', 'aria-label': 'Kronometre ve odak' },
    h('div.sw-head', h('b', 'Kronometre'), h('button.sw-x', { type: 'button', 'aria-label': 'Kapat' }, '×')),
    big, h('div.sw-row', goBtn, lapBtn, rstBtn), laps,
    h('hr.sw-sep'), focBlock,
    h('p.small.muted', 'Sayfa değişse de çalışır. Bu cihazda tutulur.'));
  document.body.append(panel);

  let s = load(), f = loadF(), timer = 0, doneFired = false;
  const saveF = () => { try { localStorage.setItem(FKEY, JSON.stringify(f)); } catch {} };
  const draw = () => {
    const e = elapsed(s);
    big.textContent = fmt(e);
    btn.classList.toggle('on', !!s.running);
    btn.classList.toggle('paused', !s.running && !!s.acc);
    goBtn.textContent = s.running ? 'Durdur' : s.acc ? 'Devam' : 'Başlat';
    lapBtn.disabled = !s.running;
    rstBtn.disabled = !s.running && !s.acc;
    laps.innerHTML = '';
    (s.laps || []).forEach((t, i, a) => laps.append(h('li', h('span', `Tur ${i + 1}`), h('b', fmt(t - (a[i - 1] || 0))), h('span.muted', fmt(t)))));
    // Odak
    const fl = fLeft(f);
    fBig.textContent = fmt(fl);
    fBig.classList.toggle('low', f.running && fl <= 60000);
    fGo.textContent = f.running ? 'Duraklat' : (f.left < f.dur && f.left > 0 ? 'Devam' : 'Başlat');
    fRst.disabled = !f.running && f.left === f.dur;
    fAdd.disabled = !f.running && f.left === f.dur;
    // Üst çubuk etiketi: odak çalışıyorsa geri sayım öncelikli, yoksa kronometre
    btn.classList.toggle('focusing', !!f.running);
    lbl.textContent = f.running ? fmt(fl) : (s.running || s.acc ? fmt(e) : '');
  };
  const pulse = () => {
    if (f.running && fLeft(f) <= 0) { f = fPause({ ...f, left: 0 }); saveF(); if (!doneFired) { doneFired = true; focusDone(); } }
    draw();
  };
  const tick = () => {
    clearInterval(timer);
    if (s.running || f.running) timer = setInterval(pulse, 500);
    draw();
  };
  const set = n => { s = n; save(s); tick(); };
  const setF = n => { f = n; if (f.running) doneFired = false; saveF(); tick(); };
  const open = v => { panel.classList.toggle('hidden', !v); btn.setAttribute('aria-expanded', String(v)); };

  btn.onclick = e => { e.stopPropagation(); open(panel.classList.contains('hidden')); };
  panel.querySelector('.sw-x').onclick = () => open(false);
  goBtn.onclick = () => set(s.running ? stop(s) : start(s));
  lapBtn.onclick = () => set(lap(s));
  rstBtn.onclick = () => set(reset());
  fGo.onclick = () => setF(f.running ? fPause(f) : fStart(f));
  fAdd.onclick = () => setF({ ...f, left: Math.min((f.left ?? f.dur) + 5 * 60000, 90 * 60000) });
  fRst.onclick = () => setF(fReset());
  document.addEventListener('click', e => { if (!panel.contains(e.target) && e.target !== btn) open(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
  window.addEventListener('storage', e => { if (e.key === KEY) { s = load(); tick(); } if (e.key === FKEY) { f = loadF(); tick(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });
  tick();
}
