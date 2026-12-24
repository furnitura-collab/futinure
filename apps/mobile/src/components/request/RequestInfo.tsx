import { View } from 'react-native';
import { formatDate } from '@mebel/shared';
import { Badge, Card, Row, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { STATUS_TONE } from '@/lib/catalog';
import type { OrderDetail } from '@/lib/types';
import { space, useTheme } from '@/theme';

/** Tovarsiz yozma murojaat: holat, yozilgan matn va "sotuvchi chatda javob beradi" */
export function RequestInfo({ o }: { o: OrderDetail }) {
  const { t, status } = useI18n();
  const { colors } = useTheme();
  const open = o.status !== 'CANCELLED';
  return (
    <Card style={{ gap: space(3) }}>
      <Row between gap={space(3)}>
        <Text v="small" muted style={{ flex: 1 }}>{`${t('requestYour')} · ${formatDate(o.createdAt)}`}</Text>
        <Badge label={status(o.status)} tone={STATUS_TONE[o.status]} dot />
      </Row>
      <Text>{o.requestText}</Text>
      {open ? (
        <View style={{ paddingTop: space(3), borderTopWidth: 1, borderTopColor: colors.border }}>
          <Text v="small" muted>{t('requestChatHint')}</Text>
        </View>
      ) : o.cancelReason ? (
        <Text v="small" tone="destructive">{o.cancelReason}</Text>
      ) : null}
    </Card>
  );
}
