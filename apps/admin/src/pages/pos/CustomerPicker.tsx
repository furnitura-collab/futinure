import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { IconButton } from '@/components/IconButton';
import { X } from '@/components/icons';
import { SearchInput } from '@/components/SearchInput';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useDebounced } from '@/lib/hooks';
import type { PosCustomer } from './types';

const who = (c: PosCustomer) => c.fullName || c.companyName || c.phone;

/** Mijoz tanlash (ism, kompaniya, telefon). Tanlangach — ism, telefon va narx guruhi */
export function CustomerPicker({ value, onChange, error }: { value: PosCustomer | null; onChange: (c: PosCustomer | null) => void; error?: string | null }) {
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const query = useDebounced(q.trim());
  const { data = [], isFetching } = useQuery({
    queryKey: ['pos-customers', query],
    queryFn: () => api<PosCustomer[]>('/admin/pos/customers', { query: { q: query } }),
    enabled: !value && query.length >= 2,
  });

  if (value) {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{who(value)}</p>
          <p className="truncate text-xs text-muted-foreground">
            {value.phone}
            {value.priceGroup && ` · ${t('pos.priceGroup', { name: value.priceGroup.name })}`}
          </p>
        </div>
        <IconButton icon={X} label={t('pos.changeCustomer')} onClick={() => onChange(null)} />
      </div>
    );
  }
  return (
    <div className="grid gap-1.5">
      <SearchInput className="sm:w-full" placeholder={t('pos.customerSearch')} value={q} onChange={setQ} loading={isFetching} />
      {error && <p className="text-xs text-destructive">{error}</p>}
      {query.length >= 2 && !isFetching && data.length === 0 && <p className="px-1 text-xs text-muted-foreground">{t('pos.customerNotFound')}</p>}
      {data.length > 0 && (
        <ul role="listbox" aria-label={t('pos.customer')} className="max-h-56 divide-y overflow-y-auto rounded-lg border bg-card">
          {data.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => {
                  onChange(c);
                  setQ('');
                }}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm outline-none hover:bg-accent focus-visible:bg-accent"
              >
                <span className="min-w-0 flex-1 truncate">{who(c)}</span>
                <span className="shrink-0 text-xs text-muted-foreground tabular">{c.phone}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
