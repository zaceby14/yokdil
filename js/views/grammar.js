// Gramer: günlük set, hata kutusu, konu çalışması, kural notlarım
import * as store from '../store.js';
import { grammar, program, drills, passages } from '../data.js';
import { h, dayKey, seeded, uid, toast, TOPICS, topicName, addDays, fmtDate } from '../util.js';
import { freqLabel, TOPIC_FREQ, TOPIC_PARENT } from '../examfreq.js';
import { week, weakTopics, dayRec, updateDay, tick } from '../plan.js';
import { answer, openMistakes, mistakeToday, closedWeek, answerFor } from '../mistakes.js';
import { keyOf, isType, matches, practicePick, mixPractice, typeOf } from '../warm.js';
import { warmGate, inProgress } from './warmup.js';
import { topicLevels, pickDaily, levelOrder, trimKeep } from '../gplan.js';
import { runQuiz } from '../quiz.js';
import { makeAdapter, tomorrowLine } from '../adapt.js';
import { priorities } from '../priority.js';
import { SEC_Q, SPEED_WEEK } from '../strategy.js';
import { gItem, dItem, pItem, xItem, resolve } from '../qbank.js';
import { getPack } from '../pack.js';
import { gDue, gGrade, gFace } from '../gnotes.js';
import { soruTabs, lessonLink, emptyData } from './hub.js';

export default async function render(root, [mode, arg, arg2]) {
  if (mode === 'gunluk') return daily(root);
  if (mode === 'pratik') return practice(root, arg, arg2 === 'kural');
  if (mode === 'yanlis') return myWrongs(root, arg);
  if (mode === 'hata') return box(root);
  if (mode === 'konu') return byTopic(root, arg);
  return home(root);
}

const back = () => h('a.btn.small', { href: '#/gramer' }, '‹ Gramer');

// Günlük set: haftanın konusu + sınav ağırlığı + seviye ilerlemesi (L1 → L2 → L3, konu bazında). Hatalar ayrı görevde.
export async function dailySet() {
  const r = dayRec();
  if (r.gset?.length) return r.gset;
  const qs = await grammar();
  const w = await week();
  const p = await program();
  const weak = new Set(await weakTopics());
  const cur = new Set([...(w.grammar || []), ...(w.lessons || [])]);
  const prev = new Set(p.weeks.filter(x => x.n <= w.n).flatMap(x => [...(x.grammar || []), ...(x.lessons || [])]));
  const open = new Set(openMistakes().map(m => m.id));
  const lvOf = new Map(qs.map(q => [q.id, q.level || 1]));
  const logs = store.all('grammarLog').filter(l => l.kind === 'gramer');
  const seen = new Map();
  const lastDay = new Map();
  const topicLast = new Map();
  for (const l of logs) { seen.set(l.q, l.correct); if (l.day && (lastDay.get(l.q) || '') < l.day) lastDay.set(l.q, l.day); if (l.topic && l.day && (topicLast.get(l.topic) || '') < l.day) topicLast.set(l.topic, l.day); }
  const levels = topicLevels(logs.map(l => ({ ...l, level: l.level || lvOf.get(l.q) || 0 })));
  const ids = pickDaily(qs, { cur, prev, weak, seen, open, levels, lastDay, topicLast, today: dayKey(), n: store.settings().grammarCount || 9, rnd: seeded(dayKey()) });
  updateDay({ gset: [...ids], gkeep: ids.keep || [] });
  return ids;
}

const logAns = (it, ok, k, m) => answer(it.key, ok, it.info, m);

// Günlük tip soruları: her gün DAILY_TYPES farklı tip (dönüşümlü). Haftanın konusuna bağlı madde varsa o önce. Gün kaydında sabit.
// Dönüşüm sınav oranına göre (16 yuva = 4 gün): cümle tamamlama 4, cloze 3, ilgisiz 3, çeviri 2+2, paragraf tamamlama 2 (kısa denemede ayrıca hepsi).
export const TYPE_ROT = ['cumle-tamamlama', 'ceviri-en-tr', 'ilgisiz', 'cloze', 'ceviri-tr-en', 'cumle-tamamlama', 'paragraf-tamamlama', 'cloze',
  'cumle-tamamlama', 'ilgisiz', 'ceviri-en-tr', 'cloze', 'ceviri-tr-en', 'cumle-tamamlama', 'paragraf-tamamlama', 'ilgisiz'];
