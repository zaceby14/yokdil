import { SECTIONS, sectionOfType } from './sections.js';
// Şu anki bağlam (not panelinin otomatik kaydettiği yer): soru / okuma / sayfa
let cur = null;
export function setCtx(c) { cur = c ? { ...c, route: c.route || location.hash } : null; }
export function getCtx() { return cur || { type: 'sayfa', label: pageName(location.hash), route: location.hash }; }

const NAMES = { bugun: 'Bugün', okuma: 'Okuma', kartlar: 'Kartlar', gramer: 'Kelime & Gramer', cumle: 'Cümle', paragraf: 'Paragraf', alistirma: 'Sorular', cikmis: 'Çıkmış',
  deneme: 'Deneme', ek: 'Ek çalış', dersler: 'Dersler', eksikler: 'Eksikler', ayarlar: 'Ayarlar', notlar: 'Notlar' };
// Saf: sayfa adı. Tip oturumu (#/alistirma/<tip>) → bölümü; günün soruları / hata tekrarı ayrı ad
export const pageName = hash => {
  const [r, m] = (hash || '').replace(/^#\/?/, '').split('/');
  if (r === 'alistirma' && m) return SECTIONS[sectionOfType(m)]?.label || NAMES.alistirma;
  if (r === 'gramer' && m === 'gunluk') return 'Günün soruları';
  if (r === 'gramer' && m === 'ek') return 'Ek karışık set';
  if (r === 'gramer' && m === 'hata') return 'Hata tekrarı';
  return NAMES[r] || 'Bugün';
};
