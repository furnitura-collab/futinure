import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import type { FeedbackItem, Paginated } from '@mebel/shared';
import { FeedbackCard } from '@/components/feedback/FeedbackCard';
import { FeedbackForm } from '@/components/feedback/FeedbackForm';
import { EmptyState, ErrorState, Screen, SectionHeader, SkeletonList } from '@/components/ui';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { space } from '@/theme';

/** Taklif va murojaatlar: yuqorida yangi murojaat, pastda — yuborilganlar va xodim javobi */
export default function Feedback() {
  const { t } = useI18n();
  const q = useQuery({ queryKey: ['feedback'], queryFn: () => api<Paginated<FeedbackItem>>('/feedback', { query: { limit: 50 } }) });
  const items = q.data?.items ?? [];

  return (
    <Screen
      width="form"
      title={t('feedbackTitle')}
      crumbs={[{ label: t('tabProfile'), href: '/profile' }]}
      contentStyle={{ gap: space(6) }}
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
    >
      <FeedbackForm />
      <View style={{ gap: space(3) }}>
        <SectionHeader title={t('feedbackMine')} />
        {q.isPending ? (
          <SkeletonList count={2} />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState icon="chats-circle" title={t('feedbackEmpty')} hint={t('feedbackEmptyHint')} />
        ) : (
          items.map((f) => <FeedbackCard key={f.id} item={f} />)
        )}
      </View>
    </Screen>
  );
}
