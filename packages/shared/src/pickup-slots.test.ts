import { describe, expect, it } from 'vitest';
import { formatSlot, parseWorkHours, pickupSlots, slotOpen } from './pickup-slots.js';

// Toshkentda 12:30 (UTC+5) — backend tests/orders/test_pickup_slot.py bilan bir xil holatlar
const NOON = Date.UTC(2026, 11, 25, 7, 30);

describe('pickup slots', () => {
  it('parses free-text work hours, falls back to 09:00–18:00', () => {
    expect(parseWorkHours('Du–Sha 08:00–18:00')).toEqual([480, 1080]);
    expect(parseWorkHours('9.30 - 17.00')).toEqual([570, 1020]);
    expect(parseWorkHours(null)).toEqual([540, 1080]);
    expect(parseWorkHours('har kuni')).toEqual([540, 1080]);
    expect(parseWorkHours('18:00-08:00')).toEqual([540, 1080]);
  });

  it('builds 2-hour windows, last one clipped', () => {
    expect(pickupSlots('08:00–18:00')).toEqual(['08:00-10:00', '10:00-12:00', '12:00-14:00', '14:00-16:00', '16:00-18:00']);
    expect(pickupSlots(null)).toEqual(['09:00-11:00', '11:00-13:00', '13:00-15:00', '15:00-17:00', '17:00-18:00']);
    expect(pickupSlots('09:00-11:20')).toEqual(['09:00-11:00']);
    expect(formatSlot('09:00-11:00')).toBe('09:00–11:00');
  });

  it('today needs at least an hour before the window ends', () => {
    expect(slotOpen('11:00-13:00', '2026-12-25', NOON)).toBe(false);
    expect(slotOpen('13:00-15:00', '2026-12-25', NOON)).toBe(true);
    expect(slotOpen('09:00-11:00', '2026-12-26', NOON)).toBe(true);
    expect(slotOpen('13:00-15:00', '2026-12-24', NOON)).toBe(false);
    expect(slotOpen('bad', '2026-12-26', NOON)).toBe(false);
  });
});
