// Uygulama kabuğu: tema, tohum veri, router
import * as store from './store.js';
import study from './views/study.js';
import { initTools, updateBar } from './tools.js';
import questions from './views/questions.js';
import * as sync from './sync.js';
import { loadAll, seedUser, usedSample, wordIndex } from './data.js';
import { MIGRATIONS, dedupeCards } from './migrations.js';
import { h, toast } from './util.js';
import { applyTheme } from './theme.js';
import { migrateContent } from './contentrev.js';
import today from './views/today.js';
import reading from './views/reading.js';
import cards from './views/cards.js';
import grammar from './views/grammar.js';
import drills from './views/drills.js';
import panel from './views/panel.js';
import settings from './views/settings.js';
import exams from './views/exams.js';
import kisa from './views/kisa.js';
import lessons from './views/lessons.js';
import notes from './views/notes.js';
import { sectionView } from './views/section.js';
import ek from './views/ek.js';
import { aliasHash } from './sections.js';
import { setCtx } from './ctx.js';
import { initNotes } from './notes.js';
import { initFocus, eveTip } from './focus.js';
import { initStopwatch } from './stopwatch.js';
import { initPen } from './pen.js';
import { dailyFetch } from './private.js';
import { finalMode } from './plan.js';

// Sorular sekmesi sınav bölümlerine göre: gramer (= Kelime & Gramer) · cumle · paragraf · cikmis · deneme. alistirma/<tip> = tip oturumu.
const routes = { calis: study, sorular: questions, bugun: today, okuma: reading, kartlar: cards, gramer: grammar, cumle: sectionView('cumle'), paragraf: sectionView('paragraf'), alistirma: drills, eksikler: panel, ayarlar: settings, cikmis: exams, deneme: kisa, dersler: lessons, notlar: notes, ek };
const TAB = { kartlar: 'calis', okuma: 'calis', sorular: 'calis', gramer: 'calis', cumle: 'calis', paragraf: 'calis', alistirma: 'calis', cikmis: 'calis', deneme: 'calis', dersler: 'calis', ek: 'calis', ayarlar: 'eksikler', notlar: 'eksikler' };

const view = document.getElementById('view');
let cleanup = null, current = '';

// Kullanıcının Word notları: bir kez ekle (id ile). ts=1 → senkronda uzak kayıt her zaman kazanır.
async function seed() {
  const s = await seedUser();
  const dev = ['localhost', '127.0.0.1'].includes(location.hostname);
  if (usedSample.has('seed-user') && !dev) return; // örnek veri gerçek desteye girmesin
  const words = new Set(store.all('cards').map(c => (c.word || '').toLowerCase()));
  (s.cards || []).forEach((c, i) => {
    if (!c?.word) return;
    const id = c.id || 's:' + c.word.toLowerCase().trim().replace(/\s+/g, '-');
    if (store.raw('cards', id) || words.has(c.word.toLowerCase())) return;
    store.put('cards', {
      id, word: c.word, tr: c.tr || '', syn: c.syn || [], note: c.note || '', coll: c.coll || '', ex: c.ex || '',
      source: c.source || 'Notlarım', page: c.page || '', state: 'new', createdAt: i + 1
    }, { ts: 1, silent: true });
  });
  (s.grammarNotes || []).forEach((n, i) => {
    const o = typeof n === 'string' ? { text: n } : n || {};
    const id = o.id || 'sn:' + i;
    if (store.raw('notes', id)) return;
    store.put('notes', { id, topic: o.topic || '', title: o.title || '', text: o.text || o.note || o.rule || '', ex: o.ex || '', origin: 'seed' }, { ts: 1, silent: true });
  });
}

// Üst çubuk başlığı: ekranın adı (Bugün'de tarih — "Bugün" görev listesinin başlığında)
const TITLE = { calis: 'Çalış', sorular: 'Soru', okuma: 'Okuma', kartlar: 'Kelime', gramer: 'Kelime ve gramer', cumle: 'Cümle', paragraf: 'Paragraf', alistirma: 'Soru', cikmis: 'Çıkmış sınavlar', deneme: 'Kısa deneme', ek: 'Ek çalış', dersler: 'Ders', eksikler: 'Durumum', ayarlar: 'Ayarlar', notlar: 'Notlarım' };
const SUBT = { 'kartlar/liste': 'Kelime listem', 'kartlar/ekle': 'Kelime ekle', 'kartlar/tara': 'Kelime tara', 'kartlar/bosluk': 'Boşluk doldurma', 'kartlar/tahmin': 'Bağlamdan tahmin' };
function setTitle(name) {
  const t = document.getElementById('topTitle');
  if (!t) return;
  const txt = SUBT[parts(location.hash).slice(0, 2).join('/')] || TITLE[name] || 'Bugün';
  t.textContent = txt; document.title = txt + ' · YÖKDİL Fen';
}

