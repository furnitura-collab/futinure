import { useState } from 'react';
import { Callout } from '@/components/Callout';
import { FormDialog } from '@/components/FormDialog';
import { IconButton } from '@/components/IconButton';
import { Trash } from '@/components/icons';
import { VariantPicker } from '@/components/VariantPicker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/i18n';
import { api, ApiError } from '@/lib/api';
import { useApiMutation } from '@/lib/mutation';
import { useValidation } from '@/lib/validation';
import type { OrderDetail } from '@/lib/types';
import { draftFromOrder, draftFromPicked, lineIssues, qtyValue, rowError, type DraftRow } from './itemsDraft';

/**
 * Yozma murojaatga tovarlar: katalogdan qidirib qo'shish, miqdor, o'chirish. Butun ro'yxat bir so'rovda almashtiriladi,
 * narx — mijozning joriy narxi. Saqlangach shartlar tozalanadi (qabul qilishda qayta belgilanadi).
 */
export function ItemsEditorDialog({ order, onClose }: { order: OrderDetail; onClose: () => void }) {
  const { t, label, locale, errorText } = useI18n();
  const [rows, setRows] = useState<DraftRow[]>(() => draftFromOrder(order));
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<string | null>(null);

  const save = useApiMutation(
    () =>
      api(`/admin/orders/${order.id}/items`, {
        method: 'PUT',
        body: {
          items: rows.map((r) => ({
            variantId: r.variantId,
            qty: qtyValue(r.qty),
          })),
          expectedVersion: order.version,
        },
      }),
    {
      invalidate: [['order', order.id], ['orders']],
      success: t('request.saved', { number: order.number }),
      onSuccess: onClose,
      silentCodes: ['INVALID_ITEMS'],
    },
  );

  const setQty = (id: string, qty: string) => {
    setRows((rs) => rs.map((r) => (r.variantId === id ? { ...r, qty } : r)));
    setIssues(({ [id]: _, ...rest }) => rest);
  };
  const remove = (id: string) => setRows((rs) => rs.filter((r) => r.variantId !== id));

  const v = useValidation({
    items: rows.length === 0 && t('request.noItems'),
    ...Object.fromEntries(rows.map((r) => [r.variantId, rowError(r, t)])),
  });

  const submit = () => {
    setFailed(null);
    save.mutate(undefined, {
      onError: (e) => {
        if (!(e instanceof ApiError) || e.code !== 'INVALID_ITEMS') return;
        setIssues(lineIssues(e, t, locale));
        setFailed(errorText(e));
      },
    });
  };

  return (
    <FormDialog
      onClose={onClose}
      onSubmit={() => v.submit(submit)}
      size="lg"
      title={t('request.editTitle', { number: order.number })}
      description={t('request.editHint')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={save.isPending}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        {order.requestText && <p className="rounded-lg bg-muted/50 p-3 text-sm whitespace-pre-line">{order.requestText}</p>}
        <VariantPicker allowEmpty exclude={rows.map((r) => r.variantId)} onPick={(p) => setRows((rs) => [...rs, draftFromPicked(p)])} />

        {failed && <Callout tone="destructive">{failed}</Callout>}
        {v.error('items') && <p className="text-xs text-destructive">{v.error('items')}</p>}

        {rows.length > 0 && (
          <ul className="divide-y rounded-lg border">
            {rows.map((r) => {
              const error = v.error(r.variantId) || issues[r.variantId] || null;
              const hint = [
                r.minQty && Number(r.minQty) > 0 && t('request.minHint', { min: r.minQty }),
                r.qtyStep && Number(r.qtyStep) > 0 && t('request.stepHint', { step: r.qtyStep }),
              ]
                .filter(Boolean)
                .join(' · ');
              const noteId = `qty-note-${r.variantId}`;
              return (
                <li key={r.variantId} className="grid gap-1 px-3 py-2">
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{r.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">{r.sku}</p>
                    </div>
                    <Input
                      className="w-24 text-right tabular"
                      inputMode="decimal"
                      aria-label={t('request.qtyOf', { name: r.name })}
                      aria-invalid={error ? true : undefined}
                      aria-describedby={error || hint ? noteId : undefined}
                      value={r.qty}
                      onChange={(e) => setQty(r.variantId, e.target.value)}
                    />
                    <span className="w-10 shrink-0 text-xs text-muted-foreground">{label('unit', r.unit)}</span>
                    <IconButton icon={Trash} label={t('request.removeItem')} variant="ghost-destructive" onClick={() => remove(r.variantId)} />
                  </div>
                  {(error || hint) && (
                    <p id={noteId} className={error ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}>
                      {error || hint}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </FormDialog>
  );
}