export const DAILY_TYPES = 5;
// Ayarlardaki soru sayısı küçükse tip sayısı da küçülür (en az 3 boşluk + 1 çıkmış kalsın)
export const typesFor = total => Math.max(1, Math.min(DAILY_TYPES, total - 4));
export function typeKeysFor(dayNum, ds, { cur = new Set(), seen = new Map(), rnd = Math.random, n = DAILY_TYPES, rot = TYPE_ROT } = {}) {
  const out = [];
  for (let j = 0; out.length < n && j < rot.length; j++) {
    const t = rot[(dayNum * n + j) % rot.length];
    if (out.some(k => k.t === t)) continue;
    const cand = [];
    for (const d of ds) if (d.type === t) (d.items || []).forEach((_, i) => cand.push({ key: `${d.id}#${i}`, cur: cur.has(d.topic), s: seen.has(`${d.id}#${i}`) ? (seen.get(`${d.id}#${i}`) ? 2 : 1) : 0, r: rnd() }));
    cand.sort((a, b) => a.s - b.s || (b.cur - a.cur) || a.r - b.r);
    if (cand[0]) out.push({ t, key: cand[0].key });
  }
  return out.map(x => x.key);
}
async function dailyTypes() {
  const r = dayRec();
  if (Array.isArray(r.tset)) return r.tset;
  const w = await week();
  const cur = new Set([...(w.grammar || []), ...(w.lessons || [])]);
  const seen = new Map(); for (const l of store.all('grammarLog')) seen.set(l.q, l.correct);
  const dayNum = Math.floor(Date.parse(dayKey() + 'T12:00:00Z') / 864e5);
  const keys = typeKeysFor(dayNum, await drills(), { cur, seen, rnd: seeded(dayKey() + 't'), n: typesFor(store.settings().grammarCount || 9) });
  updateDay({ tset: keys });
  return keys;
}

async function daily(root) {
  const r = dayRec();
  const ids = await dailySet();
  const gq = await grammar();
  const qs = new Map(gq.map(q => [q.id, q]));
  let items = ids.map(id => qs.get(id)).filter(Boolean).map(gItem);
  if (r.busy) items = items.slice(0, 3);
  else {
    const tk = await dailyTypes();
    const tItems = (await Promise.all(tk.map(k => resolve(k)))).filter(Boolean);
    // Haftanın konusundan 1 çıkmış soru (gün boyu sabit)
    let xk = r.xset;
    if (!Array.isArray(xk)) {
      const w = await week();
      const pri = priorities({ logs: store.all('grammarLog'), mistakes: store.all('mistakes') }).slice(0, 2).map(p => p.k);
      // Önce haftanın konusu (çıkmışta bu konu çoğu kez cümle tamamlama / çeviri sorusudur), yoksa en zayıf alan
      xk = (await pickX(w.grammar || [], 1, { rnd: seeded(dayKey() + 'x'), typeFirst: true })).map(p => p.key);
      if (!xk.length) xk = (await pickX(pri, 1, { rnd: seeded(dayKey() + 'x') })).map(p => p.key);
      updateDay({ xset: xk });
    }
    const xItems = (await Promise.all(xk.map(k => resolve(k)))).filter(Boolean).map(it => ({ ...it, label: 'Çıkmış · ' + it.label, cikmis: true }));
    // Toplam sabit: tip + çıkmış soruya yer aç; sarmal (eski konu) ve kelime soruları kalır
    items = trimKeep(items, tItems.length + xItems.length, dayRec().gkeep || [], it => it.key);
    tItems.forEach((t, j) => items.splice(Math.min(items.length, 3 + j * 3), 0, t));
    if (xItems.length) items = sprinkle(items, xItems);
  }
  // Anlık uyum havuzu: gramer + alıştırma maddeleri
  const lvOf = new Map(gq.map(q => [q.id, q.level || 1]));
  const pool = gq.map(q => ({ key: q.id, k: q.topic, level: q.level || 1, make: () => gItem(q) }));
  for (const d of await drills()) (d.items || []).forEach((_, i) => pool.push({ key: `${d.id}#${i}`, k: keyOf({ kind: 'drill', topic: d.topic || '', dtype: d.type }), level: d.level || 1, make: () => dItem(d, i) }));
  const seenM = new Map(); for (const l of store.all('grammarLog')) seenM.set(l.q, l.correct);
  const levels = () => topicLevels(store.all('grammarLog').filter(l => l.kind === 'gramer').map(l => ({ ...l, level: l.level || lvOf.get(l.q) || 0 })));
  const adapter = r.busy ? null : makeAdapter(pool, { seen: seenM, levels, gapMax: 1 });
  const box = h('div');
  root.append(back(), box);
  if (!items.length) { box.append(emptyData()); return; }
  const sid = 'gunluk:' + dayKey();
  root.insertBefore(await whyCard(ids, qs), box);
  const spd = await speedOpt();
  const go = () => runQuiz(box, items, {
    title: 'Günlük', extra: lessonLink, sid, name: 'Günlük gramer', source: 'Gramer', task: 'gramer', coach: true,
    onAnswer: logAns, adapt: adapter, speed: spd,
    onEnd: (res, el) => { tick('gramer'); const t = adapter && tomorrowLine(adapter.sum); if (t) el.querySelector('.endcard')?.append(h('p.small.tomorrow', t)); }
  });
  // Isınma: setteki zayıf konuların kural kartı (yarım oturuma dönerken gösterilmez)
  if (inProgress(sid)) go(); else noteGate(box, () => warmGate(box, items.map(it => keyOf(it.info)), go));
}

