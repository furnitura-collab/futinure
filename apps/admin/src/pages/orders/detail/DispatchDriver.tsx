import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { formatPhone } from '@mebel/shared';
import { FormField } from '@/components/FormField';
import { OptionSelect } from '@/components/OptionSelect';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import type { Driver, OrderDetail } from '@/lib/types';

/**
 * Yo'lga chiqarish (READY → OUT_FOR_DELIVERY) haydovchisiz bo'lmaydi. Haydovchi hali biriktirilmagan bo'lsa —
 * dialogning o'zida tanlanadi va o'tishdan oldin biriktiriladi (alohida "saqlash"siz).
 */
export function useDispatchDriver(order: OrderDetail, dispatch: boolean) {
  const need = dispatch && !order.delivery?.driverId;
  const { data: drivers } = useQuery({
    queryKey: ['drivers'],
    queryFn: () => api<Driver[]>('/admin/drivers'),
    staleTime: 60_000,
    enabled: need,
  });
  const [driverId, setDriverId] = useState('');
  const assign = async () => {
    if (need) await api(`/admin/orders/${order.id}/delivery`, { method: 'PUT', body: { driverId } });
  };
  return { need, drivers: drivers ?? [], driverId, setDriverId, assign };
}

export function DispatchDriverField({ state, error }: { state: ReturnType<typeof useDispatchDriver>; error?: string | null }) {
  const { t } = useI18n();
  if (!state.need) return null;
  return (
    <FormField label={t('delivery.driver')} error={error ?? undefined} required>
      {(f) => (
        <OptionSelect
          {...f}
          value={state.driverId}
          onValueChange={state.setDriverId}
          emptyLabel={t('delivery.pickDriver')}
          options={state.drivers.map((x) => ({
            value: x.id,
            label: `${x.fullName ?? formatPhone(x.phone)} · ${t('delivery.activeCount', { n: x._count.deliveries })}`,
          }))}
        />
      )}
    </FormField>
  );
}
