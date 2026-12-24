import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useThemeOptions } from '@/components/ThemeSwitch';
import { ListGroup, ListItem, OptionList, Sheet, Text, useConfirm } from '@/components/ui';
import { LANGUAGES, useI18n } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { space, useThemeSettings } from '@/theme';

/**
 * Parol va chiqish — mijoz profilida ham, haydovchi sozlamalarida ham bir xil.
 * Til va mavzu — faqat haydovchida (appearance): mijozda ular har tabning sarlavhasida turibdi.
 */
export function SettingsSections({ passwordChange = true, appearance = false }: { passwordChange?: boolean; appearance?: boolean }) {
  const { t, locale, setLocale } = useI18n();
  const { logout } = useAuth();
  const { preference, setPreference } = useThemeSettings();
  const [sheet, setSheet] = useState<'language' | 'theme' | null>(null);
  const themes = useThemeOptions();
  const value = (s: string) => <Text v="small" muted>{s}</Text>;
  const confirm = useConfirm();
  const askLogout = async () => {
    if (await confirm({ title: t('logoutConfirm'), confirmLabel: t('logout'), destructive: true })) void logout();
  };

  return (
    <>
      <ListGroup title={t('settings')}>
        {appearance && (
          <>
            <ListItem title={t('language')} right={value(LANGUAGES.find((l) => l.value === locale)!.label)} onPress={() => setSheet('language')} />
            <ListItem title={t('theme')} right={value(themes.find((x) => x.value === preference)!.label)} onPress={() => setSheet('theme')} />
          </>
        )}
        {passwordChange && <ListItem title={t('changePassword')} onPress={() => router.push('/password')} />}
      </ListGroup>
      <View style={{ marginTop: space(2) }}>
        <ListGroup>
          <ListItem title={t('logout')} destructive onPress={() => void askLogout()} />
        </ListGroup>
      </View>

      <Sheet open={sheet === 'language'} onClose={() => setSheet(null)} title={t('language')}>
        <OptionList
          value={locale}
          options={LANGUAGES.map((l) => ({ value: l.value, label: l.label }))}
          onChange={(l) => {
            setLocale(l);
            setSheet(null);
          }}
        />
      </Sheet>
      <Sheet open={sheet === 'theme'} onClose={() => setSheet(null)} title={t('theme')}>
        <OptionList
          value={preference}
          options={themes}
          onChange={(p) => {
            setPreference(p);
            setSheet(null);
          }}
        />
      </Sheet>
    </>
  );
}
