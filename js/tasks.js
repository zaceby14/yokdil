// Bugünün görevleri (Bugün ekranı + bitiş ekranlarındaki "Sıradaki" düğmesi ortak)
import * as store from './store.js';
import { h } from './util.js';
import { week, dayRec, tick, taskList, newLimit, finalMode, backlog, BACKLOG_SOFT } from './plan.js';
import { dueInfo, newQueue, needWrite, WRITE_MAX } from './srs.js';
import { mistakeToday } from './mistakes.js';
import { kisaTitle, KISA } from './kisa.js';
import { dayKey, parseDay, addDays } from './util.js';
import { nextReading } from './readpick.js';
import { isStudied } from './vocab.js';
import { lessons } from './data.js';
import { lessonTopic } from './qbank.js';
import { HALF_MIN } from './strategy.js';

export const SEC_PER_CARD = 8;           // tekrar kartı ≈ 8 sn
export const NEW_SEC = 40;               // yeni kelime akışında kelime başına ~40 sn (tanış + hatırla + pekiştir)
export const newMin = n => Math.ceil(n * NEW_SEC / 60); // Bugün ve Kelime ekranı aynı süreyi gösterir
// Günlük set: boşluk ~1 dk, tip sorusu (çeviri, cümle tamamlama, ilgisiz…) ~1,6 dk; tipler setin ~%60'ı
export const gramerMin = n => Math.round(n * (0.4 * 1 + 0.6 * 1.6));
export const SEC_WRITE = 25;             // yazma kartı ≈ 25 sn
export const cardMin = (n, w = 0) => n ? Math.max(1, Math.ceil((n * SEC_PER_CARD + Math.min(w, n) * (SEC_WRITE - SEC_PER_CARD)) / 60)) : 0;

const LABEL = { ders: 'Günün dersi', kart: 'Kart tekrarı', yeni: 'Yeni kelime', gramer: 'Günün soruları', hata: 'Hata tekrarı', okuma: 'Okuma', deneme: 'Deneme', kisa: 'Kısa deneme' };
const WD = { Paz: 0, Pzt: 1, Sal: 2, Çar: 3, Per: 4, Cum: 5, Cmt: 6 };
// Kısa deneme bağlantısı: yarım kalan varsa ona, yoksa yeni
const openKisa = size => store.all('progress').filter(p => p.id?.startsWith('exam:kisa') && p.kisa === size && p.startedAt && !p.done).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
export const kisaHref = size => { const o = openKisa(size); return o ? '#/deneme/sinav/' + encodeURIComponent(o.examId) : '#/deneme/yeni/' + size; };
// Bugün programda kısa deneme var mı? (haftanın "kisa" alanı + gün) → boyut
export function kisaToday(w, today = dayKey()) {
  const k = w?.kisa;
  if (!k || !KISA[k.size || 'mini']) return null;
  const wd = parseDay(today).getDay();
  return (k.day in WD ? WD[k.day] : 0) === wd ? (k.size || 'mini') : null;
}

// Bu haftanın kısa denemesi (aynı boyut) hafta içinde erken yapıldıysa görev tamam sayılır
export function kisaDoneThisWeek(w, size, today = dayKey()) {
  const from = w?.dates?.[0] || addDays(today, -6);
  return store.all('mocks').some(m => m && m.kind === 'kisa' && m.size === size && (m.date || '') >= from && (m.date || '') <= today);
}

// Günün dersi: bu haftanın okunmamış ilk dersi (günde 1). Okununca o gün aynı ders ✓ kalır; hafta bitince görev çıkmaz.
export async function dayLesson(w, r = dayRec()) {
  const ls = (await lessons().catch(() => [])).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  if (r.dersId) return ls.find(l => l.id === r.dersId) || null;
  const g = new Set(w.grammar || []), k = new Set(w.lessons || []);
  return ls.find(l => (g.has(lessonTopic(l)) || k.has(l.id)) && !store.get('progress', 'ders:' + l.id)?.read) || null;
}

