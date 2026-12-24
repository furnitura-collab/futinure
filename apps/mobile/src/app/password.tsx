import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { TextInput } from 'react-native';
import { changePasswordSchema, PASSWORD_MIN } from '@mebel/shared';
import { Button, Card, Input, Screen } from '@/components/ui';
import { useI18n } from '@/i18n';
import { api, ApiError } from '@/lib/api';
import { useApiMutation } from '@/lib/mutation';
import { space } from '@/theme';

export default function ChangePassword() {
  const { t, errorText } = useI18n();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [currentError, setCurrentError] = useState<string | null>(null);

  const body = { currentPassword: current || undefined, newPassword: next };
  const valid = changePasswordSchema.safeParse(body).success && next === confirm;
  const [tried, setTried] = useState(false);
  const nextRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);
  const tooShort = (tried || next.length > 0) && next.length < PASSWORD_MIN;
  const mismatch = (tried || confirm.length > 0) && next !== confirm;

  const save = useApiMutation(() => api('/me/password', { body }), {
    success: t('passwordChanged'),
    onSuccess: () => router.back(),
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'INVALID_PASSWORD') {
        setCurrentError(errorText(e.code, e.message));
        return true;
      }
    },
  });

  const submit = () => {
    setTried(true);
    if (valid) save.mutate(undefined);
  };

  return (
    <Screen width="form" modal title={t('changePassword')}>
      <Card style={{ gap: space(4) }}>
        <Input
          label={t('currentPassword')}
          hint={t('currentPasswordHint')}
          value={current}
          onChangeText={(v) => {
            setCurrent(v);
            setCurrentError(null);
          }}
          error={currentError}
          password
          autoComplete="current-password"
          autoCapitalize="none"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => nextRef.current?.focus()}
        />
        <Input
          ref={nextRef}
          required
          label={t('newPassword')}
          value={next}
          onChangeText={setNext}
          error={tooShort ? t('passwordTooShort', { n: PASSWORD_MIN }) : null}
          password
          autoComplete="new-password"
          autoCapitalize="none"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => confirmRef.current?.focus()}
        />
        <Input
          ref={confirmRef}
          required
          label={t('confirmPassword')}
          value={confirm}
          onChangeText={setConfirm}
          error={mismatch ? t('passwordMismatch') : null}
          password
          autoComplete="new-password"
          autoCapitalize="none"
          returnKeyType="done"
          onSubmitEditing={submit}
        />
        <Button title={t('save')} block loading={save.isPending} onPress={submit} />
      </Card>
    </Screen>
  );
}