// Alt gezinme: etkin sekmenin hapı bir sekmeden ötekine kayar (yalnız transform)
function moveInd(still) {
  const nav = document.querySelector('nav.tabs'), ind = nav?.querySelector('.tab-ind');
  if (!ind) return;
  const a = nav.querySelector('a.active');
  const svg = a && a.offsetParent ? a.querySelector('svg') : null;
  if (!svg) { ind.classList.remove('on'); return; }
  const nr = nav.getBoundingClientRect(), r0 = svg.getBoundingClientRect();
  // PC'de zoom var: ekran ölçüsü ≠ CSS ölçüsü → ölçeğe böl
  const k = nav.offsetWidth ? nr.width / nav.offsetWidth : 1;
  const r = { width: r0.width / k, height: r0.height / k, left: r0.left / k, top: r0.top / k }; nr.l = nr.left / k; nr.t = nr.top / k;
  nav.classList.toggle('ind-still', !!still || !ind.classList.contains('on'));
  ind.style.width = r.width + 'px'; ind.style.height = r.height + 'px';
  ind.style.setProperty('--x', (r.left - nr.l) + 'px'); ind.style.setProperty('--y', (r.top - nr.t) + 'px');
  nav.classList.add('ind-on'); ind.classList.add('on');
  if (nav.classList.contains('ind-still')) requestAnimationFrame(() => requestAnimationFrame(() => nav.classList.remove('ind-still')));
}
addEventListener('resize', () => moveInd(true));

function setActive(name) {
  document.querySelectorAll('[data-r]').forEach(a => a.classList.toggle('active', a.dataset.r === (TAB[name] || name)));
  setTitle(name);
  moveInd();
}

// Üst çubuk: sayfa kayınca ince alt çizgi belirir
const topBar = document.querySelector('header.top');
const onScroll = () => topBar?.classList.toggle('scrolled', scrollY > 4);
addEventListener('scroll', onScroll, { passive: true });

