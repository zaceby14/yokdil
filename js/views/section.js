// Bölüm sekmeleri: Cümle (cümle tamamlama + çeviri) ve Paragraf (okuma + paragraf tamamlama + ilgisiz cümle)
import { h } from '../util.js';
import { grammar } from '../data.js';
import { weakTopics } from '../plan.js';
import { TYPE_FREQ } from '../examfreq.js';
import { SECTIONS, sectionOfTopic } from '../sections.js';
import { soruTabs, soruTop } from './hub.js';
import { typeRows } from './drills.js';
import { topicRows, topicStats } from './grammar.js';

const qCount = sec => SECTIONS[sec].types.reduce((a, t) => a + (TYPE_FREQ[t] || 0), 0);

export function sectionView(sec) {
  return async function render(root) {
    const S = SECTIONS[sec];
    const qs = await grammar();
    const { acc, cnt } = topicStats(qs);
    // Bu bölüme ait "konu" başlıkları (ör. cümle tamamlama kuralları)
    const topics = Object.keys(cnt).filter(t => sectionOfTopic(t) === sec);
    root.append(
      soruTabs(sec),
      h('h2', S.label),
      h('p.small.muted.screen-why', sec === 'cumle' ? `Cümle tamamlama ve çeviri: sınavda ${qCount(sec)} soru.` : `Okuma, paragraf tamamlama, ilgisiz cümle: sınavda ${qCount(sec)} soru.`),
      soruTop(),
      h('h3', 'Soru tipleri'),
      await typeRows(S.types),
      topics.length ? [h('h3', 'Konu'), topicRows(topics, { cnt, acc, weak: await weakTopics() })] : null,
      sec === 'paragraf' ? h('a.card.link.okuma-link', { href: '#/okuma' }, h('b', 'Okuma ekranı ›'), h('span.small.muted', ' uzun parça, bilinmeyen kelime, okuma hızı')) : null,
      (S.extra || []).length ? [h('h3.small.muted.yds-h', 'YDS ek'), await typeRows(S.extra)] : null
    );
  };
}
