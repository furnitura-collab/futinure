import { fileUrl } from '@/lib/api';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { lineName } from './cart';
import type { PosVariant } from './types';

/** Katalog plitkasi: bosilsa savatga qo'shiladi (yana bosilsa — bir qadam ko'payadi) */
export function VariantTile({ v, inCart, disabled, onAdd }: { v: PosVariant; inCart?: string; disabled: boolean; onAdd: () => void }) {
  const { t, money, label, locale } = useI18n();
  const name = lineName(v, locale);
  const empty = Number(v.availableQty) <= 0;
  const stock = empty ? (v.onOrder ? t('pos.onOrder') : t('pos.outOfStock')) : t('pos.available', { qty: v.availableQty, unit: label('unit', v.unit) });
  const tone = empty ? (v.onOrder ? 'text-info' : 'text-destructive') : v.stockLevel === 'LOW' ? 'text-warning' : 'text-success';
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onAdd}
      aria-label={t('pos.addOf', { name })}
      title={name}
      className={cn(
        'relative flex min-w-0 flex-col gap-1.5 rounded-xl bg-card p-2.5 text-left ring-1 ring-border transition-[box-shadow,transform] duration-150 outline-none hover:ring-primary/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50',
        inCart && 'ring-2 ring-primary',
      )}
    >
      <div className="flex items-start gap-2.5">
        {v.imageUrl ? (
          <img src={fileUrl(v.imageUrl)} alt="" loading="lazy" className="size-11 shrink-0 rounded-lg object-cover ring-1 ring-border" />
        ) : (
          <div aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-medium text-muted-foreground/70">
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm leading-snug font-medium">{name}</p>
          <p className="truncate font-mono text-[11px] text-muted-foreground">{v.sku}</p>
        </div>
      </div>
      <div className="mt-auto flex items-end justify-between gap-2">
        <span className={cn('truncate text-xs', tone)}>{stock}</span>
        <span className="shrink-0 text-sm font-semibold tabular">{money(v.unitPrice)}</span>
      </div>
      {inCart && (
        <span
          aria-label={t('pos.inCart')}
          className="absolute -top-1.5 -right-1.5 min-w-5 rounded-full bg-primary px-1.5 text-center text-[11px] leading-5 font-semibold text-primary-foreground tabular"
        >
          {inCart}
        </span>
      )}
    </button>
  );
}
