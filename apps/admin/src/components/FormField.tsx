import { useId, type ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

export interface FieldProps {
  id: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  'aria-required'?: boolean;
}

/** Label + maydon + yordamchi/xato matni. Maydonga id va aria-* render-prop orqali beriladi. required — label yonida "*" */
export function FormField({
  label,
  hint,
  error,
  required,
  className,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  required?: boolean;
  className?: string;
  children: (field: FieldProps) => ReactNode;
}) {
  const { t } = useI18n();
  const id = useId();
  const noteId = `${id}-note`;
  const note = error || hint;
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <Label htmlFor={id} className="gap-0.5">
        {label}
        {required && <RequiredMark title={t('common.required')} />}
      </Label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': note ? noteId : undefined,
        'aria-required': required || undefined,
      })}
      {note && (
        <p id={noteId} className={cn('text-xs', error ? 'text-destructive' : 'text-muted-foreground')}>
          {note}
        </p>
      )}
    </div>
  );
}

/** Majburiy maydon belgisi — ekran o'quvchiga "majburiy" deb o'qiladi */
export function RequiredMark({ title }: { title: string }) {
  return (
    <span className="text-destructive" title={title}>
      <span aria-hidden>*</span>
      <span className="sr-only">{title}</span>
    </span>
  );
}
