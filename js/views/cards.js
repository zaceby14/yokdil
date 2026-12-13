// Kartlar: SRS tekrarı, liste (ara/filtre/düzenle/sil), manuel ekleme
import * as store from '../store.js';
import { h, esc, uid, toast, noteParts, dayKey, flip } from '../util.js';
import { dueCards, newQueue, cardFromWord, review, previewLabel, GRADES, GRADE_TR, stats } from '../srs.js';
import { markKnown, unKnow, level, isGraduated, skipWord } from '../vocab.js';
import { swipe } from '../swipe.js';
import scan from './scan.js';
import gap, { gapPool, GAP_MIN } from './gap.js';
import guess from './guess.js';
import newFlow from './newflow.js';
import freePractice, { freeBtn } from './freeprac.js';
import { tick, adaptNew, updateDay, bumpDay, dayRec } from '../plan.js';
import { enrich, wordIndex, confusables } from '../data.js';
import memory, { EX, counts as exCounts } from './memory.js';
import { speak, canSpeak } from '../speak.js';
import { SPK } from '../tappable.js';
import { inLadder, hardAgain, needWrite, writeResult, useWrite, WRITE_MAX, tallyWrite } from '../srs.js';
import { typoOk, blank } from '../memory.js';
import { setCtx } from '../ctx.js';
import { nextTaskBtn, cardMin, NEW_VIEWS } from '../tasks.js';
import { loadStars, hasStars, starOf, starsEl, starRow, STAR_TIP } from '../stars.js';

const SRC = ['Ikigai', 'More to Read', 'Diğer'];
// Kaynak adı ekranda (veri değeri aynı kalır)
const SRC_TR = { 'Çekirdek': 'Sık kelime listesi', 'Hata': 'Yanlış cevaptan', 'Notlarım': 'Notlarım' };
const srcName = s => SRC_TR[s] || s;
const POS_TR = { n: 'isim', v: 'fiil', adj: 'sıfat', adv: 'zarf', conj: 'bağlaç', prep: 'edat', phr: 'öbek' };
const STATE_TR = { new: 'Yeni', learning: 'Öğreniliyor', relearn: 'Unuttuğun', review: 'Tekrarda', known: 'Biliyorum' };
const stateTr = c => isGraduated(c) ? 'Öğrenildi' : STATE_TR[c.state || 'new'] || c.state;

function tabs(active) {
  return h('div.seg', [['', 'Çalış'], ['liste', 'Liste'], ['ekle', '+ Ekle']].map(([k, l]) =>
    h('a' + (active === k ? '.active' : ''), { href: '#/kartlar' + (k ? '/' + k : '') }, l)));
}

export default async function render(root, [mode, id]) {
  await loadStars();
  if (mode === 'liste') return list(root);
  if (mode === 'ekle') return form(root, null);
  if (mode === 'duzenle') return form(root, store.get('cards', id));
  if (mode === 'calis') return session(root, 'tekrar');
  if (mode === 'tara') return scan(root, tabs(''));
  if (mode === 'bosluk') return gap(root, tabs(''));
  if (mode === 'tahmin') return guess(root, tabs(''));
  if (EX[mode]) return memory(root, mode, tabs(''));
  if (mode === 'yeni' && id === 'ek') return newFlow(root, tabs, { ek: true });
  if (mode === 'yeni') return store.settings().newFlow === false ? session(root, 'yeni') : newFlow(root, tabs);
  if (mode === 'eski-yeni') return session(root, 'yeni');
  if (mode === 'serbest') return freePractice(root, tabs);
  if (mode === 'sec') return session(root, 'sec', String(id || '').split(',').filter(Boolean));
  return home(root);
}

