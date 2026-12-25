import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FEEDBACK_STATUSES, type FeedbackStatus } from '@mebel/shared';
import { EmptyState } from '@/components/EmptyState';
import { ErrorState } from '@/components/ErrorState';
import { PageHeader } from '@/components/PageHeader';
import { Pagination } from '@/components/Pagination';
import { ResponsiveTabs } from '@/components/ResponsiveTabs';
import { ChatCircleText } from '@/components/icons';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useDebounced } from '@/lib/hooks';
import type { Paginated } from '@/lib/types';
import { cn } from '@/lib/utils';
import { EMPTY_FILTERS, FeedbackFilters, type FeedbackFilterValue } from './FeedbackFilters';
import { FeedbackItem } from './FeedbackItem';
import type { FeedbackRow } from './types';

type Tab = FeedbackStatus | 'ALL';

/** Taklif va murojaatlar: holat bo'yicha tablar (yangilari birinchi), qidiruv va tur filtri */
export function FeedbackPage() {
  const { t, label } = useI18n();
  const [tab, setTab] = useState<Tab>('NEW');
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<FeedbackFilterValue>(EMPTY_FILTERS);
  const q = useDebounced(filters.q.trim());
  const query = { status: tab === 'ALL' ? undefined : tab, type: filters.type || undefined, q: q.length >= 2 ? q : undefined };
  const filtered = !!(query.q || query.type);
  const { data, isPending, isFetching, error, refetch } = useQuery({
    queryKey: ['feedback', query, page],
    queryFn: () => api<Paginated<FeedbackRow>>('/admin/feedback', { query: { ...query, page, limit: 20 } }),
    placeholderData: keepPreviousData,
  });
  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  return (
    <div>
      <PageHeader title={t('feedback.title')} description={t('feedback.subtitle')} />
      <ResponsiveTabs
        className="mb-3"
        label={t('feedback.title')}
        value={tab}
        onChange={reset(setTab)}
        options={[...FEEDBACK_STATUSES.map((s) => ({ value: s as Tab, label: label('feedbackStatus', s) })), { value: 'ALL' as Tab, label: t('feedback.all') }]}
      />
      <FeedbackFilters value={filters} loading={isFetching} onChange={reset(setFilters)} />

      {isPending ? (
        <Card className="gap-0 divide-y py-0">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="space-y-2 px-4 py-3">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          ))}
        </Card>
      ) : error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={ChatCircleText}
          title={filtered ? t('feedback.emptyFiltered') : tab === 'NEW' ? t('feedback.emptyNew') : t('feedback.empty')}
          description={filtered ? t('feedback.emptyFilteredHint') : undefined}
        />
      ) : (
        <Card className={cn('gap-0 py-0 transition-opacity', isFetching && 'opacity-60')}>
          <ul className="divide-y">
            {data.items.map((f) => (
              <FeedbackItem key={f.id} item={f} />
            ))}
          </ul>
        </Card>
      )}

      {data && <Pagination className="mt-4" page={page} total={data.total} limit={data.limit} onPage={setPage} />}
    </div>
  );
}
