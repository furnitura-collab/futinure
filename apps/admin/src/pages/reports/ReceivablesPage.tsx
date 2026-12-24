import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { formatPhone } from '@mebel/shared';
import { DataTable, type Column } from '@/components/DataTable';
import { IconButton } from '@/components/IconButton';
import { PageHeader } from '@/components/PageHeader';
import { SearchInput } from '@/components/SearchInput';
import { StatCard } from '@/components/StatCard';
import { Download, SealCheck, SearchX } from '@/components/icons';
import { useI18n } from '@/i18n';
import { api, apiDownload } from '@/lib/api';
import type { Receivables } from '@/lib/types';

type Row = Receivables['customers'][number];

/** Debitorlik: kim qancha qarz (eng kattasi birinchi) */
export function ReceivablesPage() {
  const { t, money } = useI18n();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [exporting, setExporting] = useState(false);
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['receivables'],
    queryFn: () => api<Receivables>('/admin/reports/receivables'),
  });
  // Ro'yxat to'liq keladi (500 tagacha) — qidiruv joyida: ism, kompaniya yoki telefon raqamlari
  const needle = q.trim().toLowerCase();
  const digits = needle.replace(/\D/g, '');
  const rows = needle
    ? data?.customers.filter(
        (r) =>
          `${r.full_name ?? ''} ${r.company_name ?? ''}`.toLowerCase().includes(needle) || (digits.length >= 3 && r.phone.includes(digits)),
      )
    : data?.customers;
  const exportXlsx = () => {
    setExporting(true);
    void apiDownload('/admin/reports/receivables.xlsx', t('receivables.exportFile', { date: new Date().toISOString().slice(0, 10) })).finally(() =>
      setExporting(false),
    );
  };

  const columns: Column<Row>[] = [
    {
      id: 'customer',
      header: t('receivables.customer'),
      sortValue: (r) => r.company_name || r.full_name || r.phone,
      cell: (r) => (
        <div className="min-w-0 sm:min-w-40">
          <p className="font-medium">{r.company_name || r.full_name || '—'}</p>
          <p className="text-xs text-muted-foreground">{formatPhone(r.phone)}</p>
        </div>
      ),
    },
    {
      id: 'debt',
      header: t('receivables.debt'),
      align: 'right',
      sortValue: (r) => r.balance,
      cell: (r) => <span className="font-medium whitespace-nowrap tabular">{money(r.balance)}</span>,
    },
  ];

  return (
    <div>
      <PageHeader title={t('receivables.title')} description={t('receivables.subtitle')}>
        <IconButton icon={Download} variant="outline" size="icon" label={t('receivables.export')} loading={exporting} disabled={!data?.customers.length} onClick={exportXlsx} />
      </PageHeader>
      {/* Telefonda 2 tadan, raqamlar kichikroq — uzun summa kartaga sig'adi */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:gap-3">
        <StatCard label={t('receivables.total')} value={<span className="max-sm:text-base">{money(data?.totalReceivable ?? 0)}</span>} tone="warning" emphasize={!!data?.totalReceivable} loading={isPending} />
        <StatCard label={t('receivables.debtors')} value={data?.customers.length ?? 0} loading={isPending} />
      </div>
      {!!data?.customers.length && <SearchInput className="mb-3" value={q} onChange={setQ} placeholder={t('receivables.search')} />}
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.customer_id}
        loading={isPending}
        error={error}
        onRetry={() => void refetch()}
        onRowClick={(r) => navigate(`/customers/${r.customer_id}`)}
        empty={needle ? { icon: SearchX, title: t('receivables.notFound') } : { icon: SealCheck, title: t('receivables.empty') }}
      />
    </div>
  );
}
