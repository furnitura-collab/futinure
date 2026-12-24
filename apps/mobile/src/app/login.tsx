import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { formatUzPhoneInput, normalizeUzPhone, PASSWORD_MIN } from '@mebel/shared';
import { LanguageMenu } from '@/components/LanguageMenu';
import { Button, Card, Input, Screen, Text } from '@/components/ui';
import { AuthSplit, BrandIntro, useAuthSplit } from '@/components/web/AuthSplit';
import { useI18n } from '@/i18n';
import { api, ApiError, type Tokens } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { Me } from '@/lib/types';
import { space } from '@/theme';

export default function Login() {
  const { t, errorText } = useI18n();
  const split = useAuthSplit();
  const { login } = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const normalized = normalizeUzPhone(phone);
  // Xatolar faqat "Kirish" bosilgandan keyin — tugma o'chirilmaydi, aks holda foydalanuvchi sababini ko'rmaydi
  const phoneError = tried && !normalized ? t('invalidPhone') : null;
  const passwordError = tried && password.length < PASSWORD_MIN ? t('passwordTooShort', { n: PASSWORD_MIN }) : null;

  const submit = async () => {
    setTried(true);
    setError(null);
    if (!normalized) return;
    if (password.length < PASSWORD_MIN) return passwordRef.current?.focus();
    setBusy(true);
    try {
      const res = await api<Tokens & { me: Me }>('/auth/login', { body: { phone: normalized, password, app: 'customer' } });
      await login(res);
      // Rol bo'yicha bosh sahifa; aks holda router himoyalangan ekranlardan birinchisini (masalan, parol) ochib qo'yadi
      router.replace(res.me.role === 'DRIVER' ? '/driver' : '/');
    } catch (e) {
      setError(e instanceof ApiError ? errorText(e.code, e.message) : t('error'));
      setBusy(false);
    }
  };

  const form = (
    <Card style={{ gap: space(4), padding: space(5) }}>
      <Text v="h2">{t('loginWelcome')}</Text>
      <Input
        label={t('phone')}
        prefix="+998"
        placeholder="90 123 45 67"
        value={phone}
        onChangeText={(v) => setPhone(formatUzPhoneInput(v))}
        keyboardType="phone-pad"
        autoComplete="tel-national"
        textContentType="telephoneNumber"
        autoFocus
        required
        error={phoneError}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <Input
        ref={passwordRef}
        label={t('password')}
        required
        value={password}
        onChangeText={setPassword}
        password
        autoComplete="current-password"
        hint={t('passwordFieldHint', { n: PASSWORD_MIN })}
        textContentType="password"
        autoCapitalize="none"
        error={passwordError ?? error}
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      <Button title={t('login')} onPress={() => void submit()} loading={busy} />
    </Card>
  );
  const language = (
    <View style={{ alignSelf: 'flex-end' }}>
      <LanguageMenu />
    </View>
  );

  // Kompyuterda: chapda brend paneli, o'ngda forma
  if (split) {
    return (
      <AuthSplit title={t('login')}>
        {language}
        <Animated.View entering={FadeInDown.duration(250)}>{form}</Animated.View>
      </AuthSplit>
    );
  }

  return (
    <Screen width="form" title={t('login')} contentStyle={{ flexGrow: 1 }}>
      {language}

      <View style={{ flex: 1, justifyContent: 'center', gap: space(6), paddingBottom: space(8) }}>
        <Animated.View entering={FadeInDown.duration(250)}>
          <BrandIntro />
        </Animated.View>
        <Animated.View entering={FadeInDown.duration(250).delay(80)}>{form}</Animated.View>
      </View>
    </Screen>
  );
}
