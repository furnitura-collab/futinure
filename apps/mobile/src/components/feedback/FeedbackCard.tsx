import { View } from 'react-native';
import { formatDateTime, label, type FeedbackItem, type FeedbackStatus } from '@mebel/shared';
import { Badge, Card, Row, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { space, useTheme, type Tone } from '@/theme';

const STATUS_TONE: Record<FeedbackStatus, Tone> = { NEW: 'info', IN_PROGRESS: 'warning', RESOLVED: 'success' };

/** Yuborilgan murojaat: turi va holati, matn, buyurtma, sana; xodim javobi — ajratilgan blokda */
export function FeedbackCard({ item: f }: { item: FeedbackItem }) {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  return (
    <Card style={{ gap: space(2) }}>
      <Row between gap={space(2)}>
        <Row gap={space(2)} style={{ flexShrink: 1, flexWrap: 'wrap' }}>
          <Text bold>{label('feedbackType', f.type, locale)}</Text>
          <Badge label={label('feedbackStatus', f.status, locale)} tone={STATUS_TONE[f.status]} />
        </Row>
        <Text v="caption">{formatDateTime(f.createdAt)}</Text>
      </Row>
      <Text v="small" numberOfLines={6}>{f.text}</Text>
      {f.order && <Text v="caption">{t('feedbackOrderLine', { number: f.order.number })}</Text>}
      {f.reply && (
        <View style={{ gap: 2, borderLeftWidth: 2, borderLeftColor: colors.primary, paddingLeft: space(3) }}>
          <Text v="caption" bold tone="primary">{t('feedbackReply')}</Text>
          <Text v="small">{f.reply}</Text>
        </View>
      )}
    </Card>
  );
}
