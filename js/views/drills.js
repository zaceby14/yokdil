// Soru tipi oturumu (#/alistirma/<tip>) + bölüm ekranlarındaki tip satırları
import * as store from '../store.js';
import { drills, grammar, passages, seedUser } from '../data.js';
import { h, shuffle, TYPES } from '../util.js';
import { typeLabel } from '../examfreq.js';
import { week } from '../plan.js';
import { answer } from '../mistakes.js';
import { runQuiz } from '../quiz.js';
import { dItem, gItem, pItem } from '../qbank.js';
import { lessonLink, emptyData } from './hub.js';
import { SECTIONS, sectionOfType, YDS_ONLY, qTag } from '../sections.js';
import { keyOf } from '../warm.js';
import { warmGate, inProgress } from './warmup.js';
import { pickX, sprinkle, speedOpt } from './grammar.js';

// Tip → tüm öğe anahtarları (gramer sorusu kendi tipine: çoğu boşluk, "cümle tamamlama kuralları" cümle tamamlama)
export async function bank() {
  const out = {};
  const add = (t, key, make) => (out[t] ||= []).push({ key, make });
  for (const q of await grammar()) add(q.type || 'bosluk', q.id, () => gItem(q));
  for (const p of await passages()) (p.questions || []).forEach((_, i) => add('paragraf', `${p.id}#${i}`, () => pItem(p, i)));
  for (const d of await drills()) (d.items || []).forEach((_, i) => add(d.type, `${d.id}#${i}`, () => dItem(d, i)));
  return out;
}

// Kısa açıklama (adı tek başına anlaşılmayan tipler)
const TYPE_DESC = { ilgisiz: 'anlam bütünlüğünü bozan cümle', paragraf: 'parça + soru', 'yakin-anlam': 'cümlenin en yakın anlamlısı' };

// Tip satırları: sınavdaki soru sayısı + ilerleme. YDS'ye özgü tip (yakın anlam) işaretli.
export async function typeRows(keys) {
  const b = await bank();
  const seen = new Set(store.all('grammarLog').map(l => l.q));
  const w = await week();
  const thisWeek = new Set(w.drills || []);
  const weak = new Set((await seedUser()).weakDrills || []);
  return h('ul.list.type-list', keys.map(k => {
    const items = b[k] || [];
    const done = items.filter(i => seen.has(i.key)).length;
    const pct = items.length ? Math.round(done / items.length * 100) : 0;
    const yds = YDS_ONLY.includes(k);
    return h('li' + (items.length ? '' : '.dim') + (yds ? '.yds-only' : ''), { 'data-type': k }, h('a', { href: items.length ? '#/alistirma/' + k : null },
      h('b', TYPES[k] || k), yds ? h('span.chip.small', 'YDS ek · YÖKDİL\'de yok') : null, thisWeek.has(k) ? h('span.chip.ok.small', 'bu hafta') : null, weak.has(k) && done > 0 && !yds ? h('span.chip.bad.small', 'zayıf') : null,
      TYPE_DESC[k] ? h('span.small.type-desc', TYPE_DESC[k]) : null,
      h('span.small.muted', `${typeLabel(k) ? typeLabel(k) + ' · ' : ''}${items.length} soru${done ? ` · ${done} çözüldü` : ''}`),
      h('span.prog', h('i', { style: `width:${pct}%` }))));
  }));
}

export default async function render(root, [type]) {
  if (!type) { location.replace('#/gramer'); return; } // eski "Alıştırma" menüsü → bölüm sekmeleri
  const b = await bank();
  const seen = new Set(store.all('grammarLog').map(l => l.q));
  return session(root, type, b[type] || [], seen);
}

async function session(root, type, items, seen) {
  let pick;
  if (type === 'paragraf') {
    // Bir parça: henüz çözülmemiş ilk parça
    const groups = {};
    for (const i of items) (groups[i.key.split('#')[0]] ||= []).push(i);
    const gs = Object.values(groups);
    pick = gs.find(g => g.some(i => !seen.has(i.key))) || gs[0] || [];
  } else {
    const fresh = items.filter(i => !seen.has(i.key)), old = items.filter(i => seen.has(i.key));
    // Çok maddeli setleri (cloze) bölmeden sırayla al
    const ordered = type === 'bosluk' ? [...shuffle(fresh), ...shuffle(old)] : [...fresh, ...old];
    pick = ordered.slice(0, type === 'bosluk' ? 8 : 6);
    if (type !== 'bosluk' && pick.length) {
      const last = pick.at(-1).key.split('#')[0];
      pick.push(...ordered.slice(pick.length).filter(i => i.key.split('#')[0] === last));
    }
  }
  const el = h('div');
  const sec = SECTIONS[sectionOfType(type)] || SECTIONS.kg;
  root.append(h('a.btn.small.sec-back', { href: sec.href }, '‹ ' + sec.label), h('h2', TYPES[type] || type), el);
  if (!pick.length) { el.append(emptyData()); return; }
  const sid = 'alistirma:' + type;
  // Aynı tipten çıkmış soru serpiştir (paket varsa; okuma parçası bölünmez)
  // + 1 kaynak sorusu (Remzi Hoca vb.): ayrıca açmana gerek kalmasın
  const xs = type === 'paragraf' || inProgress(sid) ? [] : [...await pickX([type], type === 'bosluk' ? 2 : 1), ...await pickX([type], 1, { src: 'kaynak' })].map(p => p.make());
  const qitems = sprinkle(pick.map(i => i.make()), xs);
  const sp = await speedOpt();
  const go = () => runQuiz(el, qitems, {
    speed: sp, extra: lessonLink, sid, name: TYPES[type] || type, source: 'Sorular', coach: true, tag: qTag,
    onAnswer: (it, ok, k, m) => answer(it.key, ok, it.info, m),
    onEnd: (_, box) => box.querySelector('.endnext')?.before(h('a.btn.wide', { href: '#/alistirma/' + type, onclick: () => setTimeout(() => dispatchEvent(new HashChangeEvent('hashchange'))) }, 'Aynı tipten devam'))
  });
  if (inProgress(sid)) go(); else warmGate(el, qitems.map(it => keyOf(it.info)), go);
}
