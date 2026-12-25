import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { EmptyState } from '@/components/EmptyState';
import { SearchInput } from '@/components/SearchInput';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useDebounced } from '@/lib/hooks';
import type { Paginated } from '@/lib/types';
import { cn } from '@/lib/utils';
import type { PosCart } from './usePosCart';
import type { PosCategory, PosVariant } from './types';
import { VariantTile } from './VariantTile';

const LIMIT = 30;

function CategoryChips({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { t, locale } = useI18n();
  const { data = [] } = useQuery({ queryKey: ['pos-categories'], queryFn: () => api<PosCategory[]>('/categories'), staleTime: 5 * 60_000 });
  const chips = [{ id: '', name: t('pos.allCategories') }, ...data.map((c) => ({ id: c.id, name: locale === 'ru' ? c.nameRu : c.nameUz }))];
  return (
    <div role="group" aria-label={t('pos.categories')} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
      {chips.map((c) => (
        <button
          key={c.id || 'all'}
          type="button"
          aria-pressed={value === c.id}
          onClick={() => onChange(c.id)}
          className={cn(
            'h-8 shrink-0 rounded-full px-3 text-sm whitespace-nowrap ring-1 transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
            value === c.id ? 'bg-primary text-primary-foreground ring-primary' : 'bg-card text-muted-foreground ring-border hover:bg-accent',
          )}
        >
          {c.name}
        </button>
      ))}
    </div>
  );
}

/** Chap panel: qidiruv, kategoriyalar, variantlar (narx — tanlangan mijoz uchun). allowEmpty — tugagani ham qo'shiladi */
export function PosCatalog({ cart, customerId, allowEmpty }: { cart: PosCart; customerId: string | null; allowEmpty: boolean }) {
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const query = useDebounced(q.trim());
  const list = useInfiniteQuery({
    queryKey: ['pos-products', query, category, customerId],
    queryFn: ({ pageParam }) =>
      api<Paginated<PosVariant>>('/admin/pos/products', { query: { q: query, categoryId: category, customerId, page: pageParam, limit: LIMIT } }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page * last.limit < last.total ? last.page + 1 : undefined),
    placeholderData: keepPreviousData,
  });
  const items = list.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <section className="flex min-w-0 flex-col gap-3">
      <SearchInput className="sm:w-full" placeholder={t('pos.search')} value={q} onChange={setQ} loading={list.isFetching && !list.isFetchingNextPage} autoFocus />
      <CategoryChips value={category} onChange={setCategory} />
      {list.isPending ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState title={t('pos.notFound')} />
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
          {items.map((v) => (
            <VariantTile
              key={v.variantId}
              v={v}
              inCart={cart.qtyOf(v.variantId)}
              disabled={!allowEmpty && Number(v.availableQty) <= 0 && !v.onOrder}
              onAdd={() => cart.add(v)}
            />
          ))}
        </div>
      )}
      {list.hasNextPage && (
        <Button variant="outline" className="self-center" loading={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
          {t('pos.more')}
        </Button>
      )}
    </section>
  );
}
