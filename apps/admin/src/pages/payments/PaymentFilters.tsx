import { PAYMENT_METHODS, type PaymentMethod } from '@mebel/shared';
import { FilterBar } from '@/components/FilterBar';
import { OptionSelect } from '@/components/OptionSelect';
import { SearchInput } from '@/components/SearchInput';
import { Toolbar } from '@/components/Toolbar';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/i18n';

export interface PaymentFilterValue {
  q: string;
  method: PaymentMethod | '';
  from: string;
  to: string;
}

export const EMPTY_FILTERS: PaymentFilterValue = { q: '', method: '', from: '', to: '' };

const isMethod = (v: string): v is PaymentMethod => (PAYMENT_METHODS as readonly string[]).includes(v);

/** To'lovlar filtri: qidiruv (mijoz, telefon, buyurtma raqami), usul, sana oralig'i. Telefonda — varaqda */
export function PaymentFilters({ value, onChange, loading }: { value: PaymentFilterValue; onChange: (v: PaymentFilterValue) => void; loading?: boolean }) {
  const { t, label } = useI18n();
  const set = <K extends keyof PaymentFilterValue>(k: K, v: PaymentFilterValue[K]) => onChange({ ...value, [k]: v });
  return (
    <Toolbar className="mb-3">
      <FilterBar
        search={<SearchInput value={value.q} onChange={(q) => set('q', q)} placeholder={t('payments.search')} loading={loading && !!value.q} />}
        onReset={() => onChange(EMPTY_FILTERS)}
        filters={[
          {
            id: 'method',
            label: t('common.method'),
            active: !!value.method,
            node: (
              <OptionSelect
                aria-label={t('common.method')}
                className="w-44"
                value={value.method}
                onValueChange={(v) => set('method', isMethod(v) ? v : '')}
                emptyLabel={t('payments.allMethods')}
                options={PAYMENT_METHODS.map((m) => ({ value: m, label: label('paymentMethod', m) }))}
              />
            ),
          },
          {
            id: 'dates',
            label: t('common.date'),
            active: !!(value.from || value.to),
            node: (
              <span className="flex items-center gap-1.5">
                <Input type="date" aria-label={t('common.from')} title={t('common.from')} className="w-38" value={value.from} max={value.to || undefined} onChange={(e) => set('from', e.target.value)} />
                <span className="text-muted-foreground">–</span>
                <Input type="date" aria-label={t('common.to')} title={t('common.to')} className="w-38" value={value.to} min={value.from || undefined} onChange={(e) => set('to', e.target.value)} />
              </span>
            ),
          },
        ]}
      />
    </Toolbar>
  );
}