export async function todayTasks() {
  const w = await week();
  const r = dayRec();
  const busy = !!r.busy;
  const fin = await finalMode();
  if (fin.on && fin.left === 0) return []; // sınav günü: görev yok (Bugün'de sınav günü listesi)
  const di = dueInfo(), due = di.list.length;
  const nl = busy ? 0 : await newLimit();
  const nq = busy ? 0 : (await newQueue()).length;
  const gN = busy ? 3 : store.settings().grammarCount;
  const hs = busy ? { ids: [], done: 0, total: 0 } : mistakeToday();
  if (hs.total && hs.done >= hs.total && !r.tasks?.hata) tick('hata');
  const tpl = Object.fromEntries((w.prog.daily?.normal || []).map(x => [x.key, x.min]).filter(([k]) => k));
  const min = { ...tpl, ...(w.min || {}) };
  const rr = dayRec();
  // Yeni kelime akışında takılınan kelimeler (bugün tanışılan, öğreniliyor): kart tekrarı bitmiş olsa bile bir kez daha
  const fresh = di.list.filter(c => c.intro === dayKey() && c.ekIntro !== dayKey() && ['learning', 'relearn'].includes(c.state) && (c.lastReview || 0) > (rr.kartAt || 0)).length;
  const brake = !busy && (store.settings().newLimit == null || store.settings().newLimit === '') && backlog().overdue > BACKLOG_SOFT;
  const kz = busy || fin.on ? null : kisaToday(w);
  const rd = busy ? null : await nextReading().catch(() => null);
  const dl = busy || fin.on ? null : await dayLesson(w, rr);
  const T = {
    ders: { sub: dl ? dl.title : '', go: dl ? '#/dersler/' + encodeURIComponent(dl.id) : '#/dersler', min: dl?.minutes || 6 },
    kart: { sub: due ? (fresh ? `${fresh} yeni kelime bir kez daha` : `${due} tekrar`) + (di.overflow ? ` · ${di.overflow} tanesi sonraki günlere yayıldı` : '') : 'Bekleyen yok', go: '#/kartlar/calis', min: cardMin(due, Math.min(WRITE_MAX - (rr.wids || []).length, di.list.filter(c => needWrite(c)).length)) },
    yeni: { sub: nq ? `${nq} yeni kart` + (brake ? ' · birikmiş tekrar var, az yeni' : '') : `bugünlük bitti (${rr.newDone || 0}/${nl})` + (brake && !nl ? ' · önce birikmiş tekrar' : ''), go: '#/kartlar/yeni', min: newMin(nq) },
    gramer: { sub: `${gN} soru · 3 bölüm`, go: '#/gramer/gunluk', min: busy ? gN : gramerMin(gN) },
    hata: { label: `Hata tekrarı (${hs.done}/${hs.total})`, sub: 'eski yanlışlar · tüm bölümler', go: '#/gramer/hata', min: Math.max(1, Math.ceil(hs.total * 0.75)) },
    okuma: rr.tasks?.okuma && rr.readTitle ? { sub: rr.readTitle + ' · okundu', go: '#/okuma', min: rd?.min || min.okuma || 20 }
      : { label: rd?.micro ? 'Kısa okuma' : undefined, sub: rd ? rd.title + (rd.gizli ? ' · kaynağım' : rd.micro ? ' · 1 parça + 3 soru' : '') : 'parça + bilinmeyen kelime', go: rd?.href || '#/okuma', min: rd?.micro ? 10 : rd?.min || min.okuma || 20 },
    deneme: { sub: w.mock?.title || 'çıkmış sınav ya da 8 soruluk set', go: mockHref(w.mock), min: 0 },
    kisa: { label: kisaTitle(kz || 'mini'), sub: 'sınav gibi · çıkmış değil · ipucu yok', go: kisaHref(kz || 'mini'), min: KISA[kz || 'mini'].min, note: w.kisa?.title ? w.kisa.title + ' · ' + TANI_NOTE : '' }
  };
  // Son 14 gün: hafta içi deneme görevi = mini kısa deneme (programda o gün tam/yarım çıkmış yoksa)
  const wdN = parseDay(dayKey()).getDay();
  const progMock = !!(w.mock && w.mock.day in WD && WD[w.mock.day] === wdN);
  const finMini = fin.on && !busy && wdN >= 1 && wdN <= 5 && !progMock;
  if (finMini) Object.assign(T.deneme, { label: kisaTitle('mini'), sub: 'sınav gibi · çıkmış değil', go: kisaHref('mini'), min: KISA.mini.min });
  if (fin.on && rr.mock && !rr.tasks?.deneme) tick('deneme');
  const r3 = dayRec();
  // Deneme günü (programdaki çıkmış deneme — son 14 günde de —, kısa deneme ya da son 14 gün hafta içi mini): ana liste kart tekrarı + deneme; gerisi isteğe bağlı
  const xm = !busy && progMock ? w.mock : null;
  if (xm) Object.assign(T.deneme, { label: xm.kind === 'tam' ? 'Tam deneme (180 dk)' : `Yarım deneme (${xm.n || 40} soru · ${HALF_MIN} dk)`, sub: xm.title || 'çıkmış sınav', go: mockHref(xm), min: xm.kind === 'tam' ? 180 : HALF_MIN, note: mockNote(xm) });
  const mockDay = !!(kz || xm || finMini);
  // Deneme günü: kartın ilk 10 dk'sı yeter
  if (mockDay && T.kart.min > 10) Object.assign(T.kart, { min: 10, sub: T.kart.sub + ' · deneme günü: 10 dk yeter' });
  // Geri dönüş günü: yalnız kart + gramer zorunlu (~15 dk); gerisi isteğe bağlı
  const back = !busy && !mockDay && di.comeback;
  // Tam denemeden sonraki gün: 3 adımlı analiz (neden çipleri → en çok kaybettiren 2 bölüm → tek süre hedefi)
  const yday = addDays(dayKey(), -1);
  const fm = busy ? null : store.all('mocks').find(m => m.date === yday && m.src === 'cikmis' && !m.half && !m.pct && !m.sample && m.examId);
  if (fm) T.analiz = { label: 'Deneme analizi (3 adım)', sub: 'nedenler 10 dk · en zayıf 2 bölümden 10\'ar soru · bir süre hedefi', go: '#/cikmis/sonuc/' + encodeURIComponent(fm.examId), min: 30 };
  const keys = [...new Set([...(fm ? ['analiz'] : []), ...(dl && !mockDay && !back ? ['ders'] : []), ...taskList(busy, fin.on), ...(xm ? ['deneme'] : []), ...(kz ? ['kisa'] : [])])].filter(k => k !== 'hata' || hs.total).filter(k => !(fin.on && k === 'yeni' && !nl))
    .filter(k => !(k === 'deneme' && fin.on && !finMini && !xm)); // son 14 gün hafta sonu, programda deneme yoksa boş "Deneme" görevi yok
  // Bekleyen kart yoksa boş görev gösterme (kart çalışılmışsa ✓ kalır)
  const none = !mockDay && !fin.on && !due && !r3.tasks?.kart && !store.all('cards').some(isStudied);
  return orderMockDay(keys.filter(k => !(k === 'kart' && none)), mockDay).map(k => ({
    key: k, label: T[k].label || LABEL[k], sub: T[k].sub, go: T[k].go, min: T[k].min, note: T[k].note || '', done: (!!r3.tasks?.[k] && !(k === 'kart' && fresh)) || (k === 'kart' && !due) || (k === 'deneme' && !!r3.mock) || (k === 'kisa' && kisaDoneThisWeek(w, kz)),
    optional: k !== 'analiz' && ((mockDay && !MOCK_DAY_MAIN.includes(k)) || (back && !['kart', 'gramer'].includes(k)))
  }));
}

