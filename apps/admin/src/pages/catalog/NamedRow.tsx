import { useState, type ReactNode } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { IconButton } from '@/components/IconButton';
import { Check, Pencil, Trash, X } from '@/components/icons';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/i18n';

/**
 * Nomli ro'yxat qatori (brend, narx guruhi): joyida qayta nomlash (Enter — saqlash, Esc — bekor) va o'chirish.
 * O'chirib bo'lmasa (ishlatilmoqda) — tugma o'chiq, sababi tooltipda. O'chirishdan oldin tasdiqlash.
 */
export function NamedRow({
  name,
  meta,
  editable,
  deleteBlocked,
  onRename,
  onDelete,
  busy,
}: {
  name: string;
  meta?: ReactNode;
  editable: boolean;
  /** O'chirib bo'lmaslik sababi; null — o'chirsa bo'ladi */
  deleteBlocked: string | null;
  onRename: (name: string, done: () => void) => void;
  onDelete: () => void;
  busy?: boolean;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const save = () => {
    const next = draft?.trim();
    if (!next || next === name) return setDraft(null);
    onRename(next, () => setDraft(null));
  };

  if (draft !== null) {
    return (
      <li className="flex items-center gap-1.5 py-1">
        <Input
          autoFocus
          aria-label={t('common.edit')}
          className="h-8"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save();
            if (e.key === 'Escape') setDraft(null);
          }}
        />
        <IconButton icon={Check} label={t('common.save')} loading={busy} onClick={save} />
        <IconButton icon={X} label={t('common.cancel')} onClick={() => setDraft(null)} />
      </li>
    );
  }

  return (
    <li className="group/row flex items-center justify-between gap-3 py-1.5">
      <span className="min-w-0 truncate">{name}</span>
      <span className="flex shrink-0 items-center gap-1">
        {meta && <span className="text-xs text-muted-foreground tabular">{meta}</span>}
        {editable && (
          <>
            <IconButton icon={Pencil} label={t('common.edit')} onClick={() => setDraft(name)} />
            <IconButton
              icon={Trash}
              variant="ghost-destructive"
              disabled={!!deleteBlocked}
              label={deleteBlocked ?? t('common.delete')}
              onClick={() => setConfirming(true)}
            />
          </>
        )}
      </span>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t('categories.deleteNamed', { name })}
        confirmLabel={t('common.delete')}
        destructive
        onConfirm={() => {
          setConfirming(false);
          onDelete();
        }}
      />
    </li>
  );
}
