// Sınav bölümleri: soru tipleri ve konular gerçek YÖKDİL Fen sırasına göre 3 bölümde (saf — node ile test edilir)
//  Kelime & Gramer: cümlede boşluk + cloze (boşluk konuları: kelime + gramer)
//  Cümle: cümle tamamlama + iki yönde çeviri (YDS'deki yakın anlam da cümle düzeyi: sonda, "YDS ek")
//  Paragraf: okuma soruları + paragraf tamamlama + anlam bütünlüğünü bozan (ilgisiz) cümle
export const SECTIONS = {
  kg: { label: 'Kelime & Gramer', short: 'Kelime & Gramer', href: '#/gramer', types: ['bosluk', 'cloze'] },
  cumle: { label: 'Cümle', short: 'Cümle', href: '#/cumle', types: ['cumle-tamamlama', 'ceviri-en-tr', 'ceviri-tr-en'], extra: ['yakin-anlam'] },
  paragraf: { label: 'Paragraf', short: 'Paragraf', href: '#/paragraf', types: ['paragraf', 'paragraf-tamamlama', 'ilgisiz'] }
};
export const SEC_ORDER = ['kg', 'cumle', 'paragraf'];
// YDS'de var, YÖKDİL'de yok
export const YDS_ONLY = ['yakin-anlam', 'diyalog'];

// Tip → bölüm
export function sectionOfType(t) {
  for (const k of SEC_ORDER) if (SECTIONS[k].types.includes(t) || (SECTIONS[k].extra || []).includes(t)) return k;
  return null;
}

// Boşluk sorusu olmayan "konu" anahtarları: bölümü tip gibi (ör. cümle tamamlama kuralları → Cümle)
export const TOPIC_SECTION = { 'cumle-tamamlama-kurallari': 'cumle', 'kelime-tahmini': 'paragraf', strateji: null, karisik: null };
// Kelime konuları (Kelime & Gramer içinde ayrı liste)
export const VOCAB_TOPICS = ['kelime', 'kelime-turu', 'onek-sonek', 'phrasal-verbs'];
export const isVocabTopic = t => VOCAB_TOPICS.includes(t);
// Konu → bölüm (gramer konuları ve kelime konuları Kelime & Gramer)
export function sectionOfTopic(t) {
  if (!t) return null;
  if (t in TOPIC_SECTION) return TOPIC_SECTION[t];
  return sectionOfType(t) || 'kg';
}

// Soru öğesinin bölümü: tip (dtype) önce, sonra tür (okuma → Paragraf, gramer/ders → Kelime & Gramer)
export function sectionOf(info = {}) {
  const t = info.dtype || '';
  const s = sectionOfType(t);
  if (s) return s;
  if (info.kind === 'okuma') return 'paragraf';
  if (['gramer', 'ders', 'hafiza'].includes(info.kind)) return 'kg';
  return info.topic ? sectionOfTopic(info.topic) : 'kg';
}
export const sectionLabel = k => SECTIONS[k]?.label || '';

// Boşluk sorusunun etiketi: cevabı ele vermesin. Şıklardan zaten görünen genel tür (kelime / bağlaç / edat / zaman uyumu),
// gerisi "Gramer". (ör. "Bağlaç: zıtlık" cevabın anlamını söylerdi → yalnız "Bağlaç")
const TAG_TOPIC = {
  kelime: 'Kelime', 'kelime-turu': 'Kelime', 'onek-sonek': 'Kelime', 'phrasal-verbs': 'Kelime',
  'baglac-zitlik': 'Bağlaç', 'baglac-neden-amac': 'Bağlaç', 'baglac-master': 'Bağlaç', 'despite-although': 'Bağlaç',
  'edat-esdizim': 'Edat', 'edat-ving': 'Edat', 'sifat-fiil-edat': 'Edat',
  'zaman-uyumu': 'Zaman uyumu'
};
export const TYPE_SHORT = {
  bosluk: 'Boşluk', cloze: 'Cloze', 'cumle-tamamlama': 'Cümle tamamlama', 'ceviri-en-tr': 'Çeviri İng→Tr', 'ceviri-tr-en': 'Çeviri Tr→İng',
  paragraf: 'Okuma sorusu', 'paragraf-tamamlama': 'Paragraf tamamlama', ilgisiz: 'İlgisiz cümle', 'yakin-anlam': 'Yakın anlam'
};
// Soru üstündeki küçük etiket: "İlgisiz cümle · Paragraf", "Bağlaç · Kelime & Gramer", "Çıkmış · Cümle tamamlama · Cümle"
export function qTag(it = {}) {
  const info = it.info || {};
  const t = info.dtype || (info.kind === 'okuma' ? 'paragraf' : 'bosluk');
  const sec = sectionOf(info);
  const kind = t === 'bosluk' ? (TAG_TOPIC[info.topic] || 'Gramer') : (TYPE_SHORT[t] || 'Soru');
  const cik = it.cikmis || info.kind === 'cikmis';
  return [cik ? 'Çıkmış' : '', kind, sectionLabel(sec)].filter(Boolean).join(' · ');
}

// Saf: ek karışık set — bölüm bölüm (sınav sırası) yuvalar; her yuvada önce görülmemiş, sonra yanlış yapılmış, sonra eski doğru.
// bank: { tip: [{key}] } · exclude: bugünkü günlük set, açık yanlışlar · seen: Map(key → son cevap doğru mu)
export const EK_SLOTS = ['bosluk', 'bosluk', 'bosluk', 'cloze', 'cumle-tamamlama', 'ceviri', 'paragraf-tamamlama', 'ilgisiz'];
export function ekMix(bank, { exclude = new Set(), seen = new Map(), rnd = Math.random, slots = EK_SLOTS } = {}) {
  const used = new Set(), out = [];
  for (const s0 of slots) {
    const s = s0 === 'ceviri' ? (rnd() < 0.5 ? 'ceviri-en-tr' : 'ceviri-tr-en') : s0;
    const cand = (bank[s] || []).filter(x => !exclude.has(x.key) && !used.has(x.key))
      .map(x => ({ x, s: seen.has(x.key) ? (seen.get(x.key) ? 2 : 1) : 0, r: rnd() }))
      .sort((a, b) => a.s - b.s || a.r - b.r);
    if (cand[0]) { used.add(cand[0].x.key); out.push({ key: cand[0].x.key, type: s }); }
  }
  return out;
}

// Eski bağlantılar: #/alistirma (eski tek menü) ve #/sorular → Kelime & Gramer. #/alistirma/<tip> oturumu aynen çalışır.
export const aliasHash = hs => /^#\/?(alistirma|sorular)\/?$/.test(hs || '') ? '#/gramer' : null;
