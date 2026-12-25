import { useState, type ReactNode } from 'react';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { useMediaQuery } from '@/lib/hooks';
import type { PosCart } from './usePosCart';

/**
 * Kassa karkasi. lg+: chapda katalog, o'ngda yopishqoq savat.
 * Telefon/planshet: katalog to'liq ekran, pastda (tab bar ustida) savat qatori — bosilsa savat pastdan ochiladi.
 */
export function PosLayout({ top, catalog, cart, panel }: { top: ReactNode; catalog: ReactNode; cart: PosCart; panel: ReactNode }) {
  const { t, money } = useI18n();
  const wide = useMediaQuery('(min-width: 1024px)');
  const [open, setOpen] = useState(false);
  const count = cart.rows.length;
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <div className="grid min-w-0 gap-3 pb-16 lg:pb-0">
        {top}
        {catalog}
      </div>
      {wide ? (
        <aside className="sticky top-[4.5rem] flex max-h-[calc(100dvh-5.5rem)] flex-col overflow-hidden rounded-xl bg-card ring-1 ring-border">
          <h2 className="border-b px-4 py-3 text-sm font-semibold">{t('pos.cart')}</h2>
          {panel}
        </aside>
      ) : (
        <>
          <div className="fixed inset-x-0 bottom-[calc(var(--tabbar)+var(--safe-bottom))] z-20 px-3 pb-2 [body:has(:is(input:not([type=checkbox],[type=radio]),textarea):focus)_&]:bottom-0">
            <Button className="h-12 w-full justify-between rounded-xl text-base shadow-lg" onClick={() => setOpen(true)} aria-label={t('pos.openCart')}>
              <span>{t('pos.linesCount', { count })}</span>
              <span className="tabular">{money(cart.total)}</span>
            </Button>
          </div>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetContent side="bottom" className="flex h-[88dvh] flex-col gap-0 rounded-t-2xl p-0 pb-[var(--safe-bottom)]">
              <SheetTitle className="border-b px-4 pt-4 pb-3 text-sm">{t('pos.cart')}</SheetTitle>
              {panel}
            </SheetContent>
          </Sheet>
        </>
      )}
    </div>
  );
}
