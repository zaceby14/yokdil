// Günlük gramer seti planlama (saf fonksiyonlar: node ile test edilir)
import { LOW_TOPICS, TOPIC_W } from './util.js';

export const LEVEL_UP = 0.7, LEVEL_MIN_N = 3;

// Saf: konu bazında açık seviye. İlk görüşte 1; o seviyede doğruluk ≥ %70 (en az 3 soru) → bir üst seviye.
// logs: [{topic, level, correct, hint}] (ipucuyla doğru, seviye atlatmaz)
export function topicLevels(logs) {
  const acc = {};
  for (const l of logs) {
    if (!l.topic || !l.level) continue;
    const t = acc[l.topic] ||= {};
    const a = t[l.level] ||= [0, 0];
    a[1]++; if (l.correct && !l.hint) a[0]++;
  }
  const out = {};
  for (const [t, by] of Object.entries(acc)) {
    let lv = 1;
    while (lv < 3) { const a = by[lv]; if (a && a[1] >= LEVEL_MIN_N && a[0] / a[1] >= LEVEL_UP) lv++; else break; }
    out[t] = lv;
  }
  return out;
}

// Saf: günlük set. ctx: {cur:Set, prev:Set, weak:Set, seen:Map(id→correct), open:Set, levels, n, rnd}
export const TOPIC_CAP = 3, RECENT_Q_DAYS = 7;
export const SPIRAL = 1, NEVER_DAYS = 60;
export function pickDaily(qs, ctx) {
  const { cur = new Set(), prev = new Set(), weak = new Set(), seen = new Map(), open = new Set(), levels = {}, n = 8, rnd = Math.random, lastDay = new Map(), today = '', topicLast = null, spiralN = SPIRAL } = ctx;
  const recentQ = id => today && lastDay.get(id) && (Date.parse(today) - Date.parse(lastDay.get(id))) / 864e5 < RECENT_Q_DAYS;
  const minLv = {};
  for (const q of qs) minLv[q.topic] = Math.min(minLv[q.topic] ?? 9, q.level || 1);
  const allowed = t => Math.max(levels[t] || 1, minLv[t] || 1);
  const pool = [];
  for (const q of qs) {
    if (open.has(q.id)) continue;
    const lv = q.level || 1, al = allowed(q.topic);
    if (lv > al) continue;
    let wt = (TOPIC_W[q.topic] || (LOW_TOPICS.includes(q.topic) ? 0.5 : 1)) * (cur.has(q.topic) ? 4 : prev.has(q.topic) ? 1.3 : 0.6);
    if (weak.has(q.topic)) wt *= 1.5;
    if (q.double || (String(q.q || '').match(/-{2,}/g) || []).length >= 2) wt *= 1.5;
    if (lv === al) wt *= 1.3;
    if (seen.get(q.id) === true) wt *= 0.25; else if (!seen.has(q.id)) wt *= 1.5;
    if (recentQ(q.id)) wt *= 0.02; // son 7 günde çözülen soru neredeyse hiç gelmez
    pool.push({ q, k: Math.pow(rnd(), 1 / wt) });
  }
  pool.sort((a, b) => b.k - a.k);
  const out = [], per = {};
  // Sarmal tekrar: haftanın konusu dışında SPIRAL (1) konudan birer soru (zaman, if… unutulmasın).
  // Sıra: bayatlık (gün) × sınav ağırlığı — sık çıkan konu ~haftada bir, nadir konu ~ayda bir döner; hiç görülmeyen 60 gün sayılır.
  const spiral = [];
  if (topicLast && n >= 6) {
    const avail = [...new Set(pool.map(p => p.q.topic))].filter(t => !cur.has(t) && t !== 'kelime');
    const ref = today || [...topicLast.values()].sort().at(-1) || '';
    const stale = t => { const d = topicLast.get(t); return !d || !ref ? NEVER_DAYS : Math.max(0, (Date.parse(ref) - Date.parse(d)) / 864e5); };
    const wOf = t => TOPIC_W[t] || (LOW_TOPICS.includes(t) ? 0.3 : 0.5);
    avail.sort((a, b) => stale(b) * wOf(b) - stale(a) * wOf(a) || wOf(b) - wOf(a) || a.localeCompare(b));
    for (const t of avail.slice(0, spiralN)) { const p = pool.find(x => x.q.topic === t); if (p) spiral.push(p.q.id); }
  }
  // Kelime sorusu her gün 1 (sınavda en çok soru çıkan konulardan: ~8/sınav). Haftanın konusu kelimeyse normal akış.
  if (n >= 6 && !cur.has('kelime')) { const p = pool.find(x => x.q.topic === 'kelime' && !spiral.includes(x.q.id)); if (p) spiral.push(p.q.id); }
  const nMain = n - spiral.length;
  const topicOf = new Map(pool.map(p => [p.q.id, p.q.topic]));
  let low = spiral.filter(id => LOW_TOPICS.includes(topicOf.get(id)) && !cur.has(topicOf.get(id))).length;
  // Bir konudan en fazla TOPIC_CAP soru (zayıf konu tüm seti kaplamasın); yetmezse sınır kalkar
  for (const pass of [TOPIC_CAP, 99]) for (const { q } of pool) {
    if (out.length >= nMain) break;
    if (out.includes(q.id) || spiral.includes(q.id) || (per[q.topic] || 0) >= pass) continue;
    const isLow = LOW_TOPICS.includes(q.topic) && !cur.has(q.topic);
    if (isLow && low >= 1) continue;
    if (isLow) low++;
    per[q.topic] = (per[q.topic] || 0) + 1;
    out.push(q.id);
  }
  // sarmal sorular araya karışsın (sona yığılmasın)
  spiral.forEach((id, i) => out.splice(Math.min(out.length, 1 + i * 2), 0, id));
  out.keep = spiral; // kısaltırken (tip/çıkmış soruya yer açarken) bunlar kalır
  return out;
}

// Saf: listeden sondan k öğe çıkar; keep içindekiler korunur (yer yoksa sondan çıkar)
export function trimKeep(list, k, keep = [], keyOf = x => x) {
  const out = [...list], ks = new Set(keep);
  for (let j = out.length - 1; j >= 0 && k > 0; j--) if (!ks.has(keyOf(out[j]))) { out.splice(j, 1); k--; }
  while (k-- > 0 && out.length > 1) out.pop();
  return out;
}

// Saf: konu çalışması sırası: L1 → L2 → L3 (her seviyenin içi karışık)
export function levelOrder(qs, rnd = Math.random) {
  return qs.map(q => ({ q, k: (q.level || 1) + rnd() * 0.99 })).sort((a, b) => a.k - b.k).map(x => x.q);
}
