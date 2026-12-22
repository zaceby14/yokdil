// Gramer dersleri: liste (bu haftanın konusu üstte, okundu işareti) + ders sayfası + mini test
import * as store from '../store.js';
import { lessons, aids } from '../data.js';
import { h, topicName } from '../util.js';
import { md } from '../md.js';
import { week } from '../plan.js';
import { answer } from '../mistakes.js';
import { runQuiz } from '../quiz.js';
import { lItem, lessonTopic } from '../qbank.js';
import { emptyData } from './hub.js';
import { lessonBlocks, openLesson } from '../side.js';
import { setCtx } from '../ctx.js';
import { pickX } from './grammar.js';
import { inProgress } from './warmup.js';
import { toolsList, toolView } from './aids.js';
import { goBtn, menu, row, fold } from '../ui.js';
import { LESSON_GROUPS, lessonGroup } from '../strategy.js';

export default async function render(root, [id, a1, a2]) {
  if (id === 'arac') return toolView(root, a1, a2);
  if (id === 'defter') return defterRehberi(root);
  const ls = (await lessons()).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  if (id) {
    const l = ls.find(x => x.id === id);
    if (l) return lesson(root, l, ls);
  }
  const w = await week();
  const cur = new Set(w.grammar || []), curL = new Set(w.lessons || []);
  const isCur = l => cur.has(lessonTopic(l)) || curL.has(l.id);
  const item = l => {
    const read = store.get('progress', 'ders:' + l.id)?.read;
    return h('li' + (read ? '.done' : ''), { 'data-q': norm([l.title, l.summary, l.formula, topicName(lessonTopic(l))].join(' ')) }, h('a', { href: '#/dersler/' + encodeURIComponent(l.id) },
      h('b', (read ? '✓ ' : '') + l.title), h('span.small.muted', l.minutes ? l.minutes + ' dk' : '')));
  };
  // Gruplar: Bu hafta (açık) · Bağlaçlar · Edatlar · Zaman · Cümle yapıları · Kelime · Soru tipi taktikleri · Strateji (katlanır)
  const groups = [['hafta', 'Bu hafta', ls.filter(isCur)], ...LESSON_GROUPS.map(([k, t]) => [k, t, ls.filter(l => lessonGroup(l) === k)])].filter(g => g[2].length);
  const readN = list => list.filter(l => store.get('progress', 'ders:' + l.id)?.read).length;
  const wrap = h('div.lgroups.menu', groups.map(([k, t, list], i) => { const f = fold(t, `${readN(list)}/${list.length} okundu`, h('ul.list', list.map(item)), { cls: '.lgroup', open: k === 'hafta' }); f.dataset.g = k; return f; }));
  const next = nextLesson(ls, isCur);
  const none = h('p.muted.hidden', 'Eşleşen ders yok.');
  const search = h('input.lsearch', { type: 'search', placeholder: 'Derslerde ara (ör. despite, which)', 'aria-label': 'Derslerde ara', autocomplete: 'off',
    oninput: () => {
      const q = norm(search.value.trim());
      let any = false;
      wrap.querySelectorAll('details.lgroup').forEach((d, i) => {
        let n = 0;
        d.querySelectorAll('li').forEach(li => { const ok = !q || li.dataset.q.includes(q); li.classList.toggle('hidden', !ok); if (ok) n++; });
        // Arama sırasında "Bu hafta" kopyaları gizlenir, eşleşen gruplar açılır
        d.classList.toggle('hidden', !n || (!!q && d.dataset.g === 'hafta'));
        d.open = q ? n > 0 : d.dataset.g === 'hafta';
        if (n && !(q && d.dataset.g === 'hafta')) any = true;
      });
      none.classList.toggle('hidden', any);
    } });
  const tools = await toolsList();
  root.append(
    next ? goBtn('#/dersler/' + encodeURIComponent(next.id), next.title, `sıradaki ders${next.minutes ? ' · ' + next.minutes + ' dk' : ''}`, '.next-lesson') : null,
    ls.length ? h('p.small.muted.screen-why', `${ls.length} dersin ${readN(ls)} tanesini okudun.`) : null,
    ls.length ? [ls.length > 8 ? search : null, wrap, none] : emptyData('Dersler'),
    menu(
      tools.length ? fold('Araçlar', 'süre planı, zaman tablosu, kopya kağıtları…', menu(tools.map(([k, l]) => row('#/dersler/arac/' + k, l, '', { cls: '.tool' }))), { cls: '.tools' }) : null,
      row('#/dersler/defter', 'Defter rehberi', 'kağıt defter nasıl tutulur', { cls: '.defter-link' })));
}

