// Bugün: geri sayım, hafta/faz, görevler, yoğun gün, seri
import * as store from '../store.js';
import { h, dayKey, fmtDate, diffDays, addDays, topicName, typeName } from '../util.js';
import { isStudied } from '../vocab.js';
import { week, daysToExam, dayRec, tick, updateDay, streakInfo, weekdayHint, finalMode, newLimit, activeDay } from '../plan.js';
import { dueCount, dueInfo, stats as cardStats } from '../srs.js';
import { openSessions } from '../quiz.js';
import { tourCards } from '../memory.js';
import { todayTasks, mockHref, mockNote } from '../tasks.js';
import { KISA } from '../kisa.js';
import { aids } from '../data.js';
import { applyState, examDayFor, ruleTasks, lastFullMock, HALF_MIN } from '../strategy.js';
import { getPack } from '../pack.js';
import { startFocus, running, lens } from '../focus.js';
import { getToken } from '../sync.js';
import { priorities } from '../priority.js';
import { estimate } from '../estimate.js';
import { freeBtn } from './freeprac.js';
import { normKey } from '../warm.js';
import { SECTIONS, sectionOfType } from '../sections.js';
import { menu, row, fold } from '../ui.js';

const rr0busy = () => !!dayRec().busy;

// Bugünkü kazanım özeti: sadece gerçekten yapılanlar (sıfırlar gizli), moral için görünür kalsın
export function dayParts(r, today = dayKey()) {
  const dersN = store.all('progress').filter(p => p.id?.startsWith('ders:') && p.read && p.at && dayKey(new Date(p.at)) === today).length;
  const parts = [];
  if (dersN) parts.push(`${dersN} ders`);
  if (r.newDone) parts.push(`${r.newDone} yeni kelime`);
  if (r.reviews) parts.push(`${r.reviews} kart tekrar`);
  if (r.answered) parts.push(`${r.correct || 0}/${r.answered} soru`);
  if (r.wrote) parts.push(`${r.wrOk || 0}/${r.wrote} yazma`);
  if (r.readSec) parts.push(`${Math.round(r.readSec / 60)} dk okuma`);
  if (r.focusMin) parts.push(`${r.focusMin} dk odak`);
  return parts;
}
function daySummary(r, today) {
  const parts = dayParts(r, today);
  return parts.length ? h('p.small.muted.daysum', 'Bugün: ' + parts.join(' · ')) : null;
}
// Son 7 günde çalışılan gün sayısı (seri bir gün atlayınca sıfırlanır; bu sayı moral bozmaz)
const wk7 = () => { const mk = new Set(store.all('mocks').map(m => m.date)); let n = 0; for (let j = 0; j < 7; j++) { const k = addDays(dayKey(), -j); if (activeDay(store.get('days', k), mk) || mk.has(k)) n++; } return n; };

// Hedefe uzaklık (yalnız tam deneme): "Son tam deneme 56 · hedef 70 · fark 12 soru"
export function goalGap(score, goal) { const d = Math.max(0, goal - score); return { score, goal, q: Math.ceil(d / 1.25 - 1e-9) }; }
function goalLine() {
  const m = lastFullMock(store.all('mocks'));
  const goal = +store.settings().targetScore || 70;
  const est = estimate(store.all('grammarLog'), store.all('mocks'));
  if (est.enough && dayRec().est !== est.mid) updateDay({ est: est.mid, estLo: est.lo, estHi: est.hi }); // gidiş grafiği için günlük kayıt
  if (!m || m.date < addDays(dayKey(), -28)) return est.enough
    ? h('a.goalline.small.est-line', { href: '#/eksikler' }, 'Tahmini puan ', h('b', `≈ ${est.lo}–${est.hi}`), ` · hedef ${goal}`, h('span.muted', ' · son cevaplarından'))
    : h('a.goalline.small.est-line', { href: '#/eksikler' }, `Tahmini puan: ${est.secsOk < 3 ? 'en az 3 soru tipinden 5\'er soru çözünce' : 'biraz daha soru çözünce'} görünür · hedef ${goal}`);
  const sc = m.score ?? +(Object.values(m.sections || {}).reduce((s, x) => s + (+x?.d || 0), 0) * 1.25).toFixed(2);
  const g = goalGap(sc, +store.settings().targetScore || 70);
  return h('a.goalline.small', { href: '#/eksikler' }, `Son tam deneme ${Math.round(g.score)} · hedef ${g.goal} · `, h('b', g.q ? `fark ${g.q} soru` : 'hedefte'));
}

