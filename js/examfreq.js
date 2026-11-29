// Gerçek YÖKDİL Fen'de (12 sınav ortalaması) konu başına soru sayısı — boşluk, cloze, cümle tamamlama, çeviri hepsi dahil.
// Okuma soruları (paragraf, paragraf tamamlama, ilgisiz) ayrı: SEC_N.
export const TOPIC_FREQ = { 'baglac-zitlik': 6.8, kelime: 4.1, 'edat-esdizim': 3.5, 'baglac-neden-amac': 3.4, relative: 2.1, 'zaman-uyumu': 1.7,
  participle: 1.3, 'kosul-wish': 0.7, 'gerund-infinitive': 0.6, 'either-neither': 0.5, 'noun-clause': 0.4, passive: 0.2, karsilastirma: 0.2,
  modal: 0.1, inversion: 0.1, referans: 0.1, quantifier: 0.1, subjunctive: 0.1 };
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