// Sıradaki ders: bu haftanın okunmamışı, yoksa sıradaki okunmamış
export const weekFilter = w => { const g = new Set(w.grammar || []), l = new Set(w.lessons || []); return x => g.has(lessonTopic(x)) || l.has(x.id); };
export function nextLesson(ls, isCur, after) {
  const un = l => !store.get('progress', 'ders:' + l.id)?.read && l.id !== after?.id;
  return (isCur && ls.find(l => isCur(l) && un(l))) || ls.find(l => un(l) && (!after || (l.order || 0) > (after.order || 0))) || ls.find(un) || null;
}

// Kağıt defter rehberi: tek ekran, kısa ve uygulanabilir
function defterRehberi(root) {
  const steps = [
    ['1. Defteri konuya böl', 'Her konuya **bir bölüm** ayır: Zıtlık bağlaçları, Edat + eşdizim, Zaman uyumu… Dersteki "📓 Deftere başlık" tam bu başlıktır. Karışık not tutma; her kural kendi bölümüne.'],
    ['2. Her bölüme 2 satır', 'Bir **kural satırı** + **kendi cümlen** (işinden ya da tezinden). Örnek cümle hazır veriliyor ama kendininki daha iyi akılda kalır.'],
    ['3. Ayrı "Yazma defteri"', 'Defterin sonuna **ayrı bir bölüm** aç: unuttuğun kelimeler. Her kelimeye tek satır — **kelime + Türkçe + kendi cümlen**.'],
    ['4. Haftada bir göz at', 'Sadece başlıkları oku; hatırlamadığın bölümün dersini uygulamada tekrar aç. Yazma defterindeki kelimeleri "Yazarak hatırla" ile çalış.'],
  ];
  const pre = txt => { const p = h('pre'); p.textContent = txt; return p; };
  root.append(
    h('a.btn.small.sec-back', { href: '#/dersler' }, '‹ Dersler'),
    h('h2', '📓 Defter rehberi'),
    h('p.note', 'Not karışıksa işe yaramaz. Defteri konuya göre tut; her konu kendi bölümünde dursun.'),
    ...steps.map(([t, m]) => h('section.card.lesson', h('h3', t), h('div', { html: md(m) }))),
    h('section.card.lesson.defter-ornek', h('h3', 'Örnek sayfa düzeni'),
      pre('ZITLIK BAĞLAÇLARI\n- although + cümle · despite + isim\n- Although the line is old, it still runs fast.\n\n…\n\nYAZMA DEFTERİ (unuttuklarım)\n- mitigate — hafifletmek — Coating mitigates roll wear.\n- brittle — kırılgan — Cold steel is brittle.')),
    h('a.btn.wide', { href: '#/dersler' }, 'Derslere dön')
  );
}

const norm = s => String(s || '').toLocaleLowerCase('tr-TR');

