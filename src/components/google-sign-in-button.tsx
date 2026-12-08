import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useColorScheme } from '@/hooks/use-color-scheme';

/**
 * Google's branded sign-in button.
 * Follows https://developers.google.com/identity/branding-guidelines:
 * the unmodified multicolor "G", Roboto Medium, and the light/dark fills and strokes.
 * It is deliberately a solid surface, not Liquid Glass, because the guidelines don't allow
 * restyling the button.
 */
const THEMES = {
  light: { fill: '#FFFFFF', stroke: '#747775', text: '#1F1F1F' },
  dark: { fill: '#131314', stroke: '#8E918F', text: '#E3E3E3' },
} as const;

export const GOOGLE_FONT = 'Roboto_500Medium';

type Props = {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  /** Google's spec is 40pt; it scales proportionally to match the Apple button. */
  height?: number;
};

export function GoogleSignInButton({ label, onPress, busy, disabled, height = 40 }: Props) {
  const scheme = useColorScheme();
  const theme = THEMES[scheme === 'dark' ? 'dark' : 'light'];
  const scale = height / 40;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.button,
        {
          height,
          borderRadius: height / 2,
          backgroundColor: theme.fill,
          borderColor: theme.stroke,
          paddingHorizontal: 12 * scale,
          gap: 10 * scale,
        },
        pressed && styles.pressed,
      ]}>
      {busy ? (
        <ActivityIndicator color={theme.text} />
      ) : (
        <>
          <GoogleLogo size={20 * scale} />
          <Text
            numberOfLines={1}
            style={[
              styles.label,
              { color: theme.text, fontSize: 14 * scale, lineHeight: 20 * scale },
            ]}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/** The standard Google "G" mark, unmodified (paths from Google's sign-in button). */
export function GoogleLogo({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <Path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <Path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <Path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  pressed: { opacity: 0.85 },
  // Falls back to the system font until Roboto has loaded.
  label: { fontFamily: GOOGLE_FONT, letterSpacing: 0.25 },
});
