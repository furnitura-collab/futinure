import { describe, expect, it } from 'vitest';
import { allowedQtys, toForm, toPayload, validate } from './productForm';

const valid = { ...toForm(), nameUz: 'Plita', nameRu: 'Плита', categoryId: 'c1' };

describe('mahsulot formasi tekshiruvi', () => {
  it("to'g'ri forma — xato yo'q", () => {
    expect(validate(valid)).toEqual({});
  });

  it('majburiy maydonlar', () => {
    expect(Object.keys(validate(toForm()))).toEqual(['nameUz', 'nameRu', 'categoryId']);
  });

  it("minimal miqdor qadamga karrali bo'lishi kerak — tuzatish taklif qilinadi", () => {
    expect(validate({ ...valid, minQty: '1', qtyStep: '3' }).minQty).toEqual({ key: 'minNotMultiple', params: { fix: '3' } });
    expect(validate({ ...valid, minQty: '1,5', qtyStep: '0,5' })).toEqual({});
  });

  it("qadam va minimal 0 yoki matn bo'lmaydi", () => {
    expect(validate({ ...valid, qtyStep: '0' }).qtyStep?.key).toBe('positive');
    expect(validate({ ...valid, minQty: 'abc' }).minQty?.key).toBe('positive');
  });

  it("plita uchun uzunlik va en majburiy, boshqa turlarda o'lchamlar yuborilmaydi", () => {
    const board = { ...valid, kind: 'BOARD' as const };
    expect(Object.keys(validate(board))).toEqual(['boardLengthMm', 'boardWidthMm']);
    const goods = toPayload({ ...valid, boardLengthMm: '2800', thicknessMm: '16' });
    expect(goods).toMatchObject({ boardLengthMm: null, thicknessMm: null });
    expect(toPayload({ ...valid, kind: 'EDGE', thicknessMm: '2' }).thicknessMm).toBe(2);
  });
});

describe('qadam izohi', () => {
  it('mijoz oladigan birinchi miqdorlar', () => {
    expect(allowedQtys({ minQty: '1', qtyStep: '1' })).toEqual(['1', '2', '3']);
    expect(allowedQtys({ minQty: '1', qtyStep: '0,5' })).toEqual(['1', '1,5', '2']);
    expect(allowedQtys({ minQty: '150', qtyStep: '100' })).toEqual(['200', '300', '400']);
    expect(allowedQtys({ minQty: '1', qtyStep: '0' })).toBeNull();
  });
});