// Gramer notların: vadesi gelenler (günde ≤3) — kuralı hatırla, çevir, işaretle
export function noteGate(box, next) {
  const due = gDue();
  if (!due.length) return next();
  let i = 0;
  const show = () => {
    box.innerHTML = '';
    if (i >= due.length) return next();
    const n = due[i], f = gFace(n);
    const back = h('div.back.hidden.gnote-back', f.back);
    const btns = h('div.row.hidden',
      h('button.btn.grow', { onclick: () => { gGrade(n, false); i++; show(); } }, 'Hatırlamadım'),
      h('button.btn.primary.grow', { onclick: () => { gGrade(n, true); i++; show(); } }, 'Hatırladım'));
    const reveal = h('button.btn.wide', { onclick: () => { back.classList.remove('hidden'); btns.classList.remove('hidden'); reveal.remove(); } }, 'Notu göster');
    box.append(h('section.card.gnote-card',
      h('div.small.muted', `Gramer notun · ${i + 1}/${due.length}`),
      h('div.fword.gnote-front', f.front),
      h('p.small.muted', 'Kuralı aklından söyle, sonra notuna bak.'),
      back, reveal, btns),
      h('button.btn.small.ghost', { onclick: () => { i = due.length; show(); } }, 'Atla'));
  };
  show();
}

// "Bu set neden böyle?": konu başına soru sayısı, neden ve seviye (cevaplarına göre)
async function whyCard(ids, qs) {
  const w = await week();
  const cur = new Set([...(w.grammar || []), ...(w.lessons || [])]);
  const weak = new Set(await weakTopics());
  const levels = await gLevels();
  const logs = store.all('grammarLog').filter(l => l.kind === 'gramer');
  const acc = {};
  for (const l of logs) { const a = acc[l.topic] ||= [0, 0]; a[1]++; if (l.correct) a[0]++; }
  const cnt = {};
  for (const id of ids) { const t = qs.get(id)?.topic; if (t) cnt[t] = (cnt[t] || 0) + 1; }
  const rows = Object.entries(cnt).sort((a, b) => b[1] - a[1]).map(([t, n]) => {
    const why = weak.has(t) ? 'zorlandığın konu' : cur.has(t) ? 'bu haftanın konusu' : 'tekrar';
    const a = acc[t];
    return h('li', h('b', `${n} × ${topicName(t)}`), h('span.small.muted', ` · ${why} · seviye ${levels[t] || 1}/3${a ? ` · şu ana kadar %${Math.round(100 * a[0] / a[1])} doğru` : ''}`));
  });
  const det = h('details.card.why', h('summary', 'Bu set neden böyle? ', h('span.small.muted', 'cevaplarına göre seçildi')),
    h('ul.list.compact', rows),
    h('p.small.muted.why-types', `Her gün ${DAILY_TYPES} soru tipi sorusu (çeviri, cümle tamamlama, ilgisiz, cloze…) ve haftanın konusundan 1 çıkmış soru gelir: sınavın çoğu bu tiplerden.`),
    h('p.small.muted', 'Bir konuda %70 doğruyu geçince sorular zorlaşır. Yanlış yaparsan aynı kuraldan bir pekiştirme sorusu 2 soru sonra gelir; 3 doğruda sıradaki soru zorlaşır.'));
  return det;
}

