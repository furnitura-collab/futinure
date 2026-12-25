/**
 * Olib ketish vaqti (soat oynasi) — apps/api-py/app/domain/pickup_slots.py bilan bir xil.
 *
 * Ombor ish vaqti erkin matn ("Du–Sha 08:00–18:00"): undan birinchi "HH:MM–HH:MM" olinadi, topilmasa — 09:00–18:00.
 * Oynalar 2 soatlik, oxirgisi ish vaqti tugashida kesiladi. Bugungi oyna tugashiga kamida 1 soat qolsa tanlanadi.
 * Intl ishlatilmaydi (Android Hermes): Toshkent — UTC+5, yozgi vaqt yo'q.
 */

export const DEFAULT_WORK_HOURS: readonly [number, number] = [9 * 60, 18 * 60];
export const SLOT_MINUTES = 120;
export const MIN_LEAD_MINUTES = 60;
const MIN_SLOT_MINUTES = 30;
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;

export const PICKUP_SLOT_RE = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/;
const HOURS_RE = /(\d{1,2})[:.](\d{2})\s*[-–—]\s*(\d{1,2})[:.](\d{2})/;

/** [boshlanish, tugash] — kun boshidan daqiqalar */
export function parseWorkHours(text: string | null | undefined): readonly [number, number] {
  const m = HOURS_RE.exec(text ?? '');
  if (m) {
    const [h1, m1, h2, m2] = m.slice(1).map(Number) as [number, number, number, number];
    const start = h1 * 60 + m1;
    const end = h2 * 60 + m2;
    if (h1 < 24 && h2 < 24 && m1 < 60 && m2 < 60 && start < end) return [start, end];
  }
  return DEFAULT_WORK_HOURS;
}

const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export function pickupSlots(workHours: string | null | undefined): string[] {
  const [start, end] = parseWorkHours(workHours);
  const out: string[] = [];
  for (let t = start; end - t >= MIN_SLOT_MINUTES; t += SLOT_MINUTES) out.push(`${hhmm(t)}-${hhmm(Math.min(t + SLOT_MINUTES, end))}`);
  return out;
}

/** "10:00-12:00" → "10:00–12:00" (ko'rsatish uchun) */
export const formatSlot = (slot: string) => slot.replace('-', '–');

function tashkent(now: number): { date: string; minutes: number } {
  const d = new Date(now + TASHKENT_OFFSET_MS);
  return { date: d.toISOString().slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

/** Kelajak kuni — doim; bugun — oyna tugashiga MIN_LEAD_MINUTES qolsa; o'tgan kun — yo'q */
export function slotOpen(slot: string, isoDate: string, now: number = Date.now()): boolean {
  const m = PICKUP_SLOT_RE.exec(slot);
  if (!m) return false;
  const t = tashkent(now);
  if (isoDate !== t.date) return isoDate > t.date;
  return Number(m[3]) * 60 + Number(m[4]) - t.minutes >= MIN_LEAD_MINUTES;
}
