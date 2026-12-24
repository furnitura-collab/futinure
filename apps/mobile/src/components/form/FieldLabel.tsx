import { Text } from '@/components/ui';

/** Forma bo'limi sarlavhasi (Input'dan tashqaridagi guruhlar uchun); required — qizil "*" */
export function FieldLabel({ children, required }: { children: string; required?: boolean }) {
  return (
    <Text v="small" bold>
      {children}
      {required ? <Text v="small" bold tone="destructive">{' *'}</Text> : null}
    </Text>
  );
}
