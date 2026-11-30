// Program hesapları: hafta, faz, günlük limitler, seri
import { program, seedUser } from './data.js';
import * as store from './store.js';
import { dayKey, diffDays, addDays, parseDay, dayStart } from './util.js';
import { isFinal, finalNewLimit } from './strategy.js';
import { STUDY_STATES, isGraduated } from './vocab.js';

export async function week(today = dayKey()) {
  const p = await program();
  const d = diffDays(p.start, today);
  const n = Math.min(Math.max(Math.floor(d / 7) + 1, 1), Math.max(p.weeks.length, 1));
  const w = p.weeks.find(x => x.n === n) || p.weeks[n - 1] || { n, phase: 'Temel', newWords: 15, grammar: [], drills: [], goal: '' };
  // Hafta tarihleri başlangıçtan hesaplanır (Ayarlar'da program başlangıcı değişince program.json'daki tarihler eskir)
  const dates = [addDays(p.start, (n - 1) * 7), addDays(p.start, n * 7 - 1)];
  return { ...w, n, dates, beforeStart: d < 0, daysToStart: -d, prog: p };
}

export async function daysToExam(today = dayKey()) {
  const p = await program();
  return diffDays(today, p.exam);
}

// Son 14 gün modu (Ayarlar'dan kapatılabilir). FINAL.on açılışta hesaplanır (eşzamanlı kullanım için).
export const FINAL = { on: false, left: 999 };
export async function finalMode(today = dayKey()) {
  const left = await daysToExam(today);
  const on = store.settings().finalMode !== false && isFinal(left);
  FINAL.on = on; FINAL.left = left;
  return { on, left };
}

// Program / ayar limiti (son 14 gün kısıtı olmadan)
export async function baseNewLimit() {
  const s = store.settings();
  if (s.newLimit != null && s.newLimit !== '') return Number(s.newLimit);
  const prog = (await week()).newWords ?? 15;
  return backlogNew(Math.min(prog, adaptNew(store.all('cards'), dayKey()).limit), backlog().overdue);
}
// Birikmiş tekrar freni: dünden kalan (vadesi geçmiş) tekrar çoksa yeni kelime azalır — önce eskiler otursun.
// Günün ilk hesabında sabitlenir (gün içinde tekrar yaptıkça sayı oynamasın). Ayarlarda elle sayı verildiyse fren yok.
export const BACKLOG_SOFT = 60, BACKLOG_HARD = 120, BACKLOG_NEW = 5;
export const backlogNew = (limit, overdue) => overdue > BACKLOG_HARD ? 0 : overdue > BACKLOG_SOFT ? Math.min(limit, BACKLOG_NEW) : limit;
export function overdueCount(cards, sod) {
  return (cards || []).filter(c => STUDY_STATES.includes(c.state) && (c.due || 0) < sod && !isGraduated(c)).length;
}
export function backlog(key = dayKey()) {
  const r = dayRec(key);
  if (r.bklog != null) return { overdue: r.bklog };
  const sod = dayStart(key);
  const n = overdueCount(store.all('cards'), sod);
  store.put('days', { ...r, id: key, bklog: n }, { silent: true });
  return { overdue: n };
}
// Uyarlamalı yeni kelime sayısı: son 7 günde tanışılan kelimelerin ertesi tekrarda hatırlanma oranına göre.
// Başlangıç 12; oran < %70 → 9 (en az 8), > %85 → 15. Az veri (< 8) → 12.
export const NEW_START = 12, NEW_MIN = 8, NEW_MAX = 15;
export function adaptNew(cards, today) {
  const from = addDays(today, -7);
  const xs = (cards || []).filter(c => c.intro && c.intro >= from && c.firstRec != null);
  if (xs.length < 8) return { limit: NEW_START, n: xs.length, rate: null };
  const rate = xs.filter(c => c.firstRec).length / xs.length;
  return { limit: rate < 0.7 ? Math.max(NEW_MIN, NEW_START - 3) : rate > 0.85 ? NEW_MAX : NEW_START, n: xs.length, rate };
}
export async function newLimit() {
  const base = await baseNewLimit();
  const f = await finalMode();
  return f.on ? finalNewLimit(base, f.left) : base;
}

export function dayRec(key = dayKey()) {
  return store.get('days', key) || { id: key, tasks: {}, busy: false };
}

export function updateDay(fields, key = dayKey()) {
  const r = dayRec(key);
  return store.put('days', { ...r, ...fields, id: key });
}

export function bumpDay(field, n = 1, key = dayKey()) {
  const r = dayRec(key);
  return store.put('days', { ...r, id: key, [field]: (r[field] || 0) + n });
}

export function tick(task, val = true, key = dayKey()) {
  const r = dayRec(key);
  store.put('days', { ...r, id: key, tasks: { ...(r.tasks || {}), [task]: val } });
}

// Görev anahtarları (Bugün sırası). 'hata' yalnız bugünkü hata seti doluysa görünür (tasks.js)
// Son 14 gün: tekrar + hata + deneme ağırlıklı (okuma görevi yok; yeni kelime limit 0 ise gizlenir)
// Sıra: aktif iş önce (uyutmaz): gramer → kart tekrarı → yeni kelime → okuma → hata
export const taskList = (busy, final) => busy ? ['gramer', 'kart'] : final ? ['gramer', 'kart', 'hata', 'deneme', 'yeni'] : ['gramer', 'kart', 'yeni', 'okuma', 'hata'];

export function dayDone(r) {
  if (!r) return false;
  return taskList(r.busy, r.final).filter(t => t !== 'hata' || (r.hset || []).length).filter(t => !(r.final && t === 'yeni'))
    .every(t => r.tasks?.[t] || (t === 'deneme' && r.mock));
}

// Saf: anlamlı çalışma günü mü? (≥10 dk odak, ≥1 görev ya da deneme)
export const FOCUS_MIN = 10;
// Gerçek çalışma: en az 5 kart/soru ya da elle bitirilen görev (bekleyen kart yokken kendiliğinden ✓ olan 'kart' sayılmaz)
export const WORK_MIN = 5;
const workDone = d => ((d.reviews || 0) + (d.answered || 0)) >= WORK_MIN || Object.entries(d.tasks || {}).some(([k, v]) => v && (k !== 'kart' || (d.reviews || 0) > 0));
export const activeDay = (d, mockDays) => !!d && (workDone(d) || (d.focusMin || 0) >= FOCUS_MIN || !!d.mock) ||
  !!(mockDays && d && mockDays.has(d.id));

// Saf: seri. Bugün henüz çalışılmadıysa dünden sayar (bugün seriyi bozmaz).
// Dondurma hakkı: haftada 1 (pazartesi başlangıçlı), tek atlanan gün seriyi sıfırlamaz (o gün sayılmaz).
export function streakCalc(get, today, mockDays = new Set()) {
  const act = k => activeDay(get(k) || (mockDays.has(k) ? { id: k } : null), mockDays);
  const wk = k => { const d = parseDay(k).getDay(); return addDays(k, -((d + 6) % 7)); };
  let n = 0, k = today, frozen = [];
  const days = []; // jokerle kurtarılan günler
  if (!act(k)) k = addDays(k, -1);
  for (let guard = 0; guard < 400; guard++) {
    if (act(k)) { n++; k = addDays(k, -1); continue; }
    const prev = addDays(k, -1);
    if (act(prev) && !frozen.includes(wk(k))) { frozen.push(wk(k)); days.push(k); k = prev; continue; }
    break;
  }
  // jokerNow: joker dün ya da bugün kullanıldı → yalnız o gün "joker kullanıldı" yazılır
  return { n, frozen, days, jokerNow: days.some(d => d >= addDays(today, -1)) };
}

export function streak(today = dayKey()) {
  const mockDays = new Set(store.all('mocks').map(m => m.date).filter(Boolean));
  return streakCalc(k => store.get('days', k), today, mockDays).n;
}
export function streakInfo(today = dayKey()) {
  const mockDays = new Set(store.all('mocks').map(m => m.date).filter(Boolean));
  return streakCalc(k => store.get('days', k), today, mockDays);
}

// Zayıf konular: seed + doğruluğu düşük konular
export async function weakTopics() {
  const s = await seedUser();
  const acc = {};
  for (const l of store.all('grammarLog')) {
    if (l.kind !== 'gramer') continue;
    const a = acc[l.topic] ||= [0, 0]; a[1]++; if (l.correct) a[0]++;
  }
  return weakFrom(s.weakTopics || [], acc);
}

// Saf: zayıf konu = doğruluk < %60 (en az 5 soru). Tohum (notlardaki) zayıf konu: hiç soru yoksa ya da 20 soruya kadar doğruluk < %60 ise kalır.
export function weakFrom(seed, acc) {
  const out = new Set();
  for (const t of seed) { const [c, n] = acc[t] || [0, 0]; if (!n || (n < 20 && c / n < 0.6)) out.add(t); }
  for (const [t, [c, n]] of Object.entries(acc)) if (n >= 5 && c / n < 0.6) out.add(t);
  return [...out];
}

export function weekdayHint(today = dayKey()) {
  const wd = parseDay(today).getDay();
  if (wd === 6) return 'Cumartesi: uzun okuma / deneme';
  if (wd === 0) return 'Pazar: hafif tekrar';
  return '';
}
