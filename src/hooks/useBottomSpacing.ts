import { useEffect, useState } from 'react';
import { AppState, Dimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function useBottomSpacing(extra = 34) {
  const insets = useSafeAreaInsets();

  const [, forceRender] = useState(0);

  useEffect(() => {
    const dimSub = Dimensions.addEventListener('change', () => {
      forceRender((v) => v + 1);
    });

    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        requestAnimationFrame(() => {
          forceRender((v) => v + 1);
        });
      }
    });

    return () => {
      dimSub.remove();
      appSub.remove();
    };
  }, []);

  const bottomInset = Math.max(insets.bottom, 10);
  const tabBarHeight = 64 + bottomInset;

  return tabBarHeight + extra;
}