import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useToast } from '@/components/ui';
import { useI18n } from '@/i18n';
import { api, ApiError } from './api';
import { haptic } from './haptics';
import type { Cart, CartLine, ProductCard } from './types';

const KEY = ['cart'];

export function useCart() {
  return useQuery({ queryKey: KEY, queryFn: () => api<Cart>('/cart') });
}

/** Savatda yo'q qator uchun optimistik "qoralama" — server javobi kelguncha (rasm, nom, birlik) */
export type LineDraft = Partial<Omit<CartLine, 'variantId' | 'qty'>>;

/** Ro'yxat kartochkasidan qoralama qator */
export const cardDraft = (p: ProductCard, unitPrice: number, attributes: CartLine['attributes'] = null): LineDraft => ({
  productId: p.id, nameUz: p.nameUz, nameRu: p.nameRu, unit: p.unit, categoryId: p.categoryId, kind: p.kind,
  imageUrl: p.imageUrl, minQty: p.minQty, qtyStep: p.qtyStep, unitPrice, basePrice: unitPrice, attributes,
});

export interface SetCartItem {
  variantId: string;
  /** Yangi (umumiy) miqdor; 0 — olib tashlash */
  qty: string;
  /** Qator savatda bo'lmasa — optimistik ko'rsatish uchun */
  draft?: LineDraft;
}

/** Savatni darhol (server javobini kutmasdan) yangilaydi: miqdor, qator summasi, son */
function applyOptimistic(qc: QueryClient, { variantId, qty, draft }: SetCartItem) {
  const prev = qc.getQueryData<Cart>(KEY);
  if (!prev) return prev;
  const n = Number(qty);
  const line = prev.lines.find((l) => l.variantId === variantId);
  let lines: CartLine[];
  if (n <= 0) lines = prev.lines.filter((l) => l.variantId !== variantId);
  else if (line) lines = prev.lines.map((l) => (l.variantId === variantId ? { ...l, qty, lineTotal: l.unitPrice * n } : l));
  else {
    const fresh: CartLine = {
      sku: null, productId: null, nameUz: null, nameRu: null, unit: null, categoryId: null, kind: null, imageUrl: null,
      minQty: null, qtyStep: null, attributes: null, unitPrice: 0, basePrice: 0, stockLevel: null, issues: [],
      ...draft, variantId, qty, lineTotal: (draft?.unitPrice ?? 0) * n,
    };
    lines = [...prev.lines, fresh];
  }
  const itemsTotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  qc.setQueryData<Cart>(KEY, { ...prev, lines, count: lines.length, itemsTotal });
  return prev;
}

/**
 * Savat mutatsiyasi — optimistik. Ketma-ket tez bosishlarda eski javob yangi holatni bosib ketmasin:
 * server savati faqat oxirgi so'rov tugaganda yoziladi; xato bo'lsa — savat serverdan qayta olinadi.
 */
function useCartMutation<V extends SetCartItem = SetCartItem>(onMutate?: (v: V) => void) {
  const qc = useQueryClient();
  const toast = useToast();
  const { t, errorText } = useI18n();
  return useMutation({
    mutationKey: KEY,
    // Bir scope — so'rovlar navbat bilan ketadi (optimistik yangilanish baribir darhol). Aks holda tez "+ + +"
    // yoki "o'chirish → Qaytarish" da HTTP so'rovlar serverga teskari tartibda yetib, eski miqdor qolishi mumkin edi
    scope: { id: 'cart' },
    mutationFn: ({ variantId, qty }: V) =>
      Number(qty) > 0
        ? api<Cart>(`/cart/items/${variantId}`, { method: 'PUT', body: { qty } })
        : api<Cart>(`/cart/items/${variantId}`, { method: 'DELETE' }),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: KEY });
      const prev = applyOptimistic(qc, v);
      onMutate?.(v);
      return { prev };
    },
    onError: (e, _v, ctx) => {
      if (qc.isMutating({ mutationKey: KEY }) <= 1 && ctx?.prev) qc.setQueryData(KEY, ctx.prev);
      void qc.invalidateQueries({ queryKey: KEY });
      toast(e instanceof ApiError ? errorText(e.code, e.message) : t('error'), 'error');
    },
    onSuccess: (cart) => {
      // Hali boshqa so'rov yo'lda bo'lsa — uning javobini kutamiz (aks holda miqdor orqaga "sakraydi")
      if (qc.isMutating({ mutationKey: KEY }) <= 1) qc.setQueryData(KEY, cart);
    },
  });
}

/** Savatdagi miqdorni o'rnatish (0 — olib tashlash) */
export function useSetCartItem() {
  return useCartMutation();
}

export interface AddToCart extends SetCartItem {
  /** Toast matni: "LDSP Kronospan — 5 list" */
  label: string;
}

/**
 * Savatga qo'shish — optimistik: belgi va toast darhol, server xato qaytarsa orqaga qaytariladi.
 * Toastda "Savatni ochish" — Amazon/IKEA kabi, foydalanuvchi sahifadan chiqmasdan davom etadi.
 * Ketma-ket bosishlarda toast yangidan chiqmaydi — matni joyida yangilanadi (ToastProvider).
 */
export function useAddToCart() {
  const toast = useToast();
  const { t } = useI18n();
  return useCartMutation<AddToCart>((v) => {
    haptic.success();
    toast(t('addedToCart', { item: v.label }), 'success', { label: t('openCart'), onPress: () => router.navigate('/cart') });
  });
}

/** Savat qatorini olib tashlash — darhol; toastda "Qaytarish" */
export function useRemoveCartLine() {
  const toast = useToast();
  const { t, name } = useI18n();
  const m = useCartMutation();
  return (line: CartLine) => {
    m.mutate({ variantId: line.variantId, qty: '0' });
    toast(t('removedFromCart', { name: name(line) }), 'info', {
      label: t('undo'),
      onPress: () => m.mutate({ variantId: line.variantId, qty: line.qty, draft: line }),
    });
  };
}

/** Mavjud miqdorga qo'shib hisoblaydi (kasr qadamlarda 0.1+0.2 xatosisiz) */
export const addQty = (current: string | undefined, add: string) => String(Math.round((Number(current ?? 0) + Number(add)) * 1000) / 1000);
