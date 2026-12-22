// Ek çalış: günlük planın verdiği her şey, görev dışında da (görevi işaretlemez, takvimi öne almaz)
import * as store from '../store.js';
import { h } from '../util.js';
import { finalMode } from '../plan.js';
import { mistakeToday } from '../mistakes.js';
import { freeReady, hhmm } from './freeprac.js';
import { extraWrongIds } from './grammar.js';
import { EK_NEW } from '../srs.js';

// Saf: satır listesi (durumdan) → [{k, b, sub, href|null}]
export function ekRows({ free = { ok: true }, final = false, wrongs = 0 } = {}) {
  return [
    { k: 'kart', b: 'Kart tekrarı', sub: free.ok ? 'karışık 10 soru · takvimi bozmaz' : free.at ? `${hhmm(free.at)}'de açılır` : 'pratik edilecek kart yok', href: free.ok ? '#/kartlar/serbest' : null },
    { k: 'yeni', b: `Yeni kelime · +${EK_NEW}`, sub: final ? 'son 14 gün: yeni kelime yok' : 'isteğe bağlı · günlük sayıdan ayrı · yarın tekrarı artar', href: final ? null : '#/kartlar/yeni/ek' },
    { k: 'karisik', b: 'Ek karışık set', sub: '3 bölümden karışık + 1 çıkmış', href: '#/gramer/ek' },
    { k: 'hata', b: 'Hata tekrarı', sub: wrongs ? `${wrongs} bekleyen yanlış · tekrar günü değişmez` : 'bekleyen başka yanlış yok', href: wrongs ? '#/gramer/yanlis/hepsi' : null },
    { k: 'kg', b: 'Kelime & Gramer', sub: 'boşluk, cloze, her konu', href: '#/gramer' },
    { k: 'cumle', b: 'Cümle', sub: 'cümle tamamlama, çeviri', href: '#/cumle' },
    { k: 'paragraf', b: 'Paragraf', sub: 'okuma soruları, paragraf tamamlama, ilgisiz cümle', href: '#/paragraf' },
    { k: 'okuma', b: 'Okuma', sub: 'başka bir parça', href: '#/okuma' },
    { k: 'kisa', b: 'Kısa deneme', sub: 'sınav gibi · 22 ya da 40 soru', href: '#/deneme' },
    { k: 'cikmis', b: 'Çıkmış sorular', sub: 'tam, yarım ya da tipe göre', href: '#/cikmis' }
  ];
}

const GROUPS = [['Kelime', ['kart', 'yeni']], ['Soru', ['karisik', 'hata', 'kg', 'cumle', 'paragraf']], ['Okuma ve deneme', ['okuma', 'kisa', 'cikmis']]];

export default async function render(root) {
  const fin = await finalMode();
  const rows = ekRows({ free: freeReady(), final: fin.on, wrongs: extraWrongIds(store.all('mistakes'), mistakeToday().ids).length });
  const by = Object.fromEntries(rows.map(r => [r.k, r]));
  const li = r => h('li' + (r.href ? '' : '.dim'), { 'data-ek': r.k },
    h(r.href ? 'a' : 'span.ek-off', r.href ? { href: r.href } : null, h('b', r.b), h('span.small.muted', r.sub)));
  root.append(
    h('a.btn.small.sec-back', { href: '#/bugun' }, '‹ Bugün'),
    h('h2', 'Ek çalış'),
    h('p.small.muted.screen-why', 'Görev dışı. Bugünkü görevleri ve tekrar günlerini bozmaz.'),
    GROUPS.map(([t, ks]) => [h('h3', t), h('ul.list.ek-list', ks.map(k => li(by[k])))])
  );
}
