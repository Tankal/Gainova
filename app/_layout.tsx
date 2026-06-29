import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import PartnerNotificationProvider from '../src/components/PartnerNotificationProvider';
import { AppThemeProvider } from '../src/theme/AppThemeProvider';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <PartnerNotificationProvider>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="partner-notifications" />
            <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
          </Stack>
        </PartnerNotificationProvider>
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}
