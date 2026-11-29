// Gramer notu kartları: not kaydının üstünde basit aralıklı tekrar (kelime kartlarından ayrı)
import * as store from './store.js';
import { dayKey, addDays } from './util.js';

export const G_STEPS = [1, 3, 7, 14, 30, 60]; // gün
export const G_DAILY = 3;                     // günde en çok
export const gNotes = () => store.all('notes').filter(n => n && n.gcard && !n.deleted);
export const gDue = (today = dayKey()) => gNotes().filter(n => (n.gcard.due || '') <= today).sort((a, b) => (a.gcard.due || '').localeCompare(b.gcard.due || '')).slice(0, G_DAILY);
// Saf: sonraki durum
export function gNext(gc, ok, today = dayKey()) {
  const step = ok ? Math.min((gc?.step ?? -1) + 1, G_STEPS.length - 1) : 0;
  return { step, due: addDays(today, G_STEPS[step]), last: today, reps: (gc?.reps || 0) + 1 };
}
export const gMake = id => store.patch('notes', id, { gcard: { step: -1, due: dayKey(), reps: 0 } });
export const gRemove = id => store.patch('notes', id, { gcard: null });
export const gGrade = (n, ok) => store.patch('notes', n.id, { gcard: gNext(n.gcard, ok) });
// Saf: kart ön/arka yüzü
export function gFace(n) {
  const lines = String(n.text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const lbl = String(n.ctx?.label || '').replace(/^(Ders|Gramer|Soru)\s*·\s*/i, '');
  if (lines.length > 1 && lines[0].length <= 70) return { front: lines[0], back: lines.slice(1).join('\n') };
  return { front: lbl || 'Gramer notun', back: lines.join('\n') };
}