// Saf: deneme günü sırası (deneme önce, sonra kart; diğerleri isteğe bağlı sonda)
export const MOCK_DAY_MAIN = ['deneme', 'kisa', 'kart'];
export function orderMockDay(keys, mockDay) {
  if (!mockDay) return keys;
  return [...MOCK_DAY_MAIN.filter(k => keys.includes(k)), ...keys.filter(k => !MOCK_DAY_MAIN.includes(k))];
}

// Tanı denemesi gibi programdaki denemenin tek satır açıklaması (program.json "note"; "Tanı" başlıklıda varsayılan)
export const TANI_NOTE = 'Seviyeni görmek için; sonuç önemli değil.';
export const mockNote = m => m?.note || (/^tanı/i.test(m?.title || '') ? TANI_NOTE : '');

// Programdaki deneme bağlantısı (yarım → ilk 40 soru / 65 dk)
export const mockHref = m => !m?.exam ? '#/cikmis' : '#/cikmis/sinav/' + encodeURIComponent(m.exam) + (m.kind === 'tam' ? '' : '/yarim');

// Sıradaki görev düğmesi (bitiş ekranları için); yoksa Bugün
export async function nextTaskBtn(current) {
  const ts = await todayTasks().catch(() => []);
  const n = ts.find(t => !t.done && t.key !== current);
  return n ? h('a.btn.primary.wide.next-task', { href: n.go }, `Sıradaki: ${n.label} ›`) : h('a.btn.wide', { href: '#/bugun' }, 'Bugün ›');
}
