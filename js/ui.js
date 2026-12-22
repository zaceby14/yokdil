// Ortak ekran parçaları (v78): her ekranda TEK büyük düğme + kısa satır listesi; gerisi katlanır.
import { h } from './util.js';
const ARROW = '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const txt = (t, s) => h('span.m-txt', h('b', t), s ? h('span.m-sub', s) : null);

// Ekranın ana işi
export const goBtn = (href, title, sub = '', cls = '') => h('a.gobtn' + cls, { href }, h('span.m-txt', h('b', title), sub ? h('span.m-sub', sub) : null), h('span.go-i', { 'aria-hidden': 'true', html: ARROW }));
// Satır listesi kutusu
export const menu = (...rows) => h('div.menu', rows.flat(Infinity).filter(Boolean));
export const row = (href, t, s = '', { ic = '', cls = '' } = {}) => h('a.mrow' + cls, { href }, ic ? h('span.m-ic', { 'aria-hidden': 'true' }, ic) : null, txt(t, s));
export const fold = (t, s, kids, { ic = '', cls = '', open = false } = {}) => h('details.mfold' + cls, { open: open ? true : null },
  h('summary.mrow', ic ? h('span.m-ic', { 'aria-hidden': 'true' }, ic) : null, txt(t, s)), h('div.mfold-b', kids));
