// Saf birleştirme fonksiyonları (DOM yok — node ile test edilir)

export const COLLECTIONS = ['cards', 'texts', 'grammarLog', 'mistakes', 'mocks', 'notes', 'days', 'settings', 'progress', 'sessions', 'reasons', 'gapseen'];

// İki kaydı birleştir: updatedAt büyük olan kazanır; eşitlikte silinmiş (tombstone) kazanır, sonra a.
export function pickRecord(a, b) {
  if (!a) return b;
  if (!b) return a;
  const ta = a.updatedAt || 0, tb = b.updatedAt || 0;
  if (tb > ta) return b;
  if (ta > tb) return a;
  if (b.deleted && !a.deleted) return b;
  return a;
}

export function mergeCollection(a = {}, b = {}) {
  const out = {};
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    out[id] = pickRecord(a[id], b[id]);
  }
  return out;
}

// Gün kaydı (görevler + sayaçlar): iki cihaz aynı gün çalışınca kaybolmasın diye alan-alan birleşir.
// tasks: biri bitirdiyse bitti (VEYA); sayaçlar: en büyüğü; geri kalan: daha yeni kayıttan.
const DAY_MAX = ['reviews', 'answered', 'wrote', 'wrOk', 'dueDone', 'newSeen'];
export function mergeDay(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (a.deleted || b.deleted) return pickRecord(a, b);
  const newer = (a.updatedAt || 0) >= (b.updatedAt || 0) ? a : b, older = newer === a ? b : a;
  const out = { ...older, ...newer };
  const tasks = {};
  for (const k of new Set([...Object.keys(a.tasks || {}), ...Object.keys(b.tasks || {})])) tasks[k] = !!(a.tasks?.[k] || b.tasks?.[k]);
  out.tasks = tasks;
  for (const k of DAY_MAX) { const v = Math.max(a[k] || 0, b[k] || 0); if (v) out[k] = v; }
  if (a.comeback || b.comeback) out.comeback = true;
  if (a.busy || b.busy) out.busy = true;
  out.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0);
  return out;
}

export function mergeDays(a = {}, b = {}) {
  const out = {};
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) out[id] = mergeDay(a[id], b[id]);
  return out;
}

// Tüm durumu birleştir. Bilinmeyen koleksiyonlar da korunur.
export function mergeState(a = {}, b = {}) {
  const out = {};
  const names = new Set([...COLLECTIONS, ...Object.keys(a), ...Object.keys(b)]);
  for (const n of names) {
    if (n.startsWith('_')) continue;
    out[n] = n === 'days' ? mergeDays(a[n], b[n]) : mergeCollection(a[n], b[n]);
  }
  return out;
}

// İki durum eşit mi? (gönderme gerekli mi kontrolü için)
export function sameState(a, b) {
  for (const n of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
    const x = a?.[n] || {}, y = b?.[n] || {};
    const ids = new Set([...Object.keys(x), ...Object.keys(y)]);
    for (const id of ids) {
      if (!x[id] || !y[id]) return false;
      if ((x[id].updatedAt || 0) !== (y[id].updatedAt || 0) || !!x[id].deleted !== !!y[id].deleted) return false;
    }
  }
  return true;
}