// Konu seviyeleri (gramer kayıtlarından)
async function gLevels() {
  const lvOf = new Map((await grammar()).map(q => [q.id, q.level || 1]));
  return topicLevels(store.all('grammarLog').filter(l => l.kind === 'gramer').map(l => ({ ...l, level: l.level || lvOf.get(l.q) || 0 })));
}

// Konu/soru tipi havuzu: [{key, level, make}]
export async function poolFor(k) {
  const out = [];
  if (!isType(k) || k === 'bosluk') for (const q of await grammar()) if (k === 'bosluk' || q.topic === k) out.push({ key: q.id, level: q.level || 1, make: () => gItem(q) });
  if (k === 'paragraf') for (const p of await passages()) (p.questions || []).forEach((_, i) => out.push({ key: `${p.id}#${i}`, level: p.level || 1, make: () => pItem(p, i) }));
  for (const d of await drills()) if (isType(k) ? d.type === k : d.topic === k) (d.items || []).forEach((_, i) => out.push({ key: `${d.id}#${i}`, level: d.level || 1, make: () => dItem(d, i) }));
  return out;
}

// Çıkmış (gizli paket, IndexedDB) havuzu: konu ya da soru tipi eşleşmesi; diyalog hariç; etiket "Çıkmış · …"
export async function xPoolFor(k) {
  const out = [];
  const pack = await getPack().catch(() => null);
  for (const e of pack?.exams || []) for (const q of e.questions || []) {
    if (!q || q.type === 'diyalog' || !Array.isArray(q.options)) continue;
    if (isType(k) ? q.type !== k : q.topic !== k) continue;
    out.push({ key: `${e.id}:${q.n}`, level: 2, x: true, dtype: q.type || '', make: () => { const it = xItem(e, q); const os = /^(yokdil|yds)-/.test(e.id); return { ...it, label: (os ? 'Çıkmış · ' : 'Kaynağın · ') + it.label, cikmis: os }; } });
  }
  return out;
}

// Çıkmış sorudan serpiştirme: verilen konu/tiplerden, hiç görülmemiş (yoksa en eski görülen) n soru. Paket yoksa boş.
const OSYM = /^(yokdil|yds)-/;
export async function pickX(keys, n = 1, { exclude = new Set(), rnd = Math.random, src = 'osym', typeFirst = false } = {}) {
  const last = new Map(); for (const l of store.all('grammarLog')) last.set(l.q, Math.max(last.get(l.q) || 0, l.at || 1));
  const pool = [];
  // Yalnız ÖSYM çıkmışları (yayınevi soruları değil); önce YÖKDİL Fen, sonra YDS
  for (const k of [...new Set(keys)].filter(Boolean)) for (const p of await xPoolFor(k)) if (!exclude.has(p.key) && (src === 'osym' ? OSYM.test(p.key) : !OSYM.test(p.key))) pool.push(p);
  const uniq = [...new Map(pool.map(p => [p.key, p])).values()];
  const rank = p => (/^yokdil/.test(p.key) ? 0 : 1);
  // typeFirst: aynı konunun boşluk dışı (cümle tamamlama, çeviri…) çıkmışı önce — boşluk zaten günlük sette çok
  const tr = p => (typeFirst && p.dtype && !['bosluk', 'cloze'].includes(p.dtype) ? 0 : 1);
  uniq.sort((a, b) => (last.has(a.key) - last.has(b.key)) || tr(a) - tr(b) || rank(a) - rank(b) || (last.get(a.key) || 0) - (last.get(b.key) || 0) || rnd() - 0.5);
  return uniq.slice(0, n);
}
// Saf: çıkmış soruları listeye serpiştir (eşit aralıkla, ilk soru özgün kalır)
export function sprinkle(items, xs) {
  const out = [...items];
  xs.forEach((x, j) => out.splice(Math.min(out.length, Math.round((j + 1) * out.length / (xs.length + 1)) + j), 0, x));
  return out;
}

