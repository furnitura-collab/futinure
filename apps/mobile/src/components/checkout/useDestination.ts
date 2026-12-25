import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { pickupSlots, slotOpen, type DeliveryType, type PaymentChoice } from '@mebel/shared';
import type { I18nKey } from '@/i18n';
import { api } from '@/lib/api';
import type { Address, Warehouse } from '@/lib/types';
import { isValidChoice } from './DateChoice';

/**
 * Qayerga/qayerdan + sana + to'lov tanlovi — rasmiylashtirish va yozma murojaatda bir xil.
 * Yetkazishda to'lov usuli majburiy (oldindan tanlanmaydi); olib ketishda — so'ralmaydi.
 */
export function useDestination() {
  const addresses = useQuery({ queryKey: ['addresses'], queryFn: () => api<Address[]>('/addresses') });
  const warehouses = useQuery({ queryKey: ['warehouses'], queryFn: () => api<Warehouse[]>('/warehouses'), staleTime: 10 * 60_000 });
  const [type, setType] = useState<DeliveryType>('PICKUP');
  const [addressId, setAddressId] = useState<string | null>(null);
  const [warehouseId, setWarehouseId] = useState<string | null>(null);
  const [date, setDate] = useState('');
  const [payment, setPayment] = useState<PaymentChoice | null>(null);
  const [slot, setSlot] = useState<string | null>(null);

  const pickup = type === 'PICKUP';
  const selectedAddress = addressId ?? addresses.data?.[0]?.id ?? null;
  const selectedWarehouse = warehouseId ?? warehouses.data?.[0]?.id ?? null;
  const loading = addresses.isPending || warehouses.isPending;
  const warehouse = warehouses.data?.find((w) => w.id === selectedWarehouse) ?? null;

  // Olib ketish vaqti: tanlangan kun va ombor ish vaqtidan; bugun o'tganlari o'chiq. Kun/ombor almashsa — eski tanlov tushadi
  const slots = pickup && date ? pickupSlots(warehouse?.workHours).map((value) => ({ value, open: slotOpen(value, date) })) : [];
  const selectedSlot = slot && slots.some((x) => x.value === slot && x.open) ? slot : null;

  // Yetkazishda nima yetishmayapti — tugma ostida bir jumla (omborlardan biri doim tanlangan)
  const missing: I18nKey | null = pickup ? null : !selectedAddress ? 'noAddressesHint' : !payment ? 'choosePayment' : null;
  const ready = !loading && (pickup ? !!selectedWarehouse : !missing) && isValidChoice(date);

  /** API tanasi: manzil/ombor, sana va (faqat yetkazishda) to'lov usuli */
  const payload = () => ({
    deliveryType: type,
    ...(pickup
      ? { warehouseId: selectedWarehouse, deliverySlot: (date && selectedSlot) || undefined }
      : { addressId: selectedAddress, paymentChoice: payment ?? undefined }),
    deliveryDate: date || undefined,
  });

  return {
    type,
    setType,
    pickup,
    addresses: addresses.data,
    warehouses: warehouses.data,
    loading,
    addressId: selectedAddress,
    setAddressId,
    warehouseId: selectedWarehouse,
    setWarehouseId,
    date,
    setDate,
    payment,
    setPayment,
    warehouse,
    slots,
    slot: selectedSlot,
    setSlot,
    missing,
    ready,
    payload,
  };
}

export type Destination = ReturnType<typeof useDestination>;
