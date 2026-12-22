// "Sorular" sekmesinin alt sekmeleri (Dersler artık ana menüde)
import { h } from '../util.js';
import { lessonFor } from '../qbank.js';
import { openLesson } from '../side.js';

// Bölüm ekranlarında tek geri yolu (v78: sekme şeridi yerine)
export const soruTabs = () => h('a.btn.small.sec-back', { href: '#/sorular' }, '‹ Sorular');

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
