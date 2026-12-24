import { PRODUCT_KINDS, UNITS, type ProductKind, type Unit } from '@mebel/shared';
import type { ReactNode } from 'react';
import { FormField, type FieldProps } from '@/components/FormField';
import { OptionSelect } from '@/components/OptionSelect';
import { SectionCard } from '@/components/SectionCard';
import { SwitchField } from '@/components/SwitchField';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '@/i18n';
import { flattenCategories, useBrands, useCategories } from '@/lib/catalog';
import { allowedQtys, hasBoardSize, hasThickness, type FormErrors, type ProductForm, type SetField } from './productForm';

const isKind = (v: string): v is ProductKind => (PRODUCT_KINDS as readonly string[]).includes(v);
const isUnit = (v: string): v is Unit => (UNITS as readonly string[]).includes(v);

type Props = { form: ProductForm; set: SetField; errors: FormErrors };
type TextKey = 'nameUz' | 'nameRu' | 'code' | 'minQty' | 'qtyStep' | 'weightKg' | 'volumeM3' | 'boardLengthMm' | 'boardWidthMm' | 'thicknessMm';

/** Xato matni maydon ostida (product.errors.*) */
function useFieldError(errors: FormErrors) {
  const { t } = useI18n();
  return (k: keyof ProductForm) => {
    const e = errors[k];
    return e ? t(`product.errors.${e.key}`, e.params) : null;
  };
}

/** Matn/son maydoni — label, majburiylik, izoh va xato bilan */
function TextField({ form, set, errors, name, label, hint, required, numeric }: Props & {
  name: TextKey;
  label: string;
  hint?: ReactNode;
  required?: boolean;
  numeric?: 'decimal' | 'numeric';
}) {
  const error = useFieldError(errors)(name);
  return (
    <FormField label={label} hint={hint} error={error} required={required}>
      {(f: FieldProps) => <Input {...f} inputMode={numeric} value={form[name]} onChange={(e) => set(name, e.target.value)} />}
    </FormField>
  );
}

export function BasicsCard(props: Props) {
  const { form, set, errors } = props;
  const { t } = useI18n();
  const error = useFieldError(errors);
  const categories = useCategories();
  const brands = useBrands();
  return (
    <SectionCard title={t('product.basics')} contentClassName="grid gap-4 sm:grid-cols-2">
      <TextField {...props} name="nameUz" label={t('product.nameUz')} required />
      <TextField {...props} name="nameRu" label={t('product.nameRu')} required />
      <FormField label={t('catalog.category')} error={error('categoryId')} required>
        {(f) => (
          <OptionSelect
            {...f}
            value={form.categoryId}
            onValueChange={(v) => set('categoryId', v)}
            placeholder={t('common.choose')}
            options={flattenCategories(categories.data ?? []).map((c) => ({ value: c.id, label: c.label }))}
          />
        )}
      </FormField>
      <FormField label={t('product.kind')} hint={t(`product.kindHints.${form.kind}`)}>
        {(f) => (
          <OptionSelect
            {...f}
            value={form.kind}
            onValueChange={(v) => isKind(v) && set('kind', v)}
            options={PRODUCT_KINDS.map((k) => ({ value: k, label: t(`product.kinds.${k}`) }))}
          />
        )}
      </FormField>
      <FormField label={t('product.brand')}>
        {(f) => (
          <OptionSelect
            {...f}
            value={form.brandId}
            onValueChange={(v) => set('brandId', v)}
            emptyLabel="—"
            options={(brands.data ?? []).map((b) => ({ value: b.id, label: b.name }))}
          />
        )}
      </FormField>
      <TextField {...props} name="code" label={t('product.code')} hint={t('product.codeHint')} />
    </SectionCard>
  );
}

export function SalesRulesCard(props: Props) {
  const { form, set } = props;
  const { t, label } = useI18n();
  const unit = label('unit', form.unit);
  const examples = allowedQtys(form);
  return (
    <SectionCard title={t('product.rules')}>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label={t('product.unit')} required>
          {(f) => (
            <OptionSelect
              {...f}
              value={form.unit}
              onValueChange={(v) => isUnit(v) && set('unit', v)}
              options={UNITS.map((u) => ({ value: u, label: label('unit', u) }))}
            />
          )}
        </FormField>
        <TextField {...props} name="minQty" label={t('product.minQty')} hint={t('product.minQtyHint')} numeric="decimal" required />
        <TextField
          {...props}
          name="qtyStep"
          label={t('product.qtyStep')}
          hint={examples ? t('product.qtyStepHint', { list: examples.join(', '), unit }) : undefined}
          numeric="decimal"
          required
        />
      </div>
      <SwitchField className="mt-4" checked={form.isActive} onCheckedChange={(v) => set('isActive', v)} label={t('product.isActive')} />
    </SectionCard>
  );
}

/** O'lcham va yuk: o'lchamlar turiga qarab; og'irlik/hajm — yetkazishda mashina yukini hisoblash uchun */
export function SizeCard(props: Props) {
  const { form } = props;
  const { t, label } = useI18n();
  const perUnit = t('product.perUnitHint', { unit: label('unit', form.unit) });
  return (
    <SectionCard title={t('product.size')} contentClassName="grid gap-4 sm:grid-cols-3">
      {hasBoardSize(form.kind) && (
        <>
          <TextField {...props} name="boardLengthMm" label={t('product.length')} numeric="numeric" required />
          <TextField {...props} name="boardWidthMm" label={t('product.width')} numeric="numeric" required />
        </>
      )}
      {hasThickness(form.kind) && <TextField {...props} name="thicknessMm" label={t('product.thickness')} numeric="decimal" />}
      <TextField {...props} name="weightKg" label={t('product.weight')} hint={perUnit} numeric="decimal" />
      <TextField {...props} name="volumeM3" label={t('product.volume')} hint={perUnit} numeric="decimal" />
    </SectionCard>
  );
}

export function DescriptionCard({ form, set }: Omit<Props, 'errors'>) {
  const { t } = useI18n();
  return (
    <SectionCard title={t('product.description')} contentClassName="grid gap-4">
      <FormField label={t('product.descUz')}>
        {(f) => <Textarea {...f} rows={4} value={form.descriptionUz} onChange={(e) => set('descriptionUz', e.target.value)} />}
      </FormField>
      <FormField label={t('product.descRu')}>
        {(f) => <Textarea {...f} rows={4} value={form.descriptionRu} onChange={(e) => set('descriptionRu', e.target.value)} />}
      </FormField>
    </SectionCard>
  );
}
