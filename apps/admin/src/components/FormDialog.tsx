import type { ReactNode } from 'react';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

const SIZE = { md: 'sm:max-w-lg', lg: 'sm:max-w-3xl', xl: 'sm:max-w-5xl' } as const;

/**
 * Oyna faqat kerak bo'lganda chiziladi (`{open && <X />}`) — yopilganda ichki forma holati tozalanadi.
 * Sarlavha, aylantiriladigan tana va pastki tugmalar paneli.
 * onSubmit berilsa — tana va tugmalar <form> ichida: Enter yuboradi, asosiy tugma type="submit" bo'ladi.
 */
export function FormDialog({
  title,
  description,
  onClose,
  footer,
  size = 'md',
  className,
  onSubmit,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  size?: keyof typeof SIZE;
  className?: string;
  onSubmit?: () => void;
  children: ReactNode;
}) {
  const body = (
    <>
      <DialogBody>{children}</DialogBody>
      {footer && <DialogFooter>{footer}</DialogFooter>}
    </>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={cn(SIZE[size], className)} {...(description ? {} : { 'aria-describedby': undefined })}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {onSubmit ? (
          // display: contents — forma oyna tartibini (aylanadigan tana + pastki panel) buzmaydi
          <form
            className="contents"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              onSubmit();
            }}
          >
            {body}
          </form>
        ) : (
          body
        )}
      </DialogContent>
    </Dialog>
  );
}
