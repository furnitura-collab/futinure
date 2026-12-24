import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { OrderCard } from '@/components/order/OrderCard';
import { OrderRow } from '@/components/order/OrderRow';
import { RequestCard } from '@/components/request/RequestCard';
import { RequestCta } from '@/components/request/RequestCta';
import { Appear, Button, Chip, EmptyState, ErrorState, Row, Screen, Segmented, SkeletonList } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useSite } from '@/lib/layout';
import { usePaginated } from '@/lib/query';
import type { OrderListItem } from '@/lib/types';
import { space, useTheme } from '@/theme';

type Kind = 'orders' | 'requests';

export default function Orders() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { site } = useSite();
  const [kind, setKind] = useState<Kind>('orders');
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const requests = kind === 'requests';
  const q = usePaginated<OrderListItem>(['orders', 'list', kind, requests ? 'all' : tab], '/orders', {
    query: requests ? { kind: 'requests' } : { active: tab === 'active' },
  });
  const kinds = (
    <Segmented value={kind} onChange={setKind} options={[{ value: 'orders', label: t('tabOrders') }, { value: 'requests', label: t('kindRequests') }]} />
  );
  // Buyurtmalarda — Faol/Tarix; murojaatlarda — yangi murojaat yozish taklifi
  const sub = requests ? (
    <RequestCta />
  ) : (
    <Row gap={space(2)}>
      <Chip label={t('active')} active={tab === 'active'} onPress={() => setTab('active')} />
      <Chip label={t('history')} active={tab === 'history'} onPress={() => setTab('history')} />
    </Row>
  );

  const empty = requests ? (
    <EmptyState icon="chat-circle" title={t('noRequests')} hint={t('noRequestsHint')} />
  ) : (
    <EmptyState
      icon="receipt"
      title={tab === 'active' ? t('noActiveOrders') : t('noOrders')}
      hint={t('noOrdersHint')}
      action={<Button title={t('goToCatalog')} variant="outline" size="md" onPress={() => router.navigate('/catalog')} />}
    />
  );

  return (
    // Saytda Buyurtmalar/Murojaatlar — sahifa sarlavhasida, ro'yxat — jadval qatorlari
    <Screen scroll={false} title={t('tabOrders')} actions={<View style={{ width: 300 }}>{kinds}</View>}>
      {(insets) => (
        <FlatList
          data={q.items}
          keyExtractor={(o) => o.id}
          contentContainerStyle={{ ...insets.container, paddingTop: insets.top + space(site ? 6 : 4), paddingBottom: insets.bottom + space(6), gap: space(site ? 2 : 3) }}
          refreshControl={
            <RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => void q.refetch()} tintColor={colors.primary} colors={[colors.primary]} progressViewOffset={insets.top} />
          }
          onEndReached={q.loadMore}
          ListHeaderComponent={
            <View style={{ gap: space(3), marginBottom: space(1) }}>
              {insets.header ?? kinds}
              {sub}
            </View>
          }
          ListFooterComponent={insets.footer}
          ListEmptyComponent={q.isPending ? <SkeletonList count={4} /> : q.error ? <ErrorState error={q.error} onRetry={() => void q.refetch()} /> : empty}
          renderItem={({ item, index }) => (
            <Appear index={index}>{requests ? <RequestCard o={item} /> : site ? <OrderRow o={item} /> : <OrderCard o={item} />}</Appear>
          )}
        />
      )}
    </Screen>
  );
}