// Hız çubuğu: 5. haftadan itibaren (deneme dışı pratik)
export async function speedOpt() {
  const w = await week();
  if ((w.n || 0) < SPEED_WEEK) return null;
  return it => SEC_Q[typeOf(it?.info || {})] || SEC_Q.bosluk;
}

const backP = () => h('a.btn.small', { href: '#/eksikler' }, '‹ Eksikler');

// "5 soru çöz": önce yanlış yapılanlar, sonra seviyeye uygun yeniler. kural=true → önce kural kartı
async function practice(root, k, kural) {
  const own = await poolFor(k), xs = await xPoolFor(k);
  const levels = await gLevels();
  const ids = mixPractice(own, xs, { logs: store.all('grammarLog'), mistakes: store.all('mistakes'), allowed: isType(k) ? 3 : levels[k] || 1, n: 5 });
  const by = new Map([...own, ...xs].map(p => [p.key, p]));
  const items = ids.map(id => by.get(id).make());
  const el = h('div');
  root.append(backP(), h('h2', topicName(k) + ' · 5 soru'), el);
  if (!items.length) { el.append(h('p.muted', 'Bu konuda soru yok.')); return; }
  const sid = 'pratik:' + k;
  const seenM = new Map(); for (const l of store.all('grammarLog')) seenM.set(l.q, l.correct);
  const adapter = makeAdapter(own.map(p => ({ ...p, k })), { seen: seenM, keyFn: () => k });
  const sp = await speedOpt();
  const go = () => runQuiz(el, items, { title: topicName(k), extra: lessonLink, sid, name: topicName(k) + ' · 5 soru', source: 'Gramer', coach: true, onAnswer: logAns, adapt: adapter, speed: sp,
    onEnd: (res, e2) => { const t = tomorrowLine(adapter.sum); if (t) e2.querySelector('.endcard')?.append(h('p.small.tomorrow', t)); } });
  if (kural) warmGate(el, [k], go, { force: true }); else go();
}

// "Yanlışlarım": hata kutusunda o konuya / tipe ait açık sorular (tüm kaynaklar)
async function myWrongs(root, k) {
  const ms = openMistakes().filter(m => matches(m, k)).sort((a, b) => (a.due || '').localeCompare(b.due || '') || (b.wrongs || 0) - (a.wrongs || 0));
  const items = (await Promise.all(ms.slice(0, 20).map(m => resolve(m.id)))).filter(Boolean);
  const el = h('div');
  root.append(backP(), h('h2', 'Yanlışlarım · ' + topicName(k)), el);
  if (!items.length) { el.append(h('div.card', h('p', 'Bu konuda açık yanlış yok.'), h('a.btn.wide', { href: '#/gramer/pratik/' + encodeURIComponent(k) }, '5 soru çöz'))); return; }
  runQuiz(el, items.map(e => ({ ...e, label: 'Yanlış · ' + e.label })), { title: 'Yanlışlarım', extra: lessonLink, name: 'Yanlışlarım · ' + topicName(k), coach: true, onAnswer: logAns });
}

