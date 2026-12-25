import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Callout } from '@/components/Callout';
import { ErrorState } from '@/components/ErrorState';
import { PageHeader } from '@/components/PageHeader';
import { PageSkeleton } from '@/components/PageSkeleton';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { api, ApiError } from '@/lib/api';
import { useApiMutation } from '@/lib/mutation';
import type { OrderDetail } from '@/lib/types';
import { linesFromOrder, rejectedLines } from './cart';
import { CartPanel } from './CartPanel';
import { PosCatalog } from './PosCatalog';
import { PosLayout } from './PosLayout';
import { usePosCart } from './usePosCart';

// Murojaatga omborda yo'q tovar ham qo'shiladi — sotuvchi keltirib beradi
const SOFT = ['OUT_OF_STOCK'];

/** Murojaat rejimi: mijoz va matn qat'iy, mavjud tovarlar oldindan yuklanadi; saqlash — PUT /admin/orders/{id}/items */
export function RequestPos({ orderId }: { orderId: string }) {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const { data: order, error, refetch } = useQuery({ queryKey: ['order', orderId], queryFn: () => api<OrderDetail>(`/admin/orders/${orderId}`) });
  const cart = usePosCart(order?.customerId ?? null, { soft: SOFT });
  const [rejected, setRejected] = useState<Record<string, string>>({});
  const loaded = useRef(false);
  const { setLines } = cart;

  useEffect(() => {
    if (!order || loaded.current) return;
    loaded.current = true;
    setLines(linesFromOrder(order));
  }, [order, setLines]);

  const save = useApiMutation(
    () => api(`/admin/orders/${orderId}/items`, { method: 'PUT', body: { items: cart.payload, expectedVersion: order?.version } }),
    {
      invalidate: [['order', orderId], ['orders']],
      success: t('request.saved', { number: order?.number ?? '' }),
      onSuccess: () => navigate(`/orders/${orderId}`),
      silentCodes: ['INVALID_ITEMS'],
    },
  );

  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!order) return <PageSkeleton />;
  const editable = order.status === 'NEW' && !!order.requestText;
  const back = { to: `/orders/${orderId}`, label: t('pos.back') };

  const submit = () => {
    setRejected({});
    save.mutate(undefined, { onError: (e) => e instanceof ApiError && setRejected(rejectedLines(e, t, locale)) });
  };

  const top = (
    <>
      <PageHeader title={t('pos.requestTitle', { number: order.number })} back={back} className="mb-0" />
      <div className="rounded-xl bg-muted/50 p-3">
        <p className="text-xs font-medium text-muted-foreground">{t('pos.requestText')}</p>
        <p className="text-sm break-words whitespace-pre-line">{order.requestText}</p>
      </div>
      {!editable && <Callout tone="warning">{t('pos.notEditable')}</Callout>}
    </>
  );
  const customer = order.customer;
  const header = (
    <div className="min-w-0">
      <p className="truncate text-sm font-medium">{customer.fullName || customer.phone}</p>
      <p className="truncate text-xs text-muted-foreground">
        {customer.phone}
        {customer.customerProfile?.priceGroup && ` · ${t('pos.priceGroup', { name: customer.customerProfile.priceGroup.name })}`}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{t('pos.requestHint')}</p>
    </div>
  );
  const footer = (
    <Button size="lg" loading={save.isPending} disabled={!editable || cart.rows.length === 0 || cart.blocked || cart.pricing} onClick={submit}>
      {t('pos.save')}
    </Button>
  );
  return (
    <PosLayout
      top={top}
      cart={cart}
      catalog={<PosCatalog cart={cart} customerId={order.customerId} allowEmpty />}
      panel={<CartPanel cart={cart} header={header} footer={footer} errors={rejected} />}
    />
  );
}