async function home(root) {
  const due = dueCards().length;
  const nq = (await newQueue()).length;
  const st = stats();
  const gp = gapPool().length;
  const ec = await exCounts();
  const exBtn = (k, sub) => ec[k] ? h('a.btn.wide', { href: '#/kartlar/' + k }, h('span', h('b', EX[k]), h('br'), h('span.small.muted', sub)))
    : h('span.btn.wide.disabled', h('span', h('b', EX[k]), h('br'), h('span.small.muted', 'kart çalıştıkça açılır')));
  const ladder = store.all('cards').filter(inLadder).length;
  root.append(tabs(''),
    h('p.small.muted.screen-why', 'Kelimeleri unutmadan, tam zamanında tekrar et.'),
    h('div.stats3', h('div', h('b', due), h('span', 'tekrar')), h('div', h('b', nq), h('span', 'yeni (bugün)')),
      h('div.known-box', { title: 'Biliyorum + öğrenildi + 21 günü geçmiş kalıcı kartlar' }, h('b', st.knowTotal || 0), h('span', `net biliyorsun / ${store.all('cards').length}`))),
    h('div.row2',
      h('a.btn.wide.big-btn' + (due || !nq ? '.primary' : '') + (due ? '' : '.disabled'), { href: '#/kartlar/calis' }, h('span', h('b', due ? `Tekrar (${due})` : 'Tekrar yok'), h('br'), h('span.small', due ? `~${cardMin(due)} dk` : 'bugünlük bitti'))),
      h('a.btn.wide.big-btn' + (nq && !due ? '.primary' : '') + (nq ? '' : '.disabled'), { href: '#/kartlar/yeni' }, h('span', h('b', nq ? `Yeni (${nq})` : 'Yeni yok'), h('br'), h('span.small.muted', nq ? `~${cardMin(nq * NEW_VIEWS)} dk` : 'bugünkü sayı doldu')))),
    freeBtn(!due && !nq),
    (() => { const ad = adaptNew(store.all('cards'), dayKey()); return ad.rate != null ? h('p.small.center.muted.recall-rate', `Son 7 günün yenilerinden ertesi gün hatırlanan: %${Math.round(ad.rate * 100)} → günde ${ad.limit} yeni`) : null; })(),
    (() => { const n = store.all('cards').filter(c => needWrite(c)).length; return n ? h('p.small.center.write-count', `✍ ${n} kelime yazarak çalışılıyor (birkaç gündür hatırlamadıkların${n > WRITE_MAX ? `; günde ${WRITE_MAX}` : ''})`) : null; })(),
    (() => { const r = dayRec(); return r.wrote ? h('p.small.center.muted.write-today', `Bugün yazdığın: ${r.wrOk || 0}/${r.wrote} doğru`) : null; })(),
    h('p.small.muted.center.cstats', `Yeni ${st.new} · Öğreniliyor ${st.learning} · Oturmuş ${st.mature} · Öğrenildi ${st.grad} · Biliyorum ${st.known}`),
    h('div.row2',
      h('a.btn.wide', { href: '#/kartlar/tara' }, h('span', h('b', 'Kelime tara'), h('br'), h('span.small.muted', 'bildiklerini hızla ele'))),
      gp >= GAP_MIN ? h('a.btn.wide', { href: '#/kartlar/bosluk' }, h('span', h('b', 'Boşluk doldurma'), h('br'), h('span.small.muted', 'kendi kartlarınla')))
        : h('span.btn.wide.disabled', h('span', h('b', 'Boşluk doldurma'), h('br'), h('span.small.muted', `${gp}/${GAP_MIN} kartta açılır`)))),
    h('a.btn.wide.guess-link', { href: '#/kartlar/tahmin' }, h('span', h('b', 'Bağlamdan tahmin'), h('br'), h('span.small.muted', 'cümleden anlamı çıkar · 10 soru'))),
    h('details.pract-more.more-group', { open: ec.yaz || ec.es || ec.aile || ec.hafiza ? true : null },
      h('summary', h('b', 'Alıştırmalar'), ladder ? h('span.small.muted', ` · ${ladder} kart pekiştiriliyor`) : null),
      h('div.row2', exBtn('yaz', 'anlamdan kelimeyi yaz'), exBtn('es', 'eş anlamlısını bul'), exBtn('aile', 'doğru biçimi seç'), exBtn('hafiza', 'zorlandıkların + bugünkü yanlışlar'))),
    h('a.card.link.small', { href: '#/notlar' }, h('b', 'Notlarım'), h('span.small.muted', ' hızlı notlar, karta çevir'))
  );
}

function hl(ctx, word) {
  if (!ctx) return '';
  const w = (word || '').trim();
  if (!w) return esc(ctx);
  const re = new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+') + '\\w*)', 'i');
  return esc(ctx).replace(re, '<mark>$1</mark>');
}

