import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Platform, Pressable, TextInput, View, type TextInputProps, type TextStyle } from 'react-native';
import { useI18n } from '@/i18n';
import { font, makeStyles, radius, space, useTheme } from '@/theme';
import { Icon, type IconName } from './Icon';
import { IconButton } from './IconButton';
import { Text } from './Text';

/**
 * Brauzerning o'z fokus chizig'i (outline: auto) maydon ichida ikkinchi ramka chizadi — o'rniga maydon atrofidagi ring.
 * react-native-web "none"ni qo'llaydi, RN tiplarida esa yo'q.
 */
const NO_OUTLINE = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : null;

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  hint?: string;
  icon?: IconName;
  /** Tahrirlanmaydigan boshlanish, masalan "+998" */
  prefix?: string;
  right?: ReactNode;
  /** Parol maydoni: ko'rsatish/yashirish tugmasi bilan */
  password?: boolean;
  /** 40px — sarlavha kabi zich joylarda yonidagi tugmalar bilan bir balandlikda */
  compact?: boolean;
  /** Majburiy maydon: yorliq yonida qizil "*" */
  required?: boolean;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

export function Input({ label, error, hint, icon, prefix, right, password, compact, required, style, multiline, onFocus, onBlur, ref, ...rest }: InputProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const s = useStyles();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const borderColor = error ? colors.destructive : focused ? colors.primary : colors.input;

  return (
    <View style={s.root}>
      {label ? (
        <Text v="small" bold>
          {label}
          {required ? <Text v="small" bold tone="destructive">{' *'}</Text> : null}
        </Text>
      ) : null}
      <View style={[s.field, compact && s.fieldCompact, multiline && s.multiline, { borderColor }, focused && { boxShadow: `0 0 0 3px ${error ? colors.destructiveSoft : colors.ring}` }]}>
        {icon ? <Icon name={icon} size={18} muted /> : null}
        {prefix ? <Text style={s.prefix}>{prefix}</Text> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.placeholder}
          {...rest}
          multiline={multiline}
          secureTextEntry={password ? hidden : rest.secureTextEntry}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[s.input, compact && s.inputCompact, NO_OUTLINE, multiline && s.inputMultiline, style]}
        />
        {password ? (
          <IconButton icon={hidden ? 'eye' : 'eye-slash'} label={t(hidden ? 'showPassword' : 'hidePassword')} size={36} onPress={() => setHidden((h) => !h)} />
        ) : null}
        {right}
      </View>
      {error ? (
        <Text v="caption" tone="destructive">{error}</Text>
      ) : hint ? (
        <Text v="caption">{hint}</Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  root: { gap: 6 },
  field: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space(3),
    backgroundColor: t.colors.card,
  },
  fieldCompact: { minHeight: 40 },
  inputCompact: { minHeight: 38, fontSize: font.base },
  multiline: { alignItems: 'flex-start', paddingVertical: space(2) },
  input: {
    flex: 1,
    minHeight: 46,
    fontSize: font.base + 1,
    color: t.colors.foreground,
  },
  prefix: { fontSize: font.base + 1, color: t.colors.foreground },
  inputMultiline: { minHeight: 88, textAlignVertical: 'top', paddingTop: space(1) },
}));