function lesson(root, l, ls = []) {
  const read = () => store.patch('progress', 'ders:' + l.id, { read: true, at: Date.now() });
  const qbox = h('div');
  setCtx({ type: 'ders', key: 'ders:' + l.id, label: 'Ders · ' + l.title });
  const sid = 'ders:' + l.id;
  const startTest = async btn => {
    btn?.remove();
    // Sonda bu konudan 2 çıkmış soru (paket varsa): sınavda nasıl sorulduğunu gör
    const xs = inProgress(sid) ? [] : (await pickX([lessonTopic(l)], 2)).map(p => p.make());
    runQuiz(qbox, [...l.checks.map((_, i) => lItem(l, i)), ...xs], {
      sid, name: 'Ders testi · ' + l.title, source: 'Ders',
      onAnswer: (it, ok, k, m) => answer(it.key, ok, it.info, m),
      onEnd: () => read(), noNext: true
    });
  };
  // Adım adım: her ekranda tek bölüm. Yan bilgiler (ÖSYM'de nasıl çıkar, deftere, notun) son ekranda katlı
  const SIDE = /ÖSYM|Deftere|Senin notun/;
  const blocks = l.blocks || [];
  const main = blocks.filter(b => !SIDE.test(b.h || '')), side = blocks.filter(b => SIDE.test(b.h || ''));
  const nx = nextLesson(ls, null, l);
  // "Kısaca" tek başına ekran olmasın: sonraki bölümle birleşir (toplam çok uzunsa ayrı kalır)
  const words = b => (b.md || '').split(/\s+/).length;
  const groups = main.map(b => [b]);
  if (main.length > 1 && main[0].h === 'Kısaca' && words(main[0]) + words(main[1]) <= 160) groups.splice(0, 2, [main[0], main[1]]);
  const steps = [...groups, null]; // null = son ekran (test)
  const bar = h('i'), box = h('div.lstep'), act = h('div.actbar.lesson-bar');
  const prevB = h('button.linkbtn.lprev', { type: 'button', onclick: () => go(i - 1) }, '‹ Önceki');
  const skipB = h('button.linkbtn.lskip', { type: 'button', onclick: () => go(steps.length - 1) }, l.checks?.length ? 'Teste geç ›' : 'Sona geç ›');
  let i = 0;
  function go(k) {
    i = Math.max(0, Math.min(k, steps.length - 1));
    const b = steps[i], n = l.checks?.length || 0;
    bar.style.width = Math.round((i + 1) / steps.length * 100) + '%';
    prevB.classList.toggle('hidden', !i);
    skipB.classList.toggle('hidden', i >= steps.length - 2);
    box.innerHTML = ''; act.innerHTML = '';
    if (b) {
      box.append(...[i === 0 && l.formula ? h('div.formula', l.formula) : null, ...lessonBlocks({ blocks: b })].filter(Boolean));
      act.append(h('button.btn.primary.wide.lnext', { type: 'button', onclick: () => go(i + 1) }, i + 1 < groups.length ? 'Anladım' : n ? 'Anladım, sorulara geç' : 'Anladım'));
    } else {
      const test = h('div.lesson-test', h('h3', n ? `${n} soruyla dene` : 'Ders bitti'), n ? null : h('p', 'Okuduysan bitir.'), qbox);
      box.append(test, menu(side.map(x => fold(x.h.replace('📓 ', ''), '', h('div.lesson', { html: md(x.md) }), { cls: '.lesson-part' })),
        nx ? row('#/dersler/' + encodeURIComponent(nx.id), 'Sıradaki ders', nx.title, { cls: '.next-row' }) : null));
      const done = h('button.btn.wide.read-btn', { type: 'button', onclick: () => { read(); location.hash = '#/dersler'; } }, n ? 'Okudum, testi sonra çözerim' : 'Okudum');
      if (n) act.append(h('button.btn.primary.wide', { type: 'button', onclick: () => { act.remove(); startTest(); } }, 'Teste başla'));
      box.append(done);
    }
    window.scrollTo(0, 0);
  }
  root.append(h('div.lhead', h('div.lprog', { 'aria-hidden': 'true' }, bar), h('h2', l.title), h('div.lnav', prevB, skipB)), box, act);
  go(store.get('sessions', sid) ? steps.length - 1 : 0);
  if (store.get('sessions', sid)) { act.remove(); startTest(); }
}