// kind: 'tekrar' (yalnız bekleyen tekrarlar) | 'yeni' (yalnız yeni kartlar) | 'sec' (Eksikler'den seçili kelimeler)
// 'sec': vadesi gelmemiş kart takvimi bozmaz (yalnız "Tekrar" takvime yazılır)
export const AGAIN_GAP = 4, SHOW_MAX = 3;
async function session(root, kind = 'tekrar', ids = []) {
  const end = Date.now() + 20 * 60000;
  const queue = kind === 'yeni' ? await newQueue() : kind === 'sec'
    ? ids.map(id => store.get('cards', id)).filter(Boolean).map(c => ({ card: c, practice: !(c.due && c.due <= end), sel: true }))
    : dueCards().map(c => ({ card: c }));
  const reverseOn = store.settings().reverse !== false; // varsayılan açık: tekrarda bazen Tr → İng sorulur
  let done = 0, keyH = null, unsw = null;
  let wrote = 0, wrOk = 0; // yazma modu: bu oturumda yazılan / doğru yazılan
  const seenIds = new Set(); // bitiş sayısı: farklı kart (tekrar gösterimler ayrı)
  const again = [];
  const shows = {};
  const seen = new Set(queue.map(q => q.card?.id || 'w:' + q.word.id));
  // "Biliyorum": kotayı yemez, sıradaki yeni kelime gelir
  const knowIt = async card => {
    markKnown(card);
    toast('Bildiklerine eklendi');
    if (kind === 'yeni') for (const q of await newQueue()) {
      const id = q.card?.id || 'w:' + q.word.id;
      if (!seen.has(id)) { seen.add(id); queue.push(q); }
    }
    show();
  };
  const onKey = e => {
    if (!root.isConnected || e.target.closest?.('input, textarea')) return;
    keyH?.(e);
  };
  addEventListener('keydown', onKey);
  const show = () => {
    unsw?.(); unsw = null; keyH = null;
    root.innerHTML = '';
    root.append(tabs(''));
    if (!queue.length) {
      document.body.classList.remove('qmode');
      if (kind !== 'sec') { if (!dueCards().length) tick('kart'); if (kind === 'tekrar') updateDay({ kartAt: Date.now() }); }
      root.append(h('div.card.center.endcard', h('div.big', seenIds.size), h('p', kind === 'yeni' ? 'yeni kelime çalışıldı' : kind === 'sec' ? 'seçili kelime çalışıldı' : 'kart tekrar edildi'),
        done > seenIds.size ? h('p.small.muted', `${done - seenIds.size} tekrar gösterim`) : null,
        wrote ? h('p.write-score', `✍ Bu oturumda ${wrOk}/${wrote} doğru yazdın`) : null,
        again.length ? h('p.small.muted', `Zorlandıkların: ${[...new Set(again)].slice(0, 8).join(', ')}`) : null));
      { const fb = freeBtn(); if (fb) root.append(fb); }
      const slot = h('div.endnext'); root.append(slot);
      nextTaskBtn(kind === 'yeni' ? 'yeni' : 'kart').then(b => slot.append(b));
      return;
    }
    document.body.classList.add('qmode');
    const item = queue.shift();
    let card = item.card;
    if (!card) { card = cardFromWord(item.word); }
    enrich(card.word).then(en => paint(card, en, !!item.practice, !!item.sel));
  };
  const paint = (card, en, practice, sel) => {
    setCtx({ type: 'kart', key: 'kart:' + card.id, label: 'Kart · ' + card.word });
    const wmode = !practice && useWrite(card);
    const rev = !wmode && reverseOn && card.state === 'review' && (card.reps || 0) % 2 === 1;
    // Her tekrarda başka örnek cümle (cümle değil kelime ezberlensin); aralık ≥ 7 gün → cümlesiz, sınavdaki gibi hızlı tanıma
    const sents = [card.ctx, ...(en?.ex || []).map(e => e?.en)].filter((x, i, a) => x && blank(x, card.word) && a.indexOf(x) === i);
    const fs = (card.interval || 0) >= 7 && !rev ? '' : sents.length ? sents[(card.reps || 0) % sents.length] : '';
    const onWrite = ok => { ({ wrote, wrOk } = tallyWrite({ wrote, wrOk }, ok)); bumpDay('wrote'); if (ok) bumpDay('wrOk'); };
    const front = wmode ? writeFront(card, en, () => doReveal(), onWrite) : h('div.flash',
      h('div.small.muted', `${queue.length + 1} kaldı · ${stateTr(card)}`),
      rev ? h('div.fword', card.tr || '?') : h('div.fword', { lang: 'en' }, card.word,
        canSpeak() ? h('button.icon-btn.say', { type: 'button', 'aria-label': 'dinle', onclick: e => { e.stopPropagation(); speak(card.word); } }, SPK()) : null),
      rev ? revHint(card.word) : null,
      starRow(card.word),
      fs ? h('div.ctx', { lang: 'en', html: rev ? esc(fs).replace(new RegExp(esc(card.word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\w*', 'ig'), '____') : hl(fs, card.word) }) : null
    );
    const back = h('div.back.hidden',
      h('div.ftr', { lang: wmode || rev ? 'en' : null }, wmode || rev ? card.word : card.tr || '—'),
      card.pos || card.tags?.length ? h('div.chips.centerx', card.pos ? h('span.small.muted', card.pos + ' ') : null, (card.tags || []).filter(t => t !== 'fen').map(t => h('span.chip.small', t))) : null,
      card.syn?.length ? h('div', h('b', 'Eş: '), card.syn.join(', ')) : null,
      card.coll ? h('div', h('b', 'Kalıp: '), card.coll) : null,
      ...confPartners(card).map(p => h('div.conf-box', '⚠ Karıştırma: ', h('b', { lang: 'en' }, p.word), ' = ', p.tr)),
      (() => { const x = extra(card, en); return x ? h('details.back-more', h('summary.small', 'Diğer halleri ve örnekler ▸'), x) : null; })(),
      noteParts(card.note).own ? h('div.small', noteParts(card.note).own) : null,
      noteParts(card.note).auto ? h('div.small.muted.auto-note', 'ⓘ ' + noteParts(card.note).auto) : null,
      h('div.small.muted', [srcName(card.source), card.page ? 's. ' + card.page : ''].filter(Boolean).join(' · ')),
      wmode || nbDay(card) ? h('div.notebook', '📓 Defterine: ', h('b', { lang: 'en' }, card.word), ' ile kendi cümleni yaz (işinden ya da tezinden bir örnek).') : null
    );
    let graded = false;
    const grade = g => {
      if (graded) return; graded = true; // çift dokunuş = tek kayıt
      if (practice && g !== 'again') { if (sel) { done++; seenIds.add(card.id); } show(); return; } // "Zor" sonrası oturum içi ek gösterim / seçili kelime: takvimi değiştirmez
      if (!store.get('cards', card.id)) store.put('cards', card);
      const prev = store.get('cards', card.id) || card;
      const wasLearning = hardAgain(prev);
      const next = review(prev, g);
      done++; seenIds.add(card.id);
      if (g === 'again') again.push(card.word);
      shows[card.id] = (shows[card.id] || 0) + 1;
      // Anlık uyum: "Tekrar" → 4 kart sonra yeniden (oturumda en fazla 3 gösterim; sonra 10 dk sonraki oturuma kalır)
      if (g === 'again' && shows[card.id] < SHOW_MAX) queue.splice(Math.min(AGAIN_GAP, queue.length), 0, { card: next });
      else if (g !== 'again' && next.due < Date.now() + 20 * 60000) queue.push({ card: next });
      else if (g === 'hard' && wasLearning) queue.splice(Math.min(3, queue.length), 0, { card: next, practice: true });
      show();
    };
    // Öğreniliyor/merdivendeki kartta Zor/İyi/Kolay aynı sonucu veriyor → yalnız Bilemedim / Bildim
    const two = !practice && (inLadder(card) || ['new', 'learning'].includes(card.state || 'new'));
    const TWO_TR = { again: 'Bilemedim', good: 'Bildim' };
    const grades = h('div.grades.hidden' + (two ? '.two' : ''), (practice || two ? ['again', 'good'] : GRADES).map(g => h('button.g-' + g, { onclick: () => grade(g) },
      h('b', practice && g === 'good' ? (sel ? 'Biliyorum' : 'Tamam') : two ? TWO_TR[g] : GRADE_TR[g]), h('span', practice && g === 'good' ? (sel ? 'sıra değişmez' : 'yarın') : previewLabel(card, g)))));
    const isNew = (card.state || 'new') === 'new' && !card.reps;
    let open = false;
    const doReveal = () => { if (open) return; open = true; flip(box, () => { back.classList.remove('hidden'); grades.classList.remove('hidden'); reveal.remove(); knowBtn?.remove(); hint.classList.remove('hidden'); }); };
    const reveal = wmode ? h('span') : h('button.btn.primary.wide.big-btn', { onclick: doReveal }, 'Göster');
    const knowBtn = isNew && !wmode ? h('button.btn.wide.know', { onclick: () => knowIt(card) }, 'Biliyorum, gösterme') : null;
    const hint = h('p.small.muted.center.hidden', '← Tekrar · kaydır · İyi →');
    const box = h('div.card.flashcard', card.check ? h('span.chip.small.ok', 'haftalık kontrol') : null, practice ? h('span.chip.small', sel ? 'seçili kelime' : 'bir kez daha') : null, front, back);
    // Tek el: karta dokun = göster; açıkken sağa = İyi, sola = Tekrar
    unsw = swipe(box, { tap: () => !wmode && doReveal(), right: () => open && grade('good'), left: () => open && grade('again') });
    keyH = e => {
      if (wmode && !open) return; // yazma: Enter giriş kutusunda
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); doReveal(); }
      else if (open && '1234'.includes(e.key)) grade(practice ? (e.key === '1' ? 'again' : 'good') : GRADES[+e.key - 1]);
      else if (!open && isNew && (e.key === 'k' || e.key === 'K')) knowIt(card);
    };
    const skipBtn = !practice ? h('button.btn.tiny.ghost.skip-card', { type: 'button', onclick: () => {
      if (!confirm(`"${card.word}" kelimesini listeden çıkar? Artık tekrar sorulmayacak (Ayarlar'dan geri alabilirsin).`)) return;
      skipWord(store.get('cards', card.id) || card); toast('Listeden çıkarıldı'); done++; seenIds.add(card.id); show();
    } }, '✕ bu kelimeyi çıkar') : null;
    root.append(box, reveal, knowBtn, grades, hint, skipBtn);
  };
  show();
  return () => { removeEventListener('keydown', onKey); unsw?.(); };
}

// Defter cümlesi: tanıştıktan 2–4 gün sonraki tekrarda (ilk gün değil), günde en fazla 3 kelime
export const NB_MAX = 3;
function nbDay(card) {
  if (!card.intro || card.nb) return false;
  const d = (Date.parse(dayKey()) - Date.parse(card.intro)) / 864e5;
  if (d < 2 || d > 4) return false;
  const today = dayKey();
  if (store.all('cards').filter(c => c.nb === today).length >= NB_MAX) return false;
  store.put('cards', { ...card, nb: today }); card.nb = today;
  return true;
}

// Çağrışım (isteğe bağlı): zorlanılan kelimeye kendi bağın (ör. deplete → "depo boşaldı")
function mnemBox(card) {
  const cur = store.get('cards', card.id) || card;
  const inp = h('input.mnem-in', { type: 'text', placeholder: 'Çağrışım yaz (isteğe bağlı): deplete → depo boşaldı', value: cur.mnem || '', 'aria-label': 'Çağrışım' });
  inp.onchange = () => { const c = store.get('cards', card.id) || card; store.put('cards', { ...c, mnem: inp.value.trim() }); card.mnem = inp.value.trim(); };
  inp.onkeydown = e => e.stopPropagation();
  return h('div.mnem-row', inp);
}

// Yazma yüzü: anlam + boşluklu cümle → kelimeyi yaz. Yanlışsa doğrusunu bir kez yazdırır, sonra kartı açar.
let CONF = null; confusables().then(m => { CONF = m; }).catch(() => {});
// Karıştırılan eş: yalnız o kelimeyi de görmüşsen (kartında var, yeni değil) → { word, tr }
export function confPartners(card, cards = store.all('cards'), conf = CONF) {
  const ps = conf?.get(String(card.word || '').toLowerCase().trim()) || [];
  if (!ps.length) return [];
  const by = new Map(cards.filter(c => c && !c.deleted && (c.state || 'new') !== 'new').map(c => [String(c.word || '').toLowerCase().trim(), c]));
  return ps.filter(p => by.has(p)).map(p => ({ word: by.get(p).word, tr: by.get(p).tr || '' }));
}
let KNOWN = null; // yazmada "başka gerçek kelime" kontrolü için
import('../data.js').then(d => d.wordIndex()).then(m => { KNOWN = new Set([...m.keys()].map(k => String(k).toLowerCase())); }).catch(() => {});
// Ters modda (Tr → İng) ipucu: ilk harf + harf sayısı hep görünür; "?" ye dokununca son harf de açılır
function revHint(word) {
  const letters = String(word || '').replace(/[^A-Za-zçğıöşüÇĞİÖŞÜ]/g, '');
  if (letters.length < 2) return null;
  const last = h('button.rev-last', { type: 'button', title: 'son harf' }, '?');
  last.onclick = e => { e.stopPropagation(); last.textContent = letters[letters.length - 1]; last.classList.add('shown'); };
  return h('div.rev-hint.small.muted', 'İpucu: ',
    h('b', { lang: 'en' }, letters[0]), h('span.rev-mid', '·'.repeat(Math.max(1, letters.length - 2))), last,
    ` · ${letters.length} harf`);
}

function writeFront(card, en, done, onResult) {
  const sent = [card.ctx, card.ex, en?.core?.ex, ...(en?.ex || []).map(e => e.en)].map(x => blank(x, card.word)).find(Boolean);
  const w = card.word.trim();
  let reported = false;
  const report = ok => { if (reported) return; reported = true; onResult?.(ok); };
  const inp = h('input.write-in', { type: 'text', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', lang: 'en', placeholder: w[0] + '… ile başlayan kelime', 'aria-label': 'Kelimeyi yaz' });
  const msg = h('div.write-msg');
  let phase = 'ask', warned = false;
  const syns = new Set([...(card.syn || []), ...(en?.core?.syn || []), ...(en?.syn || [])].map(x => String(x || '').trim().toLowerCase()).filter(Boolean));
  const save = ok => { const cur = store.get('cards', card.id) || card; store.put('cards', { ...cur, ...writeResult(cur, ok) }); };
  const check = (giveUp = false) => {
    const v = inp.value;
    if (phase === 'ask') {
      if (!giveUp && typoOk(v, w, KNOWN)) { save(true); report(true); msg.className = 'write-msg ok'; msg.textContent = v.trim().toLowerCase() === w.toLowerCase() ? 'Doğru ✓' : `Doğru ✓ (yazımı: ${w})`; inp.disabled = true; btns.remove(); done(); return; }
      const t = v.trim().toLowerCase();
      // Karıştırılan eşi yazdıysa (cease yerine cause) → farkı göster, cezasız bir hak daha
      const pr = (CONF?.get(w.toLowerCase()) || []).includes(t);
      if (!giveUp && pr && !warned) {
        warned = true; msg.className = 'write-msg warn'; msg.innerHTML = '';
        const ptr = store.all('cards').find(c => String(c.word || '').toLowerCase() === t)?.tr;
        msg.append(h('b', { lang: 'en' }, v.trim()), ptr ? ` = ${ptr}. ` : ' başka kelime. ', 'Benzer yazılışlı kelimeyle karıştırdın; aranan ', h('b', card.tr || ''), ' anlamında. Bir daha dene.');
        inp.value = ''; inp.focus(); return;
      }
      // Başka harfle başlayan kelime (çoğu kez eş anlamlı) → cezasız bir hak daha
      if (!giveUp && t && !warned && t[0] !== w[0].toLowerCase()) {
        warned = true; msg.className = 'write-msg warn'; msg.innerHTML = '';
        msg.append(syns.has(t) ? `"${v.trim()}" de benzer anlamda, ama aranan kelime ` : 'Aranan kelime ', h('b', { lang: 'en' }, w[0].toUpperCase()), ` ile başlıyor (${w.length} harf). Bir daha dene.`);
        inp.value = ''; inp.placeholder = w[0] + '…'; inp.focus(); return;
      }
      save(false); report(false); phase = 'copy';
      msg.className = 'write-msg bad'; msg.innerHTML = ''; msg.append('Doğrusu: ', h('b', { lang: 'en' }, w), h('div.small', 'Akılda kalsın diye bir kez yaz.'), mnemBox(card));
      inp.value = ''; inp.focus(); giveBtn.remove();
    } else if (typoOk(v, w)) { inp.disabled = true; btns.remove(); msg.append(h('div.small.good-t', 'Tamam. Bu kelime birkaç gün daha yazılı gelecek.')); done(); }
    else { msg.querySelector('.small').textContent = 'Tam olarak yaz: ' + w; }
  };
  inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); check(); } };
  const okBtn = h('button.btn.primary', { type: 'button', onclick: () => check() }, 'Kontrol');
  const giveBtn = h('button.btn', { type: 'button', onclick: () => check(true) }, 'Bilmiyorum');
  const btns = h('div.row.write-btns', okBtn, giveBtn);
  setTimeout(() => inp.focus(), 50);
  return h('div.flash.write',
    h('span.chip.small.warn', 'Yazma · birkaç gündür hatırlamadın'),
    h('div.fword.tr', card.tr || '?'),
    sent ? h('div.ctx', { lang: 'en' }, sent) : null,
    card.mnem ? h('div.small.mnem', '💡 Çağrışımın: ' + card.mnem) : null,
    h('div.small.muted.write-hint', `İpucu: ${w[0]}${'_'.repeat(Math.max(0, w.length - 1)).split('').join(' ')} (${w.length} harf)`),
    inp, btns, msg);
}

// Kartın arka yüzü: diğer halleri + örnek cümleler (forms.json + words.json + kartın kendi örneği)
function extra(card, en) {
  const wrap = h('div.extra');
  const fam = en?.family || [];
  if (en?.verb || fam.length) {
    wrap.append(h('div.xh', 'Diğer halleri'));
    if (en.verb) wrap.append(h('div.vforms', { lang: 'en' }, en.verb, en.irregular ? h('span.chip.small.warn', 'düzensiz') : null));
    if (fam.length) wrap.append(h('div.fam', fam.map(f => h('div.famrow',
      h('b', { lang: 'en' }, f.w), h('span.small.muted', POS_TR[f.pos] || f.pos), h('span.small', f.tr || '')))));
  }
  const exs = [];
  const seen = new Set();
  // neredeyse aynı cümleleri ele (ilk 4 kelime aynıysa)
  const sig = t => t.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).slice(0, 4).join(' ');
  const add = (en_, tr_) => {
    const k = (en_ || '').trim(); if (!k) return;
    const sg = sig(k);
    const prev = exs.find(e => sig(e[0]) === sg);
    if (prev) { if (!prev[1] && tr_) prev[1] = tr_; return; }
    if (seen.has(k.toLowerCase())) return;
    seen.add(k.toLowerCase()); exs.push([k, tr_]);
  };
  if (card.ex) add(card.ex, '');
  if (en?.core?.ex) add(en.core.ex, '');
  for (const e of en?.ex || []) add(e.en, e.tr);
  if (exs.length) {
    wrap.append(h('div.xh', 'Örnek cümleler'));
    for (const [e, t] of exs.slice(0, 3)) wrap.append(h('div.exrow',
      h('div.ex', { lang: 'en', html: hl(e, card.word) || esc(e) }), t ? h('div.small.muted', t) : null));
  }
  if (!card.coll && en?.core?.coll) wrap.append(h('div.small', h('b', 'Kalıp: '), en.core.coll));
  return wrap.childNodes.length ? wrap : null;
}

// Kelime listesi etiketleri (words.json tags) → kaynak filtresi
const TAG_SRC = { remzi: 'Remzi Hoca listesi', zafer: 'Zafer Hoca listesi' };

function list(root) {
  const q = h('input', { type: 'search', placeholder: 'Ara (İng/Tr)' });
  const fs = h('select', h('option', { value: '' }, 'Tüm kaynaklar'),
    ['Notlarım', 'Çekirdek', 'Okuma', 'Hata', ...SRC].map(s => h('option', { value: s }, srcName(s))),
    Object.entries(TAG_SRC).map(([k, v]) => h('option', { value: 'tag:' + k }, v)));
  const LV = { known: 'Bildiklerim', grad: 'Öğrenildi', eksik: 'Anlam eksik' };
  const fst = h('select', h('option', { value: '' }, 'Tüm durumlar'), Object.entries(STATE_TR).filter(([k]) => k !== 'known').map(([k, v]) => h('option', { value: k }, v)),
    Object.entries(LV).map(([k, v]) => h('option', { value: k }, v)));
  const stOk = c => !fst.value || (fst.value === 'grad' ? level(c) === 'grad' : fst.value === 'eksik' ? !(c.tr || '').trim()
    : fst.value === 'review' ? c.state === 'review' && !isGraduated(c) : (c.state || 'new') === fst.value);
  const stars = hasStars();
  const sort = h('select', { 'aria-label': 'Sırala' }, h('option', { value: '' }, 'A–Z'), h('option', { value: 'star' }, '★ çok çıkan önce'));
  const top = h('input', { type: 'checkbox' });
  const ul = h('ul.list.compact');
  const count = h('div.small.muted');
  // Etiket: kartın kendi etiketi ya da çekirdek listedeki (words.json) etiketi — kendi notlarım da eşleşir
  let widx = null;
  const tagOk = (c, t) => (c.tags || []).includes(t) || (widx?.get((c.word || '').trim().toLowerCase())?.tags || []).includes(t);
  wordIndex().then(m => { widx = m; if (fs.value.startsWith('tag:')) draw(); });
  const draw = () => {
    const s = q.value.trim().toLowerCase();
    let cs = store.all('cards').filter(c =>
      (!s || (c.word || '').toLowerCase().includes(s) || (c.tr || '').toLowerCase().includes(s)) &&
      (!fs.value || (fs.value.startsWith('tag:') ? tagOk(c, fs.value.slice(4)) : (c.source || '').startsWith(fs.value))) &&
      stOk(c) && (!top.checked || (starOf(c.word) || 0) >= 4));
    cs.sort((a, b) => (sort.value === 'star' ? (starOf(b.word) || 0) - (starOf(a.word) || 0) : 0) || (a.word || '').localeCompare(b.word || '', 'en'));
    count.textContent = cs.length + ' kart';
    ul.innerHTML = '';
    for (const c of cs.slice(0, 300)) ul.append(h('li', h('a', { href: '#/kartlar/duzenle/' + encodeURIComponent(c.id) },
      h('b', { lang: 'en' }, c.word), stars ? starsEl(c.word, { tag: 'span' }) : null, h('span.small.muted', `${c.tr || ''}`),
      !(c.tr || '').trim() ? h('span.chip.bad.small', 'anlam eksik') : null,
      h('span.chip.small', stateTr(c)), needWrite(c) ? h('span.chip.small.warn', 'yazma') : null),
      c.state === 'known' ? h('button.btn.small.undo', { onclick: () => { unKnow(c); toast('Yeni kelimelere geri alındı'); draw(); } }, 'Geri al') : null));
    if (cs.length > 300) ul.append(h('li.muted.small', 'İlk 300 gösteriliyor, aramayı daralt'));
  };
  q.oninput = draw; fs.onchange = draw; fst.onchange = draw; sort.onchange = draw; top.onchange = draw;
  root.append(tabs('liste'), q, h('div.row', fs, fst),
    stars ? h('div.row.starbar', sort, h('label.switch.inline', top, h('span', '4★ ve üstü')),
      h('button.stars.info', { type: 'button', 'aria-label': STAR_TIP, onclick: () => toast(STAR_TIP) }, '?')) : null,
    count, ul);
  draw();
}

function form(root, c) {
  const f = (ph, v) => h('input', { placeholder: ph, value: v || '' });
  const word = f('kelime / öbek', c?.word), tr = f('Türkçe anlam', c?.tr), syn = f('eş anlamlılar (virgülle)', (c?.syn || []).join(', '));
  const coll = f('birlikte kullanıldığı kalıp (isteğe bağlı)', c?.coll);
  const note = h('textarea', { rows: 2, placeholder: 'not / örnek' }); note.value = c?.note || '';
  const curSrc = c?.source || 'Diğer';
  const srcOpts = SRC.includes(curSrc) ? SRC : [curSrc, ...SRC];
  const src = h('select', srcOpts.map(s => h('option', { value: s, selected: s === curSrc }, s)));
  const page = f('sayfa', c?.page);
  const preview = h('div.preview');
  const showPreview = async () => {
    preview.innerHTML = '';
    const w = word.value.trim(); if (!w) return;
    const en = await enrich(w);
    if (!en) return;
    if (!tr.value.trim() && en.core?.tr) tr.placeholder = 'öneri: ' + en.core.tr;
    const x = extra({ word: w }, en);
    if (x) preview.append(h('div.card.small-card', x));
  };
  word.addEventListener('change', showPreview);
  page.inputMode = 'numeric';
  root.append(tabs(c ? '' : 'ekle'),
    h('h2', c ? 'Kartı düzenle' : 'Yeni kart'),
    h('label', 'Kelime', word), h('label', 'Anlam', tr), h('label', 'Eş anlamlı', syn), h('label', 'Kalıp (eşdizim)', coll),
    h('label', 'Not', note),
    h('div.row', h('label.grow', 'Kaynak', src), h('label', { style: 'width:7rem' }, 'Sayfa', page)),
    c?.ctx ? h('div.ctx.small', { lang: 'en' }, c.ctx) : null,
    preview,
    h('button.btn.primary.wide', {
      onclick: e => {
        const b = e.currentTarget; if (b.dataset.busy) return; b.dataset.busy = 1; setTimeout(() => delete b.dataset.busy, 600);
        const w = word.value.trim(); if (!w) return toast('Kelime boş');
        const dup = !c && store.all('cards').find(x => (x.word || '').toLowerCase() === w.toLowerCase());
        if (dup) { toast('Bu kelime zaten var'); location.hash = '#/kartlar/duzenle/' + encodeURIComponent(dup.id); return; }
        store.put('cards', {
          ...(c || { id: uid('c'), state: 'new', createdAt: Date.now(), mine: Date.now() }),
          word: w, tr: tr.value.trim(), syn: syn.value.split(',').map(s => s.trim()).filter(Boolean),
          coll: coll.value.trim(), note: note.value.trim(), source: src.value, page: page.value.trim(),
          ...(c && (c.userEdited || tr.value.trim() !== (c.tr || '') || syn.value.split(',').map(s => s.trim()).filter(Boolean).join(',') !== (c.syn || []).join(',')
            || note.value.trim() !== (c.note || '') || coll.value.trim() !== (c.coll || '')) ? { userEdited: true } : {})
        });
        toast(c ? 'Kaydedildi' : 'Eklendi');
        if (c) location.hash = '#/kartlar/liste'; else { word.value = tr.value = syn.value = coll.value = note.value = ''; word.focus(); }
      }
    }, c ? 'Kaydet' : 'Ekle'),
    c ? h('button.btn.danger.wide', { onclick: () => { if (confirm('Kart silinsin mi?')) { store.del('cards', c.id); location.hash = '#/kartlar/liste'; } } }, 'Sil') : null,
    (showPreview(), null),
    c ? h('p.small.muted', `Durum: ${stateTr(c)} · tekrar aralığı ${c.interval || 0} gün · ${c.lapses || 0} kez unuttun`) : null
  );
}