// Başla kartı: sıradaki görev + günün ilerleme halkası (yapılan / toplam)
const RING_R = 21, RING_C = 2 * Math.PI * RING_R;
function startCard(mainT) {
  const f = mainT.find(t => !t.done);
  if (!f) return null;
  const n = mainT.length, d = mainT.filter(t => t.done).length;
  const ring = h('span.start-ring', { 'aria-label': `${d}/${n} görev bitti`, role: 'img',
    html: `<svg viewBox="0 0 50 50" aria-hidden="true"><circle class="rt" cx="25" cy="25" r="${RING_R}"/><circle class="rv" cx="25" cy="25" r="${RING_R}" style="--c:${RING_C.toFixed(1)};--o:${(RING_C * (1 - d / n)).toFixed(1)}"/></svg>` },
    h('span.start-n', `${d}/${n}`));
  return h('ul.tasks.start-list', h('li', { 'data-task': f.key }, h('a.task.btn.primary.wide.big-btn.start-btn', { href: f.go }, ring,
    h('span.start-txt', h('b', 'Başla: ' + f.label), h('span.start-sub', [f.sub, f.min ? `~${f.min} dk` : ''].filter(Boolean).join(' · ')), f.note ? h('span.start-sub.task-note', f.note) : null),
    h('span.start-go', { 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>' }))));
}

export default async function render(root) {
  const today = dayKey();
  const w = await week();
  const left = await daysToExam();
  const A = await aids().catch(() => null);
  const draw = async () => {
    const fin = await finalMode();
    if (fin.on && !dayRec().final) updateDay({ final: true });
    const r = dayRec();
    const due = dueCount();
    if (!due && !r.tasks?.kart && store.all('cards').some(isStudied)) tick('kart');
    const tasks = await todayTasks();
    const rr = dayRec();
    const T = Object.fromEntries(tasks.map(t => [t.key, t]));
    const mainT = tasks.filter(t => !t.optional), optT = tasks.filter(t => t.optional);
    // İlk iş büyük düğmede; liste onu tekrar etmez
    const firstT = mainT.find(t => !t.done), restT = mainT.filter(t => t !== firstT);
    const restMin = restT.filter(t => !t.done).reduce((a, t) => a + (t.min || 0), 0);
    const st = streakInfo();
    // Yarım kalan deneme (çıkmış)
    const exOpen = store.all('progress').filter(p => p.id?.startsWith('exam:') && p.startedAt && !p.done && (p.kisa || Object.keys(p.answers || {}).length)).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 1);
    const pack = exOpen.length ? await getPack().catch(() => null) : null;
    const apply = w.prog.apply || [];
    const ap = applyState(apply, w.prog.lateApply, today);
    const apText = !ap ? '' : ap.kind === 'soon' ? `Başvuruya ${ap.days} gün: ${fmtDate(apply[0])}–${fmtDate(apply[1])}`
      : ap.kind === 'open' ? `Başvuru açık · ${ap.days ? 'son ' + ap.days + ' gün' : 'BUGÜN son gün'} (${fmtDate(apply[1])})`
      : `Geç başvuru · ${ap.days ? ap.days + ' gün kaldı' : 'BUGÜN son gün'} (${fmtDate(w.prog.lateApply)})`;
    // Son 14 gün: sınav günü listesinden bugüne uyan maddeler
    const edGroups = fin.on ? examDayFor(A?.examDay, left) : [];
    const edDone = store.get('progress', 'examday')?.done || {};
    // Aynı kişisel kuraldan 2+ yanlış → kural kartı görevi
    const acks = Object.fromEntries(store.all('progress').filter(p => p.id?.startsWith('kural:')).map(p => [p.id.slice(6), p.ackAt || 0]));
    // Tek öncelik kaynağı (Eksikler'deki "1 şey" ile aynı)
    const p1 = rr0busy() ? null : priorities({ logs: store.all('grammarLog'), mistakes: store.all('mistakes') })[0];
    const rTasks = p1 ? [{ topic: normKey(p1.k), value: p1.value, n: p1.n }] : [];
    const nlNow = fin.on ? await newLimit() : 0;
    // Faz geçişi: yeni fazın ilk 3 günü kısa bildirim
    const prevW = (w.prog.weeks || []).find(x => x.n === w.n - 1);
    const phaseNew = !w.beforeStart && prevW && prevW.phase !== w.phase && diffDays(addDays(w.prog.start, (w.n - 1) * 7), today) < 3;
    const tour = rr.busy ? 0 : tourCards().length;
    // Günün soruları görevi bittiyse onun yarım-oturumunu "Devam" olarak gösterme
    const open = openSessions().filter(o => !(o.id === 'gunluk:' + today && rr.tasks?.gramer)).slice(0, 2);
    const { work, brk } = lens();
    // ▶ odak: yalnız Ayarlar → "Görevle birlikte odak sayacı" açıksa (varsayılan kapalı); yoksa sade ›
    const focusBtn = k => store.settings().focusOnTask !== true ? h('a.chev.task-go', { href: T[k]?.go || '#/bugun', 'aria-label': 'göreve git' }, '›') : h('button.btn.play', { 'aria-label': 'odakla başla', title: `${work} dk odak`, onclick: () => { startFocus(k, T[k]?.label || ''); location.hash = T[k]?.go || '#/bugun'; draw(); } }, '▶');
    const taskLi = t => {
      const k = t.key, done = t.done;
      return h('li' + (done ? '.done' : ''), { 'data-task': k },
        h('button.check', { 'aria-label': 'tamamlandı', onclick: () => { tick(k, !done); draw(); } }, done ? '✓' : ''),
        h('a.task', { href: t.go }, h('b', t.label), h('span.small.muted', t.sub), t.note ? h('span.small.task-note', t.note) : null),
        t.min ? h('span.small.muted.tmin', '~' + t.min + ' dk') : null, done ? h('span.chev', '›') : focusBtn(k));
    };
    const moreOpen = !!root.querySelector('.today-more')?.open;
    root.innerHTML = '';
    root.append(
      h('div.hero.today-head.stat3',
        h('div', h('b.big', left > 0 ? left : 0), h('span', 'gün kaldı')),
        h('div.streak', h('b', wk7() + '/7'), h('span', 'gün çalıştın')),
        h('a.known-count', { href: '#/kartlar' }, h('b', cardStats().knowTotal || 0), h('span', 'net kelime'))),
      !getToken() ? h('a.banner', { href: '#/ayarlar' }, 'Çıkmış sorular + senkron için GitHub anahtarını gir → Ayarlar') : null,
      phaseNew ? h('div.banner.phase', `Yeni faz: ${w.phase} · günde ${w.newWords ?? '-'} yeni kelime`) : null,
      ap ? h('a.banner.apply.' + ap.kind, { href: 'https://ais.osym.gov.tr', target: '_blank', rel: 'noopener' }, h('b', apText), h('span.small', ' · ÖSYM AİS ↗')) : null,
      fin.on ? h('div.banner.final', h('b', left === 0 ? 'Bugün sınav.' : `Son ${left} gün.`), ` Tekrar + deneme + hata tekrarı. Yeni kelime: ${nlNow ? 'en fazla ' + nlNow : 'yok'}.`) : null,
      ...edGroups.map(g => {
        const gi = (A.examDay || []).filter(x => x?.items?.length).indexOf(g);
        return h('section.card.examday-band', h('div.row.between', h('b', g.when || 'Sınav günü'), h('a.small', { href: '#/dersler/arac/gun' }, 'Tüm liste ›')),
          h('ul.checklist.compact', g.items.slice(0, 5).map((x, ii) => {
            const k = gi + ':' + ii, on = !!edDone[k], txt = typeof x === 'string' ? x : x?.text || x?.label || '';
            return h('li' + (on ? '.done' : ''), h('button.check', { type: 'button', role: 'checkbox', 'aria-checked': String(on), 'aria-label': txt,
              onclick: () => { store.patch('progress', 'examday', { done: { ...edDone, [k]: !on } }); draw(); } }, on ? '✓' : ''), h('span.grow', txt));
          })));
      }),
      ...(w.prog.notes || []).filter(n => n.date === today).map(n => h('div.banner', `${fmtDate(n.date)}: ${n.text}`)),
      weekdayHint() ? h('div.note', w.weekend || weekdayHint()) : null,
      ...exOpen.map(p => {
        const n = Object.keys(p.answers || {}).length;
        if (p.kisa) return h('a.banner.resume.exam-resume.kisa-resume', { href: '#/deneme/sinav/' + encodeURIComponent(p.examId) },
          `Yarım kaldı: Kısa deneme · ${KISA[p.kisa]?.label || ''} (${KISA[p.kisa]?.n || '?'} soru) · ${n} cevap → Devam`);
        const e = pack?.exams?.find(x => x.id === p.examId);
        return h('a.banner.resume.exam-resume', { href: '#/cikmis/sinav/' + encodeURIComponent(p.examId) + (p.half ? '/yarim' : '') }, `Yarım kaldı: ${e?.title || p.examId}${p.half ? ' (ilk 40)' : ''} · ${n} cevap → Devam`);
      }),
      ...open.map(o => h('a.banner.resume', { href: o.route }, `Yarım kaldı: ${o.name || 'Oturum'} · ${Math.min((o.i || 0) + 1, o.total || 1)}/${o.total || '?'} → Devam`)),
      startCard(mainT),
      restT.length ? h('div.today-bar', h('h3', firstT ? 'Sonra' : 'Bugün', restMin ? h('span.small.muted', ` · ${restT.filter(t => !t.done).length} iş, ${restMin} dk`) : null)) : null,
      rr.busy ? h('p.small.muted', 'Kart tekrarı + 3 soru. Seri bozulmaz.') : null,
      !rr.busy && dueInfo().comeback && !tasks.some(t => t.key === 'deneme' || t.key === 'kisa') ? h('div.banner.comeback', h('b', 'Hoş geldin!'), ` Birikmiş tekrarları günlere böldüm. Bugün yalnız kart + günün soruları yeter (~15 dk).`) : null,
      optT.length && tasks.some(t => t.key === 'deneme' || t.key === 'kisa') ? h('p.small.muted.mockday-note', 'Deneme günü: kart tekrarı + deneme yeter.') : null,
      restT.length ? h('ul.tasks', restT.map(taskLi)) : null,
      mainT.length && mainT.every(t => t.done) && !rr.busy ? h('div.card.done-day', h('b', 'Bugün bitti ✓'), h('p.small', 'Yatmadan 1 dk: bugünkü yeni kelimelere bir göz at, sonra telefonu bırak. Uyku tekrar yapar.'), freeBtn()) : null,
      daySummary(rr, today),
      menu(
        rTasks.map(t => row('#/gramer/pratik/' + encodeURIComponent(t.topic) + '/kural', 'Günün konusu: ' + topicName(t.topic), `son ${t.n} cevapta %${Math.round(t.value * 100)} · ders + 5 soru`, { cls: '.rule-tasks' })),
        fold('Ek çalış ve diğerleri', 'görevi etkilemez', [
          h('a.card.link.ek-link', { href: '#/ek' }, h('b', 'Ek çalış ›'), h('span.small.muted', ' kart, kelime, soru, okuma')),
          optT.length ? h('div.optional-tasks', h('p.small.muted', 'İsteğe bağlı görevler'), h('ul.tasks.extra', optT.map(taskLi))) : null,
          h('button.card.link.busy-btn' + (rr.busy ? '.on' : ''), { 'aria-pressed': String(!!rr.busy), onclick: () => { updateDay({ busy: !rr.busy }); draw(); } },
            h('b', rr.busy ? 'Yoğun gün: açık' : 'Yoğun gün'), h('span.small.muted', rr.busy ? ' kapatmak için dokun' : ' iş azalır: kart + 3 soru')),
          firstT ? h('button.card.link.first-done', { onclick: () => { tick(firstT.key, true); draw(); } }, h('b', 'Sıradaki işi bitti say'), h('span.small.muted', ' ' + firstT.label)) : null,
          tour ? h('ul.tasks.extra', h('li' + (rr.tasks?.hafiza ? '.done' : ''),
            h('button.check', { 'aria-label': 'tamamlandı', onclick: () => { tick('hafiza', !rr.tasks?.hafiza); draw(); } }, rr.tasks?.hafiza ? '✓' : ''),
            h('a.task', { href: '#/kartlar/hafiza' }, h('b', 'Hafıza turu'), h('span.small.muted', `${tour} kelime · seçmeli`)),
            h('span.small.muted', '3–5 dk'), h('span.chev', '›'))) : null,
          running() ? null : h('button.card.link.focus-start', { onclick: () => { startFocus('', 'Serbest'); draw(); } },
            h('b', `Odak oturumu · ${work} dk`), h('span.small.muted', ` çalış, ${brk} dk ayağa kalk`)),
          !rr.busy && !fin.on ? h('a.card.link', { href: '#/kartlar/tara' }, h('b', 'Kelime tara'), h('span.small.muted', ' bildiğin kelimeleri hızla ele (50\'şer)')) : null,
          fin.on && !rr.busy ? h('a.card.link', { href: '#/okuma' }, h('b', 'Okuma'), h('span.small.muted', ' isteğe bağlı · bir parça')) : null,
          left <= 21 && left > 1 && !rr.busy ? h('div.card.rehearse', h('b', 'Bölüm provası'), h('span.small.muted', ' sınav süresiyle tek bölüm'),
            h('div.row', h('a.btn.small', { href: '#/deneme/yeni/okuma' }, 'Okuma: 5 parça · 60 dk'), h('a.btn.small', { href: '#/deneme/yeni/ceviri' }, 'Çeviri: 12 soru · 15 dk'))) : null,
          w.phase !== 'Temel' && !rr.busy ? h('a.card.link.week-types', { href: (SECTIONS[sectionOfType((w.drills || [])[0])] || SECTIONS.kg).href }, h('b', 'Bu haftanın soru tipleri'), h('span.small.muted', ' ' + ((w.drills || []).map(typeName).join(' · ') || 'karışık'))) : null,
          w.mock && !T.deneme ? h('a.card.link.mock-plan', { href: mockHref(w.mock) },
            h('b', w.mock.kind === 'tam' ? 'Bu hafta tam deneme (180 dk)' : `Bu hafta yarım deneme (${w.mock.n || 40} soru · ${HALF_MIN} dk)`),
            h('span.small.muted', ' ' + [w.mock.day, w.mock.title].filter(Boolean).join(' · ')), mockNote(w.mock) ? h('div.small.task-note', mockNote(w.mock)) : null) : null,
          w.kisa && KISA[w.kisa.size] && !T.kisa ? h('a.card.link.kisa-plan', { href: '#/deneme' },
            h('b', w.kisa.title || `Bu hafta kısa deneme (${KISA[w.kisa.size].n} soru · ${KISA[w.kisa.size].min} dk)`), h('span.small.muted', ' ' + (w.kisa.day || 'Paz') + ' · çıkmış değil, benzer sorular')) : null,
          h('a.card.link', { href: '#/eksikler' }, h('b', 'Eksiklerim'), h('span.small.muted', ' nerede zorlanıyorsun, ne yapmalısın')),
          goalLine(),
          h('p.small.muted', `Hafta ${w.n}/${(w.prog.weeks || []).length || w.n} · ${w.phase}${w.goal ? ' · ' + w.goal : ''} · seri ${st.n}${st.jokerNow ? ' · joker kullanıldı (dün)' : ''}`),
          h('p.small.muted', w.beforeStart ? `Başlangıç: ${fmtDate(w.prog.start)}` : `Sınav: ${fmtDate(w.prog.exam)} · Puan ≈ doğru × 1,25`)
        ], { cls: '.today-more', open: moreOpen }))
    );
  };
  await draw();
}
