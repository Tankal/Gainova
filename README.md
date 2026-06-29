# Kalori Asistanım

Expo Router tabanlı mobil kalori, makro, su ve vücut ölçümü takip uygulaması.

## Kurulum

```bash
npm install
npx expo start --clear
```

Expo Go ile test ederken eski experience/cache kalmışsa uygulamayı tamamen kapatıp açın. Gerekirse Expo Go storage/cache temizleyin.

## Local Veri

Uygulama SQLite için `kalori_asistanim_v1.db` dosyasını, SecureStore için `kalori_asistanim_v1:` namespace'li anahtarları kullanır. İlk açılışta `user_profile` yoksa default profil otomatik oluşturulur ve günlük snapshot senkronizasyonu bundan sonra çalışır.

Geliştirme sırasında local veriyi onarmak veya sıfırlamak gerekirse `src/db/index.ts` içinde export edilen helperlar kullanılabilir:

```ts
repairLocalDatabase();
resetLocalDatabase();
```

Partner profil seçimi için sadece bu projeye ait `kalori_asistanim_v1:partner_profile_id` key'i kullanılır.

## Firebase Env

Partner bildirimleri Expo Push API ve Firebase Firestore kullanır. Gerekli değişkenleri `.env` içinde tanımlayın; `.env` dosyaları git'e eklenmez.

```bash
EXPO_PUBLIC_FIREBASE_API_KEY=
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
EXPO_PUBLIC_FIREBASE_PROJECT_ID=
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
EXPO_PUBLIC_FIREBASE_APP_ID=
```

## Kontrol Komutları

```bash
npx tsc --noEmit
npm run lint
npx expo config --type public
npx expo-doctor
npx expo export --platform android
```
