import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { FEEDBACK_TEXT_MAX, FEEDBACK_TEXT_MIN, FEEDBACK_TYPES, label, type FeedbackType, type Paginated } from '@mebel/shared';
import { Button, Card, Chip, Input, Row, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useApiMutation } from '@/lib/mutation';
import type { OrderListItem } from '@/lib/types';
import { space } from '@/theme';

/** Yangi murojaat: turi (chip), matn, ixtiyoriy buyurtma (oxirgi buyurtmalardan) */
export function FeedbackForm() {
  const { t, locale } = useI18n();
  const [type, setType] = useState<FeedbackType>('SUGGESTION');
  const [text, setText] = useState('');
  const [orderId, setOrderId] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const orders = useQuery({
    queryKey: ['orders', 'feedback-pick'],
    queryFn: () => api<Paginated<OrderListItem>>('/orders', { query: { limit: 10 } }),
  });
  const short = text.trim().length < FEEDBACK_TEXT_MIN;
  const send = useApiMutation(() => api('/feedback', { body: { type, text: text.trim(), ...(orderId && { orderId }) } }), {
    invalidate: [['feedback']],
    success: t('feedbackSent'),
    onSuccess: () => {
      setText('');
      setOrderId(null);
      setTried(false);
    },
  });
  const submit = () => {
    setTried(true);
    if (!short) send.mutate(undefined);
  };
  const recent = orders.data?.items ?? [];

  return (
    <Card style={{ gap: space(4) }}>
      <Text v="small" muted>{t('feedbackSubtitle')}</Text>
      <View style={{ gap: space(2) }}>
        <Text v="caption" bold>{t('feedbackType')}</Text>
        <Row gap={space(2)}>
          {FEEDBACK_TYPES.map((x) => (
            <Chip key={x} grow label={label('feedbackType', x, locale)} active={type === x} onPress={() => setType(x)} />
          ))}
        </Row>
      </View>
      <Input
        label={t('feedbackText')}
        value={text}
        onChangeText={setText}
        placeholder={t('feedbackPlaceholder')}
        multiline
        maxLength={FEEDBACK_TEXT_MAX}
        error={tried && short ? t('errMinChars', { n: FEEDBACK_TEXT_MIN }) : null}
      />
      {recent.length > 0 && (
        <View style={{ gap: space(2) }}>
          <Text v="caption" bold>{t('feedbackOrder')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2) }}>
            <Chip label={t('feedbackNoOrder')} active={!orderId} onPress={() => setOrderId(null)} />
            {recent.map((o) => (
              <Chip key={o.id} label={o.number} active={orderId === o.id} onPress={() => setOrderId(o.id)} />
            ))}
          </ScrollView>
        </View>
      )}
      <Button title={t('feedbackSend')} block loading={send.isPending} onPress={submit} />
    </Card>
  );
}
