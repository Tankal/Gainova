import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { STORAGE_KEYS } from '../storage/keys';
import { ThemeMode, darkColors, lightColors } from './colors';

type ThemeContextType = {
  mode: ThemeMode;
  colors: typeof lightColors;
  setMode: (mode: ThemeMode) => Promise<void>;
};

const ThemeContext = createContext<ThemeContextType | null>(null);

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>('light');

  useEffect(() => {
    loadTheme();
  }, []);

  const loadTheme = async () => {
    try {
      const saved = await SecureStore.getItemAsync(STORAGE_KEYS.appThemeMode);
      if (saved === 'light' || saved === 'dark') {
        setModeState(saved);
      }
    } catch (error) {
      console.warn('Theme setting could not be loaded. Falling back to default theme.', error);
    }
  };

  const setMode = async (newMode: ThemeMode) => {
    setModeState(newMode);
    try {
      await SecureStore.setItemAsync(STORAGE_KEYS.appThemeMode, newMode);
    } catch (error) {
      console.warn('Theme setting could not be saved.', error);
    }
  };

  const value = useMemo(
    () => ({
      mode,
      colors: mode === 'dark' ? darkColors : lightColors,
      setMode,
    }),
    [mode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const ctx = useContext(ThemeContext);

  if (!ctx) {
    throw new Error('useAppTheme must be used inside AppThemeProvider');
  }

  return ctx;
}
