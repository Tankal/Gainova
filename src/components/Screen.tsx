import { useIsFocused } from '@react-navigation/native';
import { PropsWithChildren, forwardRef, useEffect, useMemo, useRef } from 'react';
import { Animated, ScrollView, StyleProp, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBottomSpacing } from '../hooks/useBottomSpacing';
import { useAppTheme } from '../theme/AppThemeProvider';
import { createCommonStyles } from '../theme/commonStyles';
import { APP_ANIMATION } from '../utils/animations';

type Props = PropsWithChildren<{
  contentStyle?: StyleProp<ViewStyle>;
  disableBottomSpacing?: boolean;
}>;

const Screen = forwardRef<ScrollView, Props>(
  ({ children, contentStyle, disableBottomSpacing = false }, ref) => {
    const { colors } = useAppTheme();
    const common = createCommonStyles(colors);
    const bottomPadding = useBottomSpacing();
    const isFocused = useIsFocused();
    const entrance = useRef(new Animated.Value(0)).current;

    const animatedStyle = useMemo(
      () => ({
        opacity: entrance,
        transform: [
          {
            translateY: entrance.interpolate({
              inputRange: [0, 1],
              outputRange: [APP_ANIMATION.screenShift, 0],
            }),
          },
        ],
      }),
      [entrance]
    );

    useEffect(() => {
      if (!isFocused) {
        return;
      }

      entrance.setValue(0);
      Animated.timing(entrance, {
        toValue: 1,
        duration: APP_ANIMATION.screenDuration,
        useNativeDriver: true,
      }).start();
    }, [entrance, isFocused]);

    return (
      <SafeAreaView style={common.safe} edges={['top', 'left', 'right']}>
        <Animated.View style={animatedStyle}>
          <ScrollView
            ref={ref}
            contentContainerStyle={[
              common.container,
              !disableBottomSpacing ? { paddingBottom: bottomPadding } : null,
              contentStyle,
            ]}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </SafeAreaView>
    );
  }
);

Screen.displayName = 'Screen';

export default Screen;