// Hata tekrarı: bugün en fazla 8 soru (tüm kaynaklar)
async function box(root) {
  const hs = mistakeToday();
  const mdone = new Set(store.get('days', dayKey())?.mdone || []);
  const left = hs.ids.filter(id => !mdone.has(id) && !store.all('grammarLog').some(l => l.q === id && l.day === dayKey() && l.hset));
  const items = (await Promise.all(left.map(id => resolve(id)))).filter(Boolean);
  const el = h('div');
  const cw = closedWeek(store.all('mistakes'));
  root.append(back(), h('h2', `Hata tekrarı · bugün ${hs.total}`), cw ? h('p.small.good-t.closed-week', `Bu hafta ${cw} yanlışı kapattın ✓`) : null, el);
  if (!items.length) {
    el.append(h('div.card', h('p', hs.total ? 'Bugünkü hata tekrarı bitti.' : 'Bugün tekrar edilecek hata yok.'), nextMistakes()));
    if (hs.total) tick('hata');
    return;
  }
  // Aynı yanlışı ikinci kez görüyorsan: aynı kuraldan YENİ bir soru gelir (ezber değil kural). Doğru cevap yanlışı ilerletir.
  const gq = await grammar();
  const lastQ = new Map(); for (const l of store.all('grammarLog')) lastQ.set(l.q, l.at || 0);
  const used = new Set(items.map(x => x.key));
  const final = items.map(e => {
    const m = store.get('mistakes', e.key);
    if (!m || !(m.stage > 0 || (m.wrongs || 0) >= 2) || e.info?.kind !== 'gramer') return { ...e, label: 'Hata · ' + e.label };
    const sib = siblingOf(gq, e, { used, lastQ });
    if (!sib) return { ...e, label: 'Hata · ' + e.label };
    used.add(sib.id);
    return { ...gItem(sib), mkey: e.key, label: 'Hata · aynı kuraldan yeni soru' };
  });
  runQuiz(el, final, { title: 'Hata', extra: lessonLink, sid: 'hata:' + dayKey(), name: 'Hata tekrarı', task: 'hata', coach: true,
    onAnswer: (it, ok, k, x) => { logAns(it, ok, k, x); if (it.mkey) answerFor(it.mkey, ok, it.info); }, onEnd: () => tick('hata') });
}

async function byTopic(root, topic) {
  const qs = (await grammar()).filter(q => q.topic === topic);
  const el = h('div');
  root.append(back(), h('h2', topicName(topic)), el);
  if (!qs.length) { el.append((await grammar()).length ? h('p.muted', 'Bu konuda soru yok') : emptyData()); return; }
  const seenOk = new Set(store.all('grammarLog').filter(l => l.correct).map(l => l.q));
  const order = levelOrder(qs.filter(q => !seenOk.has(q.id))).concat(levelOrder(qs.filter(q => seenOk.has(q.id))));
  const xs = inProgress('konu:' + topic) ? [] : (await pickX([topic], 2)).map(p => p.make());
  runQuiz(el, sprinkle(order.slice(0, 8 - xs.length).map(gItem), xs), { extra: lessonLink, sid: 'konu:' + topic, name: topicName(topic), source: 'Gramer', coach: true, onAnswer: logAns });
}

async function home(root) {
  const w = await week();
  const qs = await grammar();
  const weak = await weakTopics();
  const hs = mistakeToday();
  const r = dayRec();
  const acc = {};
  for (const l of store.all('grammarLog')) if (l.kind === 'gramer') { const a = acc[l.topic] ||= [0, 0]; a[1]++; if (l.correct) a[0]++; }
  const cnt = {}; for (const q of qs) cnt[q.topic] = (cnt[q.topic] || 0) + 1;
  root.append(
    soruTabs('gramer'),
    h('h2', 'Gramer'),
    h('p.small.muted.screen-why', 'Her gün birkaç soru: sınavdaki boşluk sorularının kuralları.'),
    qs.length ? null : emptyData(),
    h('div.chips', h('span.muted.small', `Hafta ${w.n}: `), (w.grammar || []).map(t => h('span.chip.ok', topicName(t)))),
    h('a.btn.primary.wide.big-btn', { href: '#/gramer/gunluk' }, r.tasks?.gramer ? 'Günün soruları ✓ (yeniden çöz)' : `Günün soruları · ${r.busy ? 3 : store.settings().grammarCount} soru`),
    hs.total ? h('a.btn.wide', { href: '#/gramer/hata' }, `Hata tekrarı · bugün ${hs.done}/${hs.total}`) : h('p.small.muted', 'Bugün hata tekrarı yok.'),
    h('h3', 'Konular'),
    h('p.small.muted', '~13,8/sınav = gerçek YÖKDİL Fen\'de ortalama soru sayısı (80 sorudan). ↳ = o konunun alt başlığı.'),
    h('ul.list.compact', [...new Set([...Object.keys(TOPICS), ...Object.keys(cnt)])].filter(t => cnt[t])
      .sort((a, b) => (TOPIC_FREQ[b] ?? (TOPIC_FREQ[TOPIC_PARENT[b]] ?? 0) / 3) - (TOPIC_FREQ[a] ?? (TOPIC_FREQ[TOPIC_PARENT[a]] ?? 0) / 3)).map(t => {
      const a = acc[t];
      return h('li', h('a', { href: '#/gramer/konu/' + t },
        h('b', topicName(t)), (a && a[1] >= 10 ? a[0] / a[1] < 0.6 : weak.includes(t) && a) ? h('span.chip.bad.small', 'zayıf') : null,
        h('span.small.muted', `${freqLabel(t, topicName) ? freqLabel(t, topicName) + ' · ' : ''}${cnt[t]} soru${a ? ` · %${Math.round(a[0] / a[1] * 100)}` : ''}`)));
    })),
    notes()
  );
}

// Kural notlarım: seed + kullanıcı
function notes() {
  const wrap = h('section');
  const draw = () => {
    wrap.innerHTML = '';
    const ns = store.all('notes').filter(n => n.kind !== 'quick').sort((a, b) => (a.topic || '').localeCompare(b.topic || '') || (a.createdAt || 0) - (b.createdAt || 0));
    const topic = h('select', h('option', { value: '' }, 'Konu (ops.)'), Object.entries(TOPICS).map(([k, v]) => h('option', { value: k }, v)));
    const text = h('textarea', { rows: 2, placeholder: 'Yeni kural notu' });
    wrap.append(
      h('h3', `Kural notlarım (${ns.length})`),
      h('ul.notes', ns.map(n => h('li',
        n.topic ? h('span.chip.small', topicName(n.topic)) : null,
        n.title ? h('b', n.title + ' ') : null,
        h('span', n.text), n.ex ? h('div.small.muted', { lang: 'en' }, n.ex) : null,
        h('button.icon-x.small', { 'aria-label': 'sil', onclick: () => { if (confirm('Not silinsin mi?')) { store.del('notes', n.id); draw(); } } }, '×')))),
      h('div.card', topic, text, h('button.btn.wide', {
        onclick: () => {
          if (!text.value.trim()) return toast('Not boş');
          store.put('notes', { id: uid('n'), topic: topic.value, text: text.value.trim(), origin: 'user', createdAt: Date.now() });
          draw();
        }
      }, 'Not ekle'))
    );
  };
  draw();
  return wrap;
}

// Sıradaki hata tekrarı: "3 yanlış yarın gelecek"
function nextMistakes() {
  const open = store.all('mistakes').filter(m => !m.solved && m.due && m.kind !== 'hafiza' && m.due > dayKey());
  if (!open.length) return h('p.small.muted', 'Bekleyen yanlış yok.');
  const first = open.map(m => m.due).sort()[0];
  const n = open.filter(m => m.due === first).length;
  const when = first === addDays(dayKey(), 1) ? 'yarın' : fmtDate(first);
  return h('p.small.muted.next-mistakes', `${n} yanlış ${when} gelecek` + (open.length > n ? ` · toplam ${open.length} bekliyor` : '') + '. Yanlışı ilk gün değil, 1-3-7 gün arayla tekrar etmek daha kalıcı.');
}

// Saf: aynı konudan, aynı ya da kolay seviyede, son 14 günde görülmemiş başka bir soru
export function siblingOf(qs, it, { used = new Set(), lastQ = new Map(), now = Date.now() } = {}) {
  const t = it.info?.topic, lv = it.info?.level || qs.find(q => q.id === it.key)?.level || 1;
  const c = qs.filter(q => q.topic === t && q.id !== it.key && !used.has(q.id) && (q.level || 1) <= lv && now - (lastQ.get(q.id) || 0) > 14 * 864e5);
  return c.sort((a, b) => (lastQ.get(a.id) || 0) - (lastQ.get(b.id) || 0) || (b.level || 1) - (a.level || 1) || a.id.localeCompare(b.id))[0] || null;
}
