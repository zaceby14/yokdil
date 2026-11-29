// Gerçek YÖKDİL Fen'de (5 tam sınav: 2019–2021/2, 80'er soru) konu başına ortalama soru sayısı — boşluk, cloze, cümle tamamlama, çeviri hepsi dahil.
// (Eski değerler 7'si 8 soruluk örnek set olan 12 sınava bölünmüştü; yarı yarıya düşüktü.) Okuma soruları ayrı: TYPE_FREQ.
export const TOPIC_FREQ = { 'baglac-zitlik': 13.8, kelime: 8.4, 'edat-esdizim': 7.6, 'baglac-neden-amac': 7.4, relative: 4.4, 'zaman-uyumu': 3.4,
  participle: 2.6, 'kosul-wish': 1.2, 'either-neither': 1.2, 'gerund-infinitive': 1, 'noun-clause': 1, passive: 0.4, karsilastirma: 0.4,
  modal: 0.2, inversion: 0.2, referans: 0.2, quantifier: 0, subjunctive: 0 };
// Alt konular: sınavda üst konunun içinde sayılır
export const TOPIC_PARENT = { 'despite-although': 'baglac-zitlik', 'baglac-master': 'baglac-zitlik', 'edat-ving': 'edat-esdizim', 'sifat-fiil-edat': 'edat-esdizim',
  'as-like-such-as': 'edat-esdizim', 'zaman-ifadeleri': 'zaman-uyumu', 'preposition-which': 'relative', 'so-such-too-enough': 'baglac-neden-amac',
  'kelime-turu': 'kelime', 'onek-sonek': 'kelime' };
const fmt = x => String(Math.round(x * 10) / 10).replace('.', ',');
// Saf: kısa etiket, ör. "~6,8/sınav"; alt konu: "↳ üst konu adı"; parentName: anahtar → ad
export function freqLabel(t, parentName = k => k) {
  const x = TOPIC_FREQ[t];
  if (x != null) return x >= 1 ? `~${fmt(x)}/sınav` : x >= 0.5 ? '2 sınavda ~1' : 'nadir';
  return TOPIC_PARENT[t] ? `↳ ${parentName(TOPIC_PARENT[t])}` : '';
}
// Soru tipi (bölüm) başına sabit sayı — 80 soruluk YÖKDİL
export const TYPE_FREQ = { bosluk: 20, cloze: 10, 'cumle-tamamlama': 11, 'ceviri-en-tr': 6, 'ceviri-tr-en': 6, 'paragraf-tamamlama': 6, ilgisiz: 6, paragraf: 15 };
export const typeLabel = k => TYPE_FREQ[k] ? `sınavda ${TYPE_FREQ[k]} soru` : '';