// Sayfa geçişi: View Transitions varsa içerik yöne göre kayar (üst/alt çubuk sabit); yoksa hafif giriş.
// Hareket azaltma açıksa geçiş yok. İlk açılış ve senkron yenilemesi geçişsiz.
const ORDER = ['bugun', 'calis', 'eksikler'];
let lastHash = location.hash, navTok = 0;
const parts = hs => (hs.replace(/^#\/?/, '') || 'bugun').split('/');
function navDir(prev, next) {
  const a = parts(prev), b = parts(next);
  if (a[0] === b[0]) return b.length > a.length ? 'fwd' : b.length < a.length ? 'back' : '';
  const i = ORDER.indexOf(TAB[a[0]] || a[0]), j = ORDER.indexOf(TAB[b[0]] || b[0]);
  return i < 0 || j < 0 ? '' : j > i ? 'fwd' : 'back';
}
function navigate() {
  const prev = lastHash, next = location.hash;
  lastHash = next;
  document.body.dataset.from = parts(prev)[0]; // nereden gelindi (ders bitince günün yoluna dönmek için)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return route();
  if (!document.startViewTransition) return route(true);
  const tok = ++navTok, de = document.documentElement;
  const dir = navDir(prev, next);
  if (dir) de.dataset.nav = dir; else delete de.dataset.nav;
  const vt = document.startViewTransition(() => route());
  const quiet = () => {};
  vt.ready.catch(quiet); vt.updateCallbackDone.catch(quiet);
  vt.finished.catch(quiet).then(() => { if (tok === navTok) delete de.dataset.nav; });
}

async function route(anim) {
  if (location.hash.startsWith(sync.INVITE)) { const r = sync.acceptInvite(); if (r === true) return location.reload(); if (r === 'own') toast('Bu cihazda zaten kendi anahtarın var; davet bağlantısı kullanılmadı.'); }
  const al = aliasHash(location.hash);
  if (al) history.replaceState(null, '', al);
  const [name, ...rest] = (location.hash.replace(/^#\/?/, '') || 'bugun').split('/');
  const r = routes[name] ? name : 'bugun';
  if (!routes[name] && location.hash !== '#/bugun') { history.replaceState(null, '', '#/bugun'); }
  try { cleanup?.(); } catch {}
  cleanup = null; current = r;
  setCtx(null);
  document.body.classList.remove('qmode');
  document.body.dataset.route = [r, ...rest].join('-');
  updateBar();
  setActive(r);
  view.innerHTML = '';
  const root = h('div.page' + (anim === 'sync' ? '' : '.fresh') + (anim === true ? '.enter' : ''));
  // Liste öğeleri yalnız ilk açılışta hafifçe sırayla belirir (yenilemede değil)
  setTimeout(() => root.classList.remove('fresh'), 450);
  // null/false çocukları atla, dizileri düzleştir
  root.append = (...k) => Element.prototype.append.apply(root, k.flat(Infinity).filter(x => x != null && x !== false));
  view.append(root);
  window.scrollTo(0, 0); onScroll();
  try {
    cleanup = (await routes[r](root, rest.map(decodeURIComponent))) || null;
    // Üst çubukta yazan başlık içerikte ikinci kez görünmesin (ekran okuyucuda kalır)
    const t2 = root.querySelector(':scope > h2'), tt = document.getElementById('topTitle');
    if (t2 && tt && !document.body.classList.contains('work') && t2.textContent.trim() === tt.textContent) t2.classList.add('dup');
  }
  catch (e) { console.error(e); root.append(h('div.card', h('b', 'Hata: '), String(e.message || e))); }
}

// Senkron: sorun varsa net çip ("Senkron yok – dokun"), sorunsuzsa küçük yeşil nokta, anahtar yoksa hiçbir şey
function syncDot(s) {
  const d = document.getElementById('syncDot');
  const err = s.state === 'error';
  d.className = 'sync-dot ' + s.state + (err ? ' sync-chip' : '') + (s.state === 'off' ? ' hidden' : '');
  d.textContent = err ? 'Senkron yok – dokun' : '';
  d.title = { idle: 'Senkron hazır', pending: 'Gönderilecek değişiklik var', syncing: 'Senkronlanıyor…', ok: 'Senkron tamam', error: 'Senkron yapılamadı: ' + s.msg }[s.state] || '';
  d.setAttribute('aria-label', d.title || 'Senkron');
}

async function main() {
  const invite = sync.acceptInvite();
  store.load();
  applyTheme();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  await loadAll();
  await seed();
  await finalMode().catch(() => {}); // son 14 gün modu (hata seti boyutu için açılışta)
  await migrateContent().catch(e => console.warn('içerik güncelleme', e));
  try { store.migrate(MIGRATIONS, { idx: await wordIndex() }); } catch (e) { console.warn('göç', e); }
  try { dedupeCards(store); } catch {}
  sync.onStatus(syncDot);
  sync.init();
  syncDot(sync.status);
  // Çipe dokun: yeniden dene (bağlantı yoksa nedeni yazar)
  document.getElementById('syncDot').addEventListener('click', e => {
    const err = sync.status.state === 'error';
    toast(err ? 'Tekrar deneniyor… (' + (sync.status.msg || 'bağlantı?') + ')' : e.currentTarget.title || 'Senkron');
    if (err) sync.syncNow().catch(() => {});
  });
  store.subscribe(info => {
    if (!info.merged) return;
    // senkrondan gelen eski içerikli kartları sessizce tazele (zaman damgası değişmez)
    migrateContent(true).catch(() => {});
    try { dedupeCards(store); } catch {}
    // oturum ekranlarını bozma; liste/özet ekranlarını yenile
    const deep = (location.hash.split('/').length > 2);
    if (['bugun', 'calis', 'sorular', 'eksikler', 'ayarlar', 'kartlar', 'okuma', 'dersler', 'notlar'].includes(current) && !deep) route('sync');
  });
  addEventListener('hashchange', navigate);
  initNotes();
  initFocus();
  initStopwatch();
  initPen();
  initTools();
  keyboardWatch();
  route();
  setTimeout(() => eveTip(), 25 * 60000); // uyku uyarısı açılışta değil, 25 dk çalışınca
  // Gizli soru paketi: günde en fazla bir kez (token varsa)
  if (invite === true) toast('Çıkmış sorular yükleniyor…');
  if (invite === 'own') toast('Bu cihazda zaten kendi anahtarın var; davet bağlantısı kullanılmadı.');
  dailyFetch(invite === true ? { force: true } : undefined).then(r => { if (invite === true) toast(r?.error ? 'Çıkmış sorular alınamadı: ' + r.error : 'Çıkmış sorular açıldı ✓'); if (r?.changed && ['cikmis', 'bugun'].includes(current)) route(); }).catch(() => invite === true && toast('Çıkmış sorular alınamadı'));
  registerSW();
}

// Klavye açıkken alt çubuk ve Not düğmesi içeriği kapatmasın
function keyboardWatch() {
  const isField = el => el && (el.tagName === 'TEXTAREA' || el.isContentEditable ||
    (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'file', 'range'].includes(el.type)));
  document.addEventListener('focusin', e => { if (isField(e.target)) document.body.classList.add('kb'); });
  document.addEventListener('focusout', () => setTimeout(() => { if (!isField(document.activeElement)) document.body.classList.remove('kb'); }, 50));
}

// Service worker: yeni sürüm hazır olunca bant göster, dokununca skipWaiting + yenile
function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloading) location.reload(); });
  const band = w => {
    if (document.getElementById('updBand')) return;
    const b = h('div.updband', { id: 'updBand' }, h('span.grow', 'Yeni sürüm hazır'),
      h('button.btn.small.primary', { onclick: () => { reloading = true; w.postMessage({ type: 'skip' }); setTimeout(() => location.reload(), 1500); } }, 'Yenile'));
    document.body.append(b);
  };
  navigator.serviceWorker.register('sw.js').then(reg => {
    if (reg.waiting && navigator.serviceWorker.controller) band(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) band(w); });
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}

main();
