// Sorular ana ekranı: günün soruları + 5 bölüm + zayıf konular; konu listesi katlı
import * as store from '../store.js';
import { h, topicName, typeName } from '../util.js';
import { grammar } from '../data.js';
import { dayRec, weakTopics } from '../plan.js';
import { mistakeToday } from '../mistakes.js';
import { priorities } from '../priority.js';
import { normKey } from '../warm.js';
import { goBtn, menu, row, fold } from '../ui.js';
import { topicRows, topicStats } from './grammar.js';
import { emptyData } from './hub.js';

export default async function render(root) {
  const qs = await grammar();
  const r = dayRec(), done = !!r.tasks?.gramer, n = r.busy ? 3 : store.settings().grammarCount || 9;
  const hs = mistakeToday();
  const { acc, cnt } = topicStats(qs);
  const pri = priorities({ logs: store.all('grammarLog'), mistakes: store.all('mistakes') }).slice(0, 3);
  root.append(
    qs.length ? null : emptyData(),
    done && hs.total && hs.done < hs.total
      ? goBtn('#/gramer/hata', 'Hata tekrarı', `bugün ${hs.done}/${hs.total}`, '.hata-btn')
      : goBtn('#/gramer/gunluk', done ? 'Günün soruları ✓' : 'Günün soruları', done ? 'bitti · yeniden çöz' : `${n} soru · 3 bölümden`, '.daily-btn'),
    !done && hs.total ? menu(row('#/gramer/hata', 'Hata tekrarı', `bugün ${hs.done}/${hs.total}`, { cls: '.hata-btn' })) : null,
    h('h3', 'Bölüm seç'),
    h('nav.sec-menu', { 'aria-label': 'Bölümler' }, menu(
      row('#/gramer', 'Kelime ve gramer', 'boşluk, cloze', { ic: '1' }),
      row('#/cumle', 'Cümle', 'tamamlama, çeviri', { ic: '2' }),
      row('#/paragraf', 'Paragraf', 'okuma sorusu, ilgisiz cümle', { ic: '3' }),
      row('#/cikmis', 'Çıkmış sorular', 'gerçek sınavlar', { ic: '4' }),
      row('#/deneme', 'Kısa deneme', '22 ya da 40 soru', { ic: '5' }))),
    menu(
      pri.length ? fold('En zayıf ' + pri.length + ' konum', pri.map(p => topicName(p.k)).join(' · '),
        menu(pri.map(p => row('#/gramer/pratik/' + encodeURIComponent(normKey(p.k)) + '/kural', topicName(p.k) || typeName(p.k), `${p.value != null ? '%' + Math.round(p.value * 100) + ' doğru · ' : ''}ders + 5 soru`))), { cls: '.weak3' }) : null,
      fold('Tüm konular', `${Object.keys(cnt).length} konu`, topicRows(Object.keys(cnt), { cnt, acc, weak: await weakTopics() }), { cls: '.all-topics' }),
      row('#/ek', 'Ek çalış', 'görevi etkilemez', { cls: '.ek-btn' }))
  );
}
