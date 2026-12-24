import { createContext, use, useCallback, useRef, useState, type ReactNode } from 'react';
import { useI18n } from '@/i18n';
import { Button } from './Button';
import { Row } from './Row';
import { Sheet } from './Sheet';
import { Text } from './Text';

export interface ConfirmOptions {
  title: string;
  message?: string;
  /** Tasdiqlash tugmasi matni (standart — "Tasdiqlash") */
  confirmLabel?: string;
  destructive?: boolean;
}
type Ask = (o: ConfirmOptions) => Promise<boolean>;

const ConfirmCtx = createContext<Ask>(() => Promise.resolve(false));

/**
 * Tasdiqlash oynasi — hamma platformada bir xil (RN web'da tugmali Alert.alert hech narsa qilmaydi).
 * `const ok = await confirm({ title, message, destructive: true })`
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [opts, setOpts] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const ask = useCallback<Ask>((o) => {
    resolver.current?.(false);
    setOpts(o);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const finish = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setOpts(null);
  };

  return (
    <ConfirmCtx value={ask}>
      {children}
      <Sheet
        open={!!opts}
        onClose={() => finish(false)}
        title={opts?.title ?? ''}
        footer={
          <Row>
            <Button title={t('dialogCancel')} variant="outline" style={{ flex: 1 }} onPress={() => finish(false)} />
            <Button
              title={opts?.confirmLabel ?? t('confirm')}
              variant={opts?.destructive ? 'destructive' : 'primary'}
              style={{ flex: 1 }}
              onPress={() => finish(true)}
            />
          </Row>
        }
      >
        {opts?.message ? <Text>{opts.message}</Text> : null}
      </Sheet>
    </ConfirmCtx>
  );
}

export function useConfirm() {
  return use(ConfirmCtx);
}
