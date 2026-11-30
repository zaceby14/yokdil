// Yeni kelimelerde anlam karışmasını önle: aynı gün (ve son günlerde) anlamca yakın kelimeler birlikte gelmesin.
// Araştırma: anlamca yakın kelimeleri birlikte öğrenmek karışmaya (interference) yol açar; ayrı günlere yaymak daha iyi.
const GROUP_TAGS = new Set(['zitlik', 'neden', 'zaman', 'amac', 'ekleme', 'kosul', 'sonuc', 'benzerlik', 'either', 'ornek', 'referans']);
const low = s => String(s || '').toLowerCase().trim();
// Türkçe anlamın ana kelimeleri (ilk 5 harf kök gibi), kısa ekler/işaretler atılır
export function trKeys(tr) {
  return new Set(low(tr).replace(/\(.*?\)/g, ' ').split(/[,;/·]| ve | ya da /).map(p => p.trim().split(/\s+/).filter(w => w.length >= 4 && !/^-/.test(w)).pop() || '')
    .filter(Boolean).map(w => w.replace(/[^a-zçğıöşü]/g, '').slice(0, 5)).filter(w => w.length >= 4));
}
const info = x => { const w = x.card || (x.word && typeof x.word === 'object' ? x.word : x); return { w: low(w.word), syn: new Set((w.syn || []).map(low)), tags: (w.tags || []).filter(t => GROUP_TAGS.has(t)), tr: trKeys(w.tr) }; };
export function similar(a, b, conf = null) {
  const A = a.w !== undefined ? a : info(a), B = b.w !== undefined ? b : info(b);
  if (!A.w || !B.w || A.w === B.w) return false;
  if (conf?.get(A.w)?.includes(B.w)) return true; // yazılışı benzer (cause/cease)
  if (A.syn.has(B.w) || B.syn.has(A.w)) return true;
  for (const s of A.syn) if (B.syn.has(s)) return true;
  if (A.tags.some(t => B.tags.includes(t))) return true;
  for (const k of A.tr) if (B.tr.has(k)) return true;
  return false;
}
// Saf: adaylardan n tane seç; seçilenlere ve son günlerin kelimelerine (recent) benzeyenleri atla; yetmezse sırayla doldur.
// keep(x) true olanlar (kendi eklediklerin) her zaman alınır.
export function spreadPick(cands, n, recent = [], keep = () => false, conf = null) {
  const out = [], skipped = [], seen = recent.map(info);
  for (const c of cands) {
    if (out.length >= n) break;
    const i = info(c);
    if (keep(c) || !seen.some(s => similar(i, s, conf))) { out.push(c); seen.push(i); } else skipped.push(c);
  }
  for (const c of skipped) { if (out.length >= n) break; out.push(c); }
  return out;
}
