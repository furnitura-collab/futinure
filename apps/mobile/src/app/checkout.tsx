import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { TotalRow } from '@/components/cart/TotalRow';
import { CheckoutSection } from '@/components/checkout/CheckoutSection';
import { DestinationSections, MissingHint } from '@/components/checkout/DestinationSections';
import { newIdempotencyKey } from '@/components/checkout/idempotency';
import { OrderReview, WhatNext } from '@/components/checkout/OrderReview';
import { useDestination } from '@/components/checkout/useDestination';
import { Button, Card, Input, Screen } from '@/components/ui';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useSite } from '@/lib/layout';
import { useApiMutation } from '@/lib/mutation';
import { space } from '@/theme';

export default function Checkout() {
  const { t } = useI18n();
  const cart = useCart();
  const d = useDestination();
  const [comment, setComment] = useState('');
  const idempotencyKey = useRef(newIdempotencyKey());
  const { site } = useSite();

  const loading = cart.isPending || d.loading;
  const count = cart.data?.count ?? 0;
  const total = cart.data?.itemsTotal ?? 0;

  const place = useApiMutation(
    () =>
      api<{ id: string }>('/orders', {
        headers: { 'Idempotency-Key': idempotencyKey.current },
        body: { ...d.payload(), comment: comment.trim() || undefined },
      }),
    {
      invalidate: [['cart'], ['orders'], ['buy-again']],
      success: t('orderPlaced'),
      onSuccess: (o) => router.replace({ pathname: '/order/[id]', params: { id: o.id } }),
    },
  );

  const submit = (
    <>
      {/* Saytda soni xulosa kartasida bor — bu yerda faqat "Jami" (takror yo'q) */}
      <TotalRow label={site ? t('total') : t('itemsCount', { n: count })} amount={total} />
      <Button
        title={t('placeOrder')}
        block
        disabled={loading || !d.ready}
        loading={place.isPending}
        onPress={() => place.mutate(undefined)}
      />
      <MissingHint d={d} />
    </>
  );
  // Telefonda soni va jami pastdagi panelda doim ko'rinadi — xulosa kartasida takrorlanmaydi
  const review = <OrderReview count={count} total={total} pickup={d.pickup} withItems={site} />;

  return (
    <Screen
      width="form"
      footer={site ? undefined : submit}
      // Saytda: o'ngda yopishgan xulosa, yuborish tugmasi va "keyin nima"
      aside={
        site ? (
          <>
            {review}
            <Card style={{ gap: space(3) }}>{submit}</Card>
            <WhatNext />
          </>
        ) : undefined
      }
      title={t('checkoutTitle')}
      crumbs={[{ label: t('tabCart'), href: '/cart' }]}
      contentStyle={{ gap: space(6) }}
    >
      <DestinationSections d={d} />

      <CheckoutSection n={5} title={t('stepComment')}>
        <Input value={comment} onChangeText={setComment} placeholder={t('commentPlaceholder')} multiline />
      </CheckoutSection>

      {!site && review}
      {!site && <WhatNext />}
    </Screen>
  );
}
