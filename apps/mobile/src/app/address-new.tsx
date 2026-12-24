import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';
import { Button, Card, Input, Row, Screen, Toggle, useToast } from '@/components/ui';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useApiMutation } from '@/lib/mutation';
import { space } from '@/theme';


export default function AddressNew() {
  const { t } = useI18n();
  const toast = useToast();
  const [label, setLabel] = useState('');
  const [addressText, setAddressText] = useState('');
  const [floor, setFloor] = useState('');
  const [needsLoaders, setNeedsLoaders] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [tried, setTried] = useState(false);
  const floorRef = useRef<ComponentRef<typeof TextInput>>(null);
  const addressError = tried && addressText.trim().length < 5 ? t('errMinChars', { n: 5 }) : null;

  const locate = async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return toast(t('locationDenied'), 'error');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      // Manzil matnini telefon o'zi topib bersa — to'ldiramiz (web'da ishlamaydi)
      const [place] = await Location.reverseGeocodeAsync(pos.coords).catch(() => []);
      if (place && !addressText) {
        setAddressText([place.city, place.district, place.street, place.streetNumber].filter(Boolean).join(', '));
      }
      toast(t('locationSet'), 'success');
    } catch {
      toast(t('locationDenied'), 'error');
    } finally {
      setLocating(false);
    }
  };

  const save = useApiMutation(
    () =>
      api('/addresses', {
        body: {
          label: label.trim() || null,
          addressText: addressText.trim(),
          // Joylashuv berilmasa — bo'sh: haydovchi manzil matni bo'yicha topadi (shahar markaziga emas)
          lat: coords?.lat ?? null,
          lng: coords?.lng ?? null,
          floor: floor ? Number(floor) : null,
          needsLoaders,
        },
      }),
    { invalidate: [['addresses']], onSuccess: () => router.back() },
  );

  const submit = () => {
    setTried(true);
    if (addressText.trim().length >= 5) save.mutate(undefined);
  };

  return (
    <Screen
      width="form"
      modal
      title={t('addAddress')}
      footer={<Button title={t('save')} block loading={save.isPending} onPress={submit} />}
    >
      <View style={{ gap: space(2) }}>
        <Button
          title={coords ? t('locationSet') : t('useMyLocation')}
          variant={coords ? 'secondary' : 'outline'}
          block
          loading={locating}
          onPress={() => void locate()}
        />
      </View>
      <Card style={{ gap: space(4) }}>
        <Input label={t('addressText')} value={addressText} onChangeText={setAddressText} multiline required error={addressError} />
        <Row style={{ alignItems: 'flex-start' }} gap={space(3)}>
          <View style={{ flex: 1 }}>
            <Input label={t('label')} value={label} onChangeText={setLabel} returnKeyType="next" onSubmitEditing={() => floorRef.current?.focus()} submitBehavior="submit" />
          </View>
          <View style={{ width: 96 }}>
            <Input
              ref={floorRef}
              label={t('floor')}
              value={floor}
              onChangeText={(v) => setFloor(v.replace(/\D/g, ''))}
              keyboardType="number-pad"
              returnKeyType="done"
              onSubmitEditing={submit}
            />
          </View>
        </Row>
        <Toggle value={needsLoaders} onChange={setNeedsLoaders} label={t('needsLoaders')} />
      </Card>
    </Screen>
  );
}
