// Çalış: kendin seçmek istersen 6 giriş
import * as store from '../store.js';
import { h } from '../util.js';
import { lessons } from '../data.js';
import { dueCount } from '../srs.js';
import { menu, row } from '../ui.js';
import { week } from '../plan.js';
import { nextLesson, weekFilter } from './lessons.js';

export default async function render(root) {
  const ls = (await lessons()).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  const n = nextLesson(ls, weekFilter(await week())), due = dueCount();
  const open = store.all('progress').some(p => p.id?.startsWith('exam:') && p.startedAt && !p.done && !p.kisa && Object.keys(p.answers || {}).length);
  root.append(h('nav.study', { 'aria-label': 'Çalış' }, menu(
    row('#/kartlar', 'Kelime', due ? `${due} kart tekrar bekliyor` : 'tekrar, yeni kelime, listem'),
    row('#/sorular', 'Soru', 'bölüme ya da konuya göre'),
    row('#/okuma', 'Okuma', 'kolay, orta, zor parçalar'),
    row('#/dersler', 'Ders', n ? 'sıradaki: ' + n.title : 'gramer ve soru taktikleri'),
    row('#/cikmis', 'Çıkmış sınavlar', open ? 'yarım kalan sınavın var' : 'YÖKDİL Fen ve YDS'),
    row('#/deneme', 'Kısa deneme', '22 ya da 40 soru'))));
}
