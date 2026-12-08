import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { Platform, View, type ViewProps } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/** True on iOS 26+ builds where Apple's Liquid Glass material can be rendered. */
export const hasLiquidGlass =
  Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

type Props = ViewProps & {
  interactive?: boolean;
  /** Glass tint on iOS; solid background elsewhere. */
  tintColor?: string;
  glassStyle?: 'regular' | 'clear';
};

/**
 * Liquid Glass on iOS 26, a plain tonal surface on Android/older iOS/web.
 */
export function GlassSurface({
  interactive,
  tintColor,
  glassStyle = 'regular',
  style,
  ...rest
}: Props) {
  const theme = useTheme();
  if (hasLiquidGlass) {
    return (
      <GlassView
        glassEffectStyle={glassStyle}
        isInteractive={interactive}
        tintColor={tintColor}
        style={style}
        {...rest}
      />
    );
  }
  return (
    <View
      style={[
        { backgroundColor: tintColor ?? theme.backgroundElement },
        Platform.OS === 'android' && { elevation: 3 },
        style,
      ]}
      {...rest}
    />
  );
}
