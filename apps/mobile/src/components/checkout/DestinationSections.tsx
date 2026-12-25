import { View } from 'react-native';
import { OptionCard } from '@/components/form/OptionCard';
import { Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { space } from '@/theme';
import { CheckoutSection } from './CheckoutSection';
import { DateChoice } from './DateChoice';
import { DestinationPicker } from './DestinationPicker';
import { PaymentChoicePicker, PickupPayNote } from './PaymentChoicePicker';
import { TimeSlotChoice } from './TimeSlotChoice';
import type { Destination } from './useDestination';

/** Usul → manzil/ombor → sana → to'lov: rasmiylashtirish va yozma murojaatda bir xil bloklar (start — birinchi raqam) */
export function DestinationSections({ d, start = 1 }: { d: Destination; start?: number }) {
  const { t } = useI18n();
  return (
    <>
      <CheckoutSection n={start} title={t('stepMethod')}>
        <View accessibilityRole="radiogroup" style={{ gap: space(2) }}>
          <OptionCard selected={d.pickup} onPress={() => d.setType('PICKUP')} title={t('pickup')} subtitle={t('pickupHint')} />
          <OptionCard selected={!d.pickup} onPress={() => d.setType('DELIVERY')} title={t('delivery')} subtitle={t('deliveryHint')} />
        </View>
      </CheckoutSection>

      <CheckoutSection n={start + 1} title={d.pickup ? t('stepWarehouse') : t('stepAddress')}>
        <DestinationPicker
          pickup={d.pickup}
          loading={d.loading}
          warehouses={d.warehouses}
          addresses={d.addresses}
          warehouseId={d.warehouseId}
          addressId={d.addressId}
          onWarehouse={d.setWarehouseId}
          onAddress={d.setAddressId}
        />
      </CheckoutSection>

      <CheckoutSection n={start + 2} title={t('stepDate')} hint={t('stepDateHint')}>
        <DateChoice value={d.date} onChange={d.setDate} />
        <TimeSlotChoice d={d} />
      </CheckoutSection>

      <CheckoutSection n={start + 3} title={t('stepPayment')} required={!d.pickup}>
        {d.pickup ? <PickupPayNote /> : <PaymentChoicePicker value={d.payment} onChange={d.setPayment} />}
      </CheckoutSection>
    </>
  );
}

/** Nega yuborib bo'lmaydi — tugma yonida bir jumla */
export function MissingHint({ d }: { d: Destination }) {
  const { t } = useI18n();
  return d.missing && !d.loading ? <Text v="caption" tone="warning" center>{t(d.missing)}</Text> : null;
}
