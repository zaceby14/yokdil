// "Sorular" sekmesinin alt sekmeleri (Dersler artık ana menüde)
import { h } from '../util.js';
import { lessonFor } from '../qbank.js';
import { openLesson } from '../side.js';
import * as store from '../store.js';
import { dayRec } from '../plan.js';

// Sınav bölümlerine göre: Kelime & Gramer · Cümle · Paragraf · Çıkmış · Deneme
export const SORU_TABS = [['gramer', 'Kelime & Gramer'], ['cumle', 'Cümle'], ['paragraf', 'Paragraf'], ['cikmis', 'Çıkmış'], ['deneme', 'Deneme']];
export function soruTabs(active) {
  return h('div.seg.soru-tabs', SORU_TABS.map(([k, l]) =>
    h('a' + (active === k ? '.active' : ''), { href: '#/' + k, 'data-tab': k }, l)));
}

// Bölüm ekranlarının üstü: günün soruları (görev) + Ek çalış
export function soruTop() {
  const r = dayRec(), n = r.busy ? 3 : store.settings().grammarCount || 9;
  return h('div.row2.soru-top',
    h('a.btn.primary.wide.daily-btn', { href: '#/gramer/gunluk' }, h('span', h('b', r.tasks?.gramer ? 'Günün soruları ✓' : 'Günün soruları'), h('br'), h('span.small', r.tasks?.gramer ? 'yeniden çöz' : `${n} soru · 3 bölümden`))),
    ekBtn());
}
export const ekBtn = (small = false) => small ? h('a.btn.small.ek-btn.ek-small', { href: '#/ek' }, 'Ek çalış ›')
  : h('a.btn.wide.ek-btn', { href: '#/ek' }, h('span', h('b', 'Ek çalış'), h('br'), h('span.small.muted', 'görevi etkilemez')));

// Yanlış cevapta ilgili ders: sayfadan ayrılmadan panelde açılır
export async function lessonLink(it, ok) {
  if (ok) return null;
  const l = await lessonFor(it.info?.topic);
  return l ? h('button.btn.small.lesson-link', { style: 'margin-top:8px', onclick: () => openLesson(l.id) }, 'Konuyu aç: ' + l.title) : null;
}

// Boş veri uyarısı
export const emptyData = (what = 'Sorular') => h('div.card.empty',
  h('p', `${what} yüklenemedi. İnternete bağlanıp yenile.`),
  h('button.btn.primary', { onclick: () => location.reload() }, 'Yenile'));
