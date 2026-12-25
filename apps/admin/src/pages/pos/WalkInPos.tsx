import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { FormField } from '@/components/FormField';
import { OptionSelect } from '@/components/OptionSelect';
import { PageHeader } from '@/components/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/i18n';
import { api, ApiError } from '@/lib/api';
import { useApiMutation } from '@/lib/mutation';
import type { OrderDetail } from '@/lib/types';
import { newKey, rejectedLines } from './cart';
import { CartPanel } from './CartPanel';
import { CustomerPicker } from './CustomerPicker';
import { PosCatalog } from './PosCatalog';
import { PosLayout } from './PosLayout';
import type { PosCustomer, PosWarehouse } from './types';
import { usePosCart } from './usePosCart';

/** Joyida sotuv: mijoz + ombor tanlanadi, "Buyurtma yaratish" — olib ketish buyurtmasi (NEW), keyin odatdagi qabul/topshirish */
export function WalkInPos() {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState<PosCustomer | null>(null);
  const [warehouse, setWarehouse] = useState('');
  const [comment, setComment] = useState('');
  const [tried, setTried] = useState(false);
  const [rejected, setRejected] = useState<Record<string, string>>({});
  const cart = usePosCart(customer?.id ?? null);
  // Bitta "Buyurtma yaratish" urinishi — bitta kalit (tarmoq xatosida takror yuborish o'sha buyurtmani qaytaradi)
  const key = useRef(newKey());

  const { data: warehouses = [] } = useQuery({ queryKey: ['warehouses'], queryFn: () => api<PosWarehouse[]>('/warehouses'), staleTime: 5 * 60_000 });
  const warehouseId = warehouse || (warehouses.length === 1 ? (warehouses[0]?.id ?? '') : '');

  const create = useApiMutation(
    () =>
      api<OrderDetail>('/admin/pos/orders', {
        headers: { 'Idempotency-Key': key.current },
        body: { customerId: customer?.id, warehouseId, items: cart.payload, comment: comment.trim() || undefined },
      }),
    {
      invalidate: [['orders']],
      onSuccess: (o) => navigate(`/orders/${o.id}`),
      silentCodes: ['INVALID_ITEMS'],
    },
  );

  const submit = () => {
    setTried(true);
    if (!customer || !warehouseId) return;
    setRejected({});
    create.mutate(undefined, {
      onError: (e) => {
        // Rad etildi — keyingi urinish yangi buyurtma (yangi kalit)
        if (e instanceof ApiError && e.status < 500) key.current = newKey();
        if (e instanceof ApiError) setRejected(rejectedLines(e, t, locale));
      },
    });
  };

  const header = (
    <>
      <div className="grid gap-1.5">
        <span className="text-sm font-medium">{t('pos.customer')}</span>
        <CustomerPicker value={customer} onChange={setCustomer} error={tried && !customer ? t('pos.customerRequired') : null} />
      </div>
      {!customer && <p className="-mt-1 text-xs text-muted-foreground">{t('pos.retailHint')}</p>}
      <FormField label={t('pos.warehouse')} required error={tried && !warehouseId ? t('pos.warehouseRequired') : null}>
        {(f) => (
          <OptionSelect {...f} value={warehouseId} onValueChange={setWarehouse} options={warehouses.map((w) => ({ value: w.id, label: w.name }))} placeholder={t('pos.warehouseRequired')} />
        )}
      </FormField>
      <FormField label={t('pos.comment')}>{(f) => <Input {...f} value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} />}</FormField>
    </>
  );
  const footer = (
    <>
      <p className="text-xs text-muted-foreground">{t('pos.walkInHint')}</p>
      <Button size="lg" loading={create.isPending} disabled={cart.rows.length === 0 || cart.blocked || cart.pricing} onClick={submit}>
        {t('pos.create')}
      </Button>
    </>
  );
  return (
    <PosLayout
      top={<PageHeader title={t('pos.title')} className="mb-0" />}
      cart={cart}
      catalog={<PosCatalog cart={cart} customerId={customer?.id ?? null} allowEmpty={false} />}
      panel={<CartPanel cart={cart} header={header} footer={footer} errors={rejected} />}
    />
  );
}
