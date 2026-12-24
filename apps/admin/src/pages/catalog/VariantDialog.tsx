import { ATTRIBUTE_KEYS, attributeLabel, type Locale } from '@mebel/shared';
import { useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FormDialog } from '@/components/FormDialog';
import { FormField } from '@/components/FormField';
import { IconButton } from '@/components/IconButton';
import { MoneyInput } from '@/components/MoneyInput';
import { SwitchField } from '@/components/SwitchField';
import { Trash } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApiMutation } from '@/lib/mutation';
import { useValidation } from '@/lib/validation';
import type { AdminProduct, AdminVariant } from '@/lib/types';
import { AttributesEditor, GroupPricesEditor, PriceHistory, TiersEditor, type Pair, type Tier } from './VariantPricing';

/** Formada kalit o'rniga nomi ("color" → "Rang"); saqlashda nom kalitga qaytadi */
const attrsToPairs = (a: Record<string, string | number>, locale: Locale): Pair[] =>
  Object.entries(a).map(([key, value]) => ({ key: attributeLabel(key, locale), value: String(value) }));
const labelToKey = (name: string, locale: Locale) => ATTRIBUTE_KEYS.find((k) => attributeLabel(k, locale) === name) ?? name;
/** "16" → 16, "0190" (kod) matn bo'lib qoladi — backend Excel import bilan bir xil qoida */
const pairsToAttrs = (pairs: Pair[], locale: Locale) =>
  Object.fromEntries(
    pairs
      .filter((p) => p.key.trim() && p.value.trim())
      .map((p) => [
        labelToKey(p.key.trim(), locale),
        /^-?(0|[1-9]\d*)([.,]\d+)?$/.test(p.value.trim()) ? Number(p.value.replace(',', '.')) : p.value.trim(),
      ]),
  );

export function VariantDialog({ product, variant, onClose }: { product: AdminProduct; variant: AdminVariant | null; onClose: () => void }) {
  const { t, label, locale } = useI18n();
  const { can } = useAuth();
  const [sku, setSku] = useState(variant?.sku ?? '');
  const [pairs, setPairs] = useState<Pair[]>(() => (variant ? attrsToPairs(variant.attributes, locale) : [{ key: attributeLabel('color', locale), value: '' }]));
  const [basePrice, setBasePrice] = useState(variant?.basePrice ?? 0);
  const [lowStock, setLowStock] = useState(variant?.lowStockThreshold ?? '0');
  const [onOrder, setOnOrder] = useState(variant?.onOrder ?? false);
  const [leadTime, setLeadTime] = useState(variant?.leadTimeDays?.toString() ?? '');
  const [isActive, setIsActive] = useState(variant?.isActive ?? true);
  const [tiers, setTiers] = useState<Tier[]>(variant?.priceTiers ?? []);
  const [groupPrices, setGroupPrices] = useState<Record<string, number>>(() =>
    Object.fromEntries((variant?.groupPrices ?? []).map((g) => [g.priceGroupId, g.price])),
  );
  const [deleting, setDeleting] = useState(false);
  const unit = label('unit', product.unit);
  // Yangi variant: birinchi so'rov muvaffaqiyatli bo'lib keyingisi yiqilsa, qayta saqlash dublikat yaratmasin
  const createdId = useRef<string | null>(null);
  const v = useValidation({
    sku: !sku.trim() && t('common.errors.required'),
    basePrice: basePrice <= 0 && t('common.errors.positive'),
  });

  const save = useApiMutation(
    async () => {
      const body = {
        sku: sku.trim(),
        attributes: pairsToAttrs(pairs, locale),
        basePrice,
        lowStockThreshold: lowStock.replace(',', '.') || '0',
        onOrder,
        leadTimeDays: onOrder && leadTime ? Number(leadTime) : null,
        isActive,
      };
      const id = variant?.id ?? createdId.current;
      const saved = id
        ? await api<AdminVariant>(`/admin/variants/${id}`, { method: 'PATCH', body })
        : await api<AdminVariant>(`/admin/products/${product.id}/variants`, { body });
      createdId.current = saved.id;
      await api(`/admin/variants/${saved.id}/price-tiers`, {
        method: 'PUT',
        body: tiers.filter((x) => x.minQty && x.price > 0).map((x) => ({ minQty: x.minQty.replace(',', '.'), price: x.price })),
      });
      await api(`/admin/variants/${saved.id}/group-prices`, {
        method: 'PUT',
        body: Object.entries(groupPrices)
          .filter(([, price]) => price > 0)
          .map(([priceGroupId, price]) => ({ priceGroupId, price })),
      });
    },
    { invalidate: [['product', product.id], ['products'], ['price-history']], success: t('variant.saved'), onSuccess: onClose },
  );
  const remove = useApiMutation(() => api(`/admin/variants/${variant?.id}`, { method: 'DELETE' }), {
    invalidate: [['product', product.id], ['products']],
    success: t('variant.deleted'),
    onSuccess: onClose,
  });

  return (
    <FormDialog
      size="xl"
      onClose={onClose}
      onSubmit={() => v.submit(() => save.mutate(undefined))}
      title={variant ? t('variant.title', { sku: variant.sku }) : t('variant.newTitle')}
      footer={
        <>
          {variant && can('catalog.delete') && (
            <IconButton icon={Trash} variant="ghost-destructive" size="icon" className="max-sm:w-full sm:mr-auto" label={t('common.delete')} onClick={() => setDeleting(true)} />
          )}
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={save.isPending}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div className="grid content-start gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label={t('variant.sku')} error={v.error('sku')} required>
              {(f) => <Input {...f} value={sku} onChange={(e) => setSku(e.target.value)} />}
            </FormField>
            <FormField label={t('variant.basePrice', { unit })} error={v.error('basePrice')} required>
              {(f) => <MoneyInput {...f} value={basePrice} onChange={setBasePrice} />}
            </FormField>
            <FormField label={t('variant.lowStock')} hint={t('variant.lowStockHint')}>
              {(f) => <Input {...f} inputMode="decimal" value={lowStock} onChange={(e) => setLowStock(e.target.value)} />}
            </FormField>
          </div>
          <div className="grid gap-1">
            <SwitchField checked={isActive} onCheckedChange={setIsActive} label={t('variant.onSale')} />
            <SwitchField checked={onOrder} onCheckedChange={setOnOrder} label={t('variant.onOrder')} />
          </div>
          {onOrder && (
            <FormField label={t('variant.leadTime')} className="sm:max-w-[calc(50%-0.5rem)]">
              {(f) => <Input {...f} inputMode="numeric" value={leadTime} onChange={(e) => setLeadTime(e.target.value.replace(/\D/g, ''))} />}
            </FormField>
          )}
          <AttributesEditor pairs={pairs} onChange={setPairs} />
        </div>

        <div className="grid content-start gap-4">
          <TiersEditor tiers={tiers} unit={unit} onChange={setTiers} />
          <GroupPricesEditor value={groupPrices} onChange={setGroupPrices} />
          {variant && <PriceHistory variantId={variant.id} />}
        </div>
      </div>

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t('variant.deleteTitle')}
        description={t('variant.deleteText')}
        confirmLabel={t('common.delete')}
        destructive
        loading={remove.isPending}
        onConfirm={() => remove.mutate(undefined)}
      />
    </FormDialog>
  );
}
