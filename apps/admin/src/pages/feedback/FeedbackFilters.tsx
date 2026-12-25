import { FEEDBACK_TYPES, type FeedbackType } from '@mebel/shared';
import { FilterBar } from '@/components/FilterBar';
import { OptionSelect } from '@/components/OptionSelect';
import { SearchInput } from '@/components/SearchInput';
import { Toolbar } from '@/components/Toolbar';
import { useI18n } from '@/i18n';

export interface FeedbackFilterValue {
  q: string;
  type: FeedbackType | '';
}

export const EMPTY_FILTERS: FeedbackFilterValue = { q: '', type: '' };

const isType = (v: string): v is FeedbackType => (FEEDBACK_TYPES as readonly string[]).includes(v);

/** Murojaatlar filtri: qidiruv (matn, mijoz, telefon, buyurtma raqami) va turi. Telefonda — varaqda */
export function FeedbackFilters({ value, onChange, loading }: { value: FeedbackFilterValue; onChange: (v: FeedbackFilterValue) => void; loading?: boolean }) {
  const { t, label } = useI18n();
  return (
    <Toolbar className="mb-3">
      <FilterBar
        search={<SearchInput value={value.q} onChange={(q) => onChange({ ...value, q })} placeholder={t('feedback.search')} loading={loading && !!value.q} />}
        onReset={() => onChange(EMPTY_FILTERS)}
        filters={[
          {
            id: 'type',
            label: t('feedback.type'),
            active: !!value.type,
            node: (
              <OptionSelect
                aria-label={t('feedback.type')}
                className="w-44"
                value={value.type}
                onValueChange={(v) => onChange({ ...value, type: isType(v) ? v : '' })}
                emptyLabel={t('feedback.allTypes')}
                options={FEEDBACK_TYPES.map((x) => ({ value: x, label: label('feedbackType', x) }))}
              />
            ),
          },
        ]}
      />
    </Toolbar>
  );
}
