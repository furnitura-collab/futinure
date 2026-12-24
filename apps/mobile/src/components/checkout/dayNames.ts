import type { Locale } from '@mebel/shared';

/**
 * Kun/oy qisqa nomlari — o'zimizniki. Intl.DateTimeFormat({ weekday, month }) ishlatilmaydi:
 * Android'dagi Hermes'da to'liq emas (til yoki format e'tiborsiz qolishi mumkin).
 * Hafta kuni getUTCDay() tartibida: 0 — yakshanba.
 */
const WEEKDAYS: Record<Locale, string[]> = {
  uz: ['Ya', 'Du', 'Se', 'Cho', 'Pa', 'Ju', 'Sha'],
  ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

const MONTHS: Record<Locale, string[]> = {
  uz: ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'],
  ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

/** Toshkent: UTC+5, yozgi vaqt yo'q */
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;

/**
 * Bugungi sana (YYYY-MM-DD) Toshkent bo'yicha — shared `businessDate()` va backend `business_date()` bilan
 * bir xil natija, lekin Intl'siz (Hermes'da timeZone qo'llab-quvvatlanishiga bog'liq emas).
 */
export function tashkentToday(now: number = Date.now()): string {
  return new Date(now + TASHKENT_OFFSET_MS).toISOString().slice(0, 10);
}

/** "2026-12-25" → { weekday: 'Pa', day: 25, month: 'dek' } */
export function dayParts(iso: string, locale: Locale) {
  const d = new Date(`${iso}T00:00:00Z`);
  return { weekday: WEEKDAYS[locale][d.getUTCDay()]!, day: d.getUTCDate(), month: MONTHS[locale][d.getUTCMonth()]! };
}
