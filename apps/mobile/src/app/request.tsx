import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { CheckoutSection } from '@/components/checkout/CheckoutSection';
import { DestinationSections, MissingHint } from '@/components/checkout/DestinationSections';
import { newIdempotencyKey } from '@/components/checkout/idempotency';
import { useDestination } from '@/components/checkout/useDestination';
import { Button, Input, Screen, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useApiMutation } from '@/lib/mutation';
import { space } from '@/theme';

const MIN = 3;
const MAX = 2000;

/** Yozma murojaat: katalogda topilmagan mahsulot matn bilan; sotuvchi chatda javob berib, tovarlarni qo'shadi */
export default function Request() {
  const { t } = useI18n();
  const d = useDestination();
  const [text, setText] = useState('');
  const [tried, setTried] = useState(false);
  const idempotencyKey = useRef(newIdempotencyKey());
  const short = text.trim().length < MIN;
  const textError = tried && short ? t('errMinChars', { n: MIN }) : null;

  const send = useApiMutation(
    () =>
      api<{ id: string }>('/orders/requests', {
        headers: { 'Idempotency-Key': idempotencyKey.current },
        body: { ...d.payload(), text: text.trim() },
      }),
    {
      invalidate: [['orders']],
      success: t('requestSent'),
      onSuccess: (o) => router.replace({ pathname: '/order/[id]', params: { id: o.id } }),
    },
  );

  const submit = () => {
    setTried(true);
    if (!short) send.mutate(undefined);
  };

  return (
    <Screen
      width="form"
      title={t('requestTitle')}
      crumbs={[{ label: t('tabCatalog'), href: '/catalog' }]}
      contentStyle={{ gap: space(6) }}
      footer={
        <>
          <Button title={t('requestSend')} block disabled={!d.ready} loading={send.isPending} onPress={submit} />
          <MissingHint d={d} />
        </>
      }
    >
      <Text muted>{t('requestSubtitle')}</Text>

      <CheckoutSection n={1} title={t('requestWhat')} required>
        <Input
          value={text}
          onChangeText={setText}
          placeholder={t('requestPlaceholder')}
          accessibilityLabel={t('requestWhat')}
          multiline
          autoFocus
          maxLength={MAX}
          error={textError}
        />
      </CheckoutSection>

      <DestinationSections d={d} start={2} />
    </Screen>
  );
}
