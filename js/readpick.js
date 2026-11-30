// Okuma önerisi: özgün parçalar + gizli kaynak okumaları (seviye/okuma hızına göre, dönüşümlü)
import * as store from './store.js';
import { passages } from './data.js';
import { getPack } from './pack.js';
import { dayKey, parseDay } from './util.js';

// Okuma hızı + doğruluk → önerilen seviye (saf)
export function suggestLevel(recs, maxL = 3) {
  const r = recs.filter(x => x.total).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 3);
  if (!r.length) return { level: 1, wpm: 0, acc: null };
  const wpm = Math.round(r.reduce((s, x) => s + (x.wpm || 0), 0) / r.length);
  const acc = r.reduce((s, x) => s + x.right, 0) / r.reduce((s, x) => s + x.total, 0);
  let level = r[0].level || 1;
  if (acc >= 0.8 && wpm >= 110) level++;
  else if (acc < 0.5) level--;
  return { level: Math.min(maxL, Math.max(1, level)), wpm, acc };
}
export const readRecs = () => store.all('progress').filter(x => x.kind === 'read');

// Fen dışı ("diğer") gizli okumalar öneriye girmez
export const isOther = r => /^di[gğ]er/i.test(String(r?.topic || '').trim());

// Gizli okuma öneriye değer mi? (sorusu ya da çevirisi var, ya da seviye ≥ 2; seviye 1 + sorusuz + çevirisiz çocuk metni önerilmez)
export const useful = r => !!((r?.questions?.length) || (Array.isArray(r?.tr) ? r.tr.length : r?.tr) || (+r?.level || 1) >= 2);
// Saf: tahmini okuma süresi (dk) = kelime / hız + soru × 1 dk + çeviri varsa 5 dk (en az 3)
export function readMin(doc, wpm = 120) {
  const words = doc?.words || (String(doc?.text || '').match(/[A-Za-z]+/g) || []).length;
  const q = doc?.questions?.length || 0, tr = (Array.isArray(doc?.tr) ? doc.tr.length : doc?.tr) ? 5 : 0;
  return Math.max(3, Math.round(words / Math.max(60, wpm || 120) + q + tr));
}

// Saf: sıradaki parça. ps: özgün, rs: gizli; done: Set (özgün id / 'r:'+gizli id); lastGizli: son okuma gizli miydi
export function pickReading({ ps = [], rs = [], done = new Set(), recs = [], lastGizli = false, short = false }) {
  // Hafta içi mikro okuma: sınav uzunluğunda (≤ 200 kelime) özgün parça öncelikli
  if (short) { const sp = ps.filter(x => (x.words || 999) <= SHORT_W && !done.has(x.id)); if (sp.length) ps = sp; } // kendi kaynakların sırası korunur
  const maxL = Math.max(1, ...ps.map(p => p.level || 1), ...rs.map(r => +r.level || 1));
  const sg = suggestLevel(recs, maxL);
  const near = list => list.find(x => (+x.level || 1) === sg.level) || [...list].sort((a, b) => Math.abs((+a.level || 1) - sg.level) - Math.abs((+b.level || 1) - sg.level))[0] || null;
  const p = near(ps.filter(x => !done.has(x.id)));
  const rsOk = rs.filter(x => !isOther(x) && useful(x) && !done.has('r:' + x.id));
  // Hafta içi: sınav tipi sorusu (≥3) olan kaynak okuması önce (okuma sınavın %19'u); hafta sonu kendi sıran
  const withQ = short ? rsOk.filter(x => (x.questions || []).length >= 3) : [];
  const r = near(withQ.length ? withQ : rsOk);
  const w = sg.wpm || 120;
  const P = p && { href: '#/okuma/p/' + p.id, title: p.title, level: p.level || null, gizli: false, id: p.id, min: readMin(p, w) };
  const R = r && { href: '#/okuma/g/' + encodeURIComponent(r.id), title: r.title || r.id, level: r.level || null, gizli: true, id: 'r:' + r.id, min: readMin(r, w) };
  return { next: (lastGizli ? P || R : R || P) || null, sg };
}

export async function readingDone() {
  const done = new Set();
  for (const l of store.all('grammarLog')) if (l.kind === 'okuma' && l.q) done.add(l.q.startsWith('r:') ? l.q.slice(0, l.q.lastIndexOf(':')) : l.q.split('#')[0]);
  for (const r of readRecs()) if (r.id?.startsWith('read:r:')) done.add(r.id.slice(5));
  return done;
}

export const SHORT_W = 200;
export async function nextReading() {
  const [ps, pack] = await Promise.all([passages(), getPack().catch(() => null)]);
  const recs = readRecs();
  const last = [...recs].sort((a, b) => (b.at || 0) - (a.at || 0))[0];
  const wd = parseDay(dayKey()).getDay(); // çalışma günü (04:00 sınırı)
  const nx = pickReading({ ps, rs: pack?.readings || [], done: await readingDone(), recs, lastGizli: !!last?.gizli, short: wd >= 1 && wd <= 5 }).next;
  return nx && wd >= 1 && wd <= 5 && !nx.gizli && (ps.find(p => p.id === nx.id)?.words || 999) <= SHORT_W ? { ...nx, micro: true } : nx;
}
