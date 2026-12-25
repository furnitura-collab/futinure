import { IconButton } from '@/components/IconButton';
import { Minus, Plus, Trash } from '@/components/icons';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/i18n';
import { allowsFraction, canDecrease, lineName } from './cart';
import type { PosCart } from './usePosCart';
import type { CartRow } from './usePosCart';

/** Savat qatori: nom, miqdor (+/- va qo'lda), qator jami, xato/ogohlantirish */
export function CartLineRow({ row: r, cart, error }: { row: CartRow; cart: PosCart; error?: string }) {
  const { t, money, label, locale } = useI18n();
  const name = lineName(r, locale);
  const note = error || r.problem || r.warning;
  const noteId = `pos-note-${r.variantId}`;
  const unitPrice = r.quoted?.unitPrice ?? r.unitPrice;
  return (
    <li className="grid gap-1.5 py-2.5">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-sm leading-snug font-medium">{name}</p>
          <p className="truncate text-xs text-muted-foreground">
            <span className="font-mono">{r.sku}</span>
            {unitPrice !== undefined && ` · ${money(unitPrice)} / ${label('unit', r.unit)}`}
          </p>
        </div>
        <IconButton icon={Trash} label={t('pos.remove')} variant="ghost-destructive" onClick={() => cart.remove(r.variantId)} />
      </div>
      <div className="flex items-center gap-1.5">
        <IconButton icon={Minus} label={t('pos.decrease')} variant="outline" disabled={!canDecrease(r)} onClick={() => cart.step(r.variantId, -1)} />
        <Input
          className="h-8 w-20 text-center tabular pointer-coarse:h-10"
          inputMode={allowsFraction(r) ? 'decimal' : 'numeric'}
          aria-label={t('request.qtyOf', { name })}
          aria-invalid={error || r.problem ? true : undefined}
          aria-describedby={note ? noteId : undefined}
          value={r.qty}
          onChange={(e) => cart.setQty(r.variantId, e.target.value)}
        />
        <IconButton icon={Plus} label={t('pos.increase')} variant="outline" onClick={() => cart.step(r.variantId, 1)} />
        <span className="text-xs text-muted-foreground">{label('unit', r.unit)}</span>
        <span className="ml-auto text-sm font-semibold tabular">{money(r.lineTotal)}</span>
      </div>
      {note && (
        <p id={noteId} className={error || r.problem ? 'text-xs text-destructive' : 'text-xs text-warning'}>
          {note}
        </p>
      )}
    </li>
  );
}
