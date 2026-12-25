import type { ReactNode } from 'react';
import { useI18n } from '@/i18n';
import { CartLineRow } from './CartLineRow';
import type { PosCart } from './usePosCart';

/** O'ng panel (telefonda — pastdan ochiladigan oyna): mijoz/ombor (`header`), qatorlar, jami, amal (`footer`) */
export function CartPanel({
  cart,
  header,
  footer,
  errors,
}: {
  cart: PosCart;
  header?: ReactNode;
  footer: ReactNode;
  errors: Record<string, string>;
}) {
  const { t, money } = useI18n();
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {header && <div className="grid gap-3 border-b px-4 py-3">{header}</div>}
      <div className="min-h-0 flex-1 overflow-y-auto px-4">
        {cart.rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{t('pos.cartEmpty')}</p>
        ) : (
          <ul className="divide-y">
            {cart.rows.map((r) => (
              <CartLineRow key={r.variantId} row={r} cart={cart} error={errors[r.variantId]} />
            ))}
          </ul>
        )}
      </div>
      <div className="grid gap-3 border-t px-4 py-3">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-muted-foreground">{t('pos.total')}</span>
          <span className={cartTotalClass(cart.pricing)}>{money(cart.total)}</span>
        </div>
        {footer}
      </div>
    </div>
  );
}

const cartTotalClass = (pricing: boolean) => `text-xl font-semibold tabular transition-opacity ${pricing ? 'opacity-60' : ''}`;
