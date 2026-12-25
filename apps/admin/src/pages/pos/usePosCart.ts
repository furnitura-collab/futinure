import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useDebounced } from '@/lib/hooks';
import { issueText, lineFromVariant, milli, qtyValue, rowError, stepQty } from './cart';
import type { CartLine, PosVariant, Quote, QuoteLine } from './types';

export interface CartRow extends CartLine {
  /** Mijoz tomonidagi format xatosi yoki server quote muammosi */
  problem: string | null;
  /** Server quote bo'yicha — "Omborda N bor" kabi (ogohlantirish, to'sqinlik qilmaydi) */
  warning: string | null;
  lineTotal: number;
  quoted?: QuoteLine;
}

/** Ogohlantirish — saqlashga to'sqinlik qilmaydi (server ham qabul qiladi) */
const SOFT = new Set(['EXCEEDS_AVAILABLE']);

/**
 * Kassa savati: qatorlar, miqdor, narx (POST /admin/pos/quote — mijoz narx guruhi, pog'onalar, qoldiq muammolari).
 * soft — OUT_OF_STOCK ham ogohlantirish (murojaatga sotuvchi keltirib beradi)
 */
export function usePosCart(customerId: string | null, opts: { soft?: string[] } = {}) {
  const { t, locale } = useI18n();
  const [lines, setLines] = useState<CartLine[]>([]);

  const valid = lines.filter((l) => !rowError(l, t));
  const items = valid.map((l) => ({ variantId: l.variantId, qty: qtyValue(l.qty) }));
  const debounced = useDebounced(items, 250);
  const quote = useQuery({
    queryKey: ['pos-quote', customerId, debounced],
    queryFn: () => api<Quote>('/admin/pos/quote', { body: { customerId, items: debounced } }),
    enabled: debounced.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  });

  const softKey = (opts.soft ?? []).join(',');
  const rows: CartRow[] = useMemo(() => {
    const byId = new Map((quote.data?.lines ?? []).map((q) => [q.variantId, q]));
    const soft = new Set([...SOFT, ...softKey.split(',')]);
    return lines.map((raw) => {
      const q = byId.get(raw.variantId);
      // Murojaatdan kelgan qatorda qoidalar quote'dan olinadi
      const l = { ...raw, minQty: raw.minQty ?? q?.minQty ?? undefined, qtyStep: raw.qtyStep ?? q?.qtyStep ?? undefined };
      const local = rowError(l, t) || null;
      const fresh = q && milli(q.qty) === milli(l.qty) ? q : undefined;
      const hard = fresh?.issues.filter((i) => !soft.has(i.code)) ?? [];
      const warn = fresh?.issues.filter((i) => soft.has(i.code)) ?? [];
      const price = fresh?.unitPrice ?? l.unitPrice ?? 0;
      return {
        ...l,
        quoted: fresh,
        problem: local ?? (hard.length ? hard.map((i) => issueText(i, t, locale)).join('; ') : null),
        warning: warn.length ? warn.map((i) => issueText(i, t, locale)).join('; ') : null,
        lineTotal: fresh?.lineTotal ?? (local ? 0 : Math.round((milli(l.qty) * price) / 1000)),
      };
    });
  }, [lines, quote.data, t, locale, softKey]);

  const add = (v: PosVariant) =>
    setLines((ls) => {
      const found = ls.find((l) => l.variantId === v.variantId);
      if (!found) return [...ls, lineFromVariant(v)];
      return ls.map((l) => (l.variantId === v.variantId ? { ...l, qty: stepQty({ ...l, minQty: v.minQty, qtyStep: v.qtyStep }, 1) } : l));
    });
  const setQty = (id: string, qty: string) => setLines((ls) => ls.map((l) => (l.variantId === id ? { ...l, qty } : l)));
  const step = (id: string, dir: 1 | -1) =>
    setLines((ls) => {
      const row = rows.find((r) => r.variantId === id);
      return ls.map((l) => (l.variantId === id ? { ...l, qty: stepQty(row ?? l, dir) } : l));
    });
  const remove = (id: string) => setLines((ls) => ls.filter((l) => l.variantId !== id));

  const total = rows.reduce((s, r) => s + r.lineTotal, 0);
  const pricing = quote.isFetching || JSON.stringify(debounced) !== JSON.stringify(items);
  return {
    rows,
    lines,
    setLines,
    add,
    setQty,
    step,
    remove,
    clear: () => setLines([]),
    total,
    pricing,
    blocked: rows.some((r) => r.problem),
    payload: items,
    qtyOf: (id: string) => lines.find((l) => l.variantId === id)?.qty,
  };
}

export type PosCart = ReturnType<typeof usePosCart>;
