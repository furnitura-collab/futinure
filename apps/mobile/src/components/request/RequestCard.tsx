import { router } from 'expo-router';
import { View } from 'react-native';
import { formatDate } from '@mebel/shared';
import { Badge, Card, CountBadge, Row, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { STATUS_TONE } from '@/lib/catalog';
import type { OrderListItem } from '@/lib/types';
import { space } from '@/theme';

/** "Murojaatlar" ro'yxati: yozilgan matn, raqam/sana, holat va o'qilmagan xabarlar soni */
export function RequestCard({ o }: { o: OrderListItem }) {
  const { t, status } = useI18n();
  return (
    <Card
      onPress={() => router.push({ pathname: '/order/[id]', params: { id: o.id } })}
      accessibilityLabel={`${o.number}, ${status(o.status)}`}
      style={{ gap: space(2.5), padding: space(3.5) }}
    >
      <Row between gap={space(3)} style={{ alignItems: 'flex-start' }}>
        <Text bold numberOfLines={2} style={{ flex: 1 }}>{o.requestText}</Text>
        {o.unreadMessages > 0 && (
          <View accessibilityLabel={t('actMessageTitle', { n: o.unreadMessages })}>
            <CountBadge count={o.unreadMessages} />
          </View>
        )}
      </Row>
      <Row between gap={space(3)}>
        <Text v="caption" numberOfLines={1} style={{ flex: 1 }}>{`${o.number} · ${formatDate(o.createdAt)}`}</Text>
        <Badge label={status(o.status)} tone={STATUS_TONE[o.status]} dot />
      </Row>
    </Card>
  );
}
