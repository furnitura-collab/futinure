import { useState } from 'react';
import { createPortal } from 'react-dom';
import { CUSTOMER_TYPES, formatDateTime, PAYMENT_METHODS, type CustomerType, type PaymentMethod } from '@mebel/shared';
import { ChipGroup } from '@/components/ChipGroup';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FormField, RequiredMark } from '@/components/FormField';
import { OptionSelect } from '@/components/OptionSelect';
import { SectionCard } from '@/components/SectionCard';
import { SwitchField } from '@/components/SwitchField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LOCALE_NAMES, useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { usePriceGroups } from '@/lib/catalog';
import { useApiMutation } from '@/lib/mutation';
import { useValidation } from '@/lib/validation';
import type { CustomerDetail } from '@/lib/types';
import { cn } from '@/lib/utils';

const isCustomerType = (v: string): v is CustomerType => (CUSTOMER_TYPES as readonly string[]).includes(v);

export function ProfileCard({ customer: c }: { customer: CustomerDetail }) {
  const { t, label } = useI18n();
  const groups = usePriceGroups();
  const p = c.customerProfile;
  const [fullName, setFullName] = useState(c.fullName ?? '');
  const [type, setType] = useState<CustomerType>(p?.type ?? 'INDIVIDUAL');
  const [companyName, setCompanyName] = useState(p?.companyName ?? '');
  const [inn, setInn] = useState(p?.inn ?? '');
  const [priceGroupId, setPriceGroupId] = useState(p?.priceGroupId ?? '');
  const [methods, setMethods] = useState<PaymentMethod[]>(p?.allowedPaymentMethods ?? ['CASH']);
  const [isActive, setIsActive] = useState(c.isActive);
  const [confirmBlock, setConfirmBlock] = useState(false);

  const body = {
    fullName: fullName.trim() || undefined,
    type,
    companyName: companyName.trim() || null,
    inn: inn.trim() || null,
    priceGroupId: priceGroupId || null,
    allowedPaymentMethods: methods,
    isActive,
  };
  // Boshlang'ich holat bilan solishtiriladi — o'zgarish bo'lmasa saqlash tugmasi o'chiq
  const [initial] = useState(() => JSON.stringify(body));
  const dirty = JSON.stringify(body) !== initial;
  const save = useApiMutation(() => api(`/admin/customers/${c.id}`, { method: 'PATCH', body }), {
    invalidate: [['customer', c.id], ['customers']],
    success: t('common.saved'),
  });
  const v = useValidation({
    inn: type === 'COMPANY' && inn !== '' && inn.length !== 9 && t('customer.innFormat'),
    methods: !methods.length && t('common.errors.required'),
  });
  // O'zgarish bo'lmasa saqlanadigan narsa yo'q — tugma o'chiq; xato bo'lsa bosilganda ko'rsatiladi
  const saveProps = { loading: save.isPending, disabled: !dirty, onClick: () => v.submit(() => save.mutate(undefined)) };

  return (
    <SectionCard title={t('customer.profile')} className="self-start" contentClassName="grid gap-3">
      <p className="text-xs text-muted-foreground">
        {LOCALE_NAMES[c.locale]} · {t('common.since', { date: formatDateTime(c.createdAt) })}
      </p>
      <FormField label={t('customer.fullName')}>{(f) => <Input {...f} value={fullName} onChange={(e) => setFullName(e.target.value)} />}</FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label={t('customer.type')}>
          {(f) => (
            <OptionSelect
              {...f}
              value={type}
              onValueChange={(v) => isCustomerType(v) && setType(v)}
              options={CUSTOMER_TYPES.map((ct) => ({ value: ct, label: label('customerType', ct) }))}
            />
          )}
        </FormField>
        <FormField label={t('customer.priceGroup')}>
          {(f) => (
            <OptionSelect
              {...f}
              value={priceGroupId}
              onValueChange={setPriceGroupId}
              emptyLabel={t('customer.retail')}
              options={(groups.data ?? []).map((g) => ({ value: g.id, label: g.name }))}
            />
          )}
        </FormField>
      </div>
      {type === 'COMPANY' && (
        <div className="grid grid-cols-2 gap-3">
          <FormField label={t('customer.companyName')}>{(f) => <Input {...f} value={companyName} onChange={(e) => setCompanyName(e.target.value)} />}</FormField>
          <FormField label={t('customer.inn')} hint={t('customer.innFormat')} error={v.error('inn')}>
            {(f) => <Input {...f} inputMode="numeric" maxLength={9} value={inn} onChange={(e) => setInn(e.target.value.replace(/\D/g, ''))} />}
          </FormField>
        </div>
      )}
      <div className="grid gap-1.5">
        <Label className="gap-0.5">
          {t('customer.allowedMethods')}
          <RequiredMark title={t('common.required')} />
        </Label>
        <ChipGroup
          label={t('customer.allowedMethods')}
          value={methods}
          onChange={setMethods}
          options={PAYMENT_METHODS.map((m) => ({ value: m, label: label('paymentMethod', m) }))}
        />
        {v.error('methods') && <p className="text-xs text-destructive">{v.error('methods')}</p>}
      </div>
      {/* Yorliq holatga qarab o'zgarmaydi: yoqilgan — bloklangan. Bloklashdan oldin tasdiqlash */}
      <SwitchField checked={!isActive} onCheckedChange={(blocked) => (blocked ? setConfirmBlock(true) : setIsActive(true))} label={t('customer.blocked')} />
      <ConfirmDialog
        open={confirmBlock}
        onOpenChange={setConfirmBlock}
        title={t('customer.blockTitle')}
        description={t('customer.blockText')}
        confirmLabel={t('customer.block')}
        destructive
        onConfirm={() => {
          setIsActive(false);
          setConfirmBlock(false);
        }}
      />
      {/* < lg: o'zgarish bo'lsa tugma pastki yopishgan panelga ko'chadi — forma qayerda bo'lsa ham bir bosishda saqlanadi */}
      <Button className={cn('w-full', dirty && 'max-lg:hidden')} {...saveProps}>
        {t('common.save')}
      </Button>
      {dirty &&
        createPortal(
          <div className="glass fixed inset-x-0 bottom-[calc(var(--tabbar)+var(--safe-bottom))] z-20 animate-fade-up border-t px-3 py-2 sm:px-5 lg:hidden">
            <Button className="h-11 w-full" {...saveProps}>
              {t('common.save')}
            </Button>
          </div>,
          document.body,
        )}
      {/* Panel sahifa oxirini yopmasin */}
      {dirty && <div aria-hidden className="h-12 lg:hidden" />}
    </SectionCard>
  );
}
