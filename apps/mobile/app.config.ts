import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json ustiga: Android push uchun Firebase (FCM) konfiguratsiyasi.
 * Expo push Android'da FCM orqali ishlaydi — google-services.json'siz APK'da getExpoPushTokenAsync xato beradi
 * ("Default FirebaseApp is not initialized") va push hech qachon kelmaydi.
 * Manba: EAS fayl o'zgaruvchisi GOOGLE_SERVICES_JSON (preview/production muhitida, turi "file");
 * mahalliy build'da — GOOGLE_SERVICES_JSON=./google-services.json.
 * O'zgarsa — yangi APK kerak (native), OTA yetmaydi.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || undefined;
  return {
    ...config,
    name: config.name ?? 'Furniture Go',
    slug: config.slug ?? 'mebel-order',
    android: { ...config.android, ...(googleServicesFile && { googleServicesFile }) },
  };
};
