import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassSurface } from '@/components/glass-surface';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { repo } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { normalizeBarcode } from '@/lib/barcode';
import { notify } from '@/lib/confirm';
import { scanTarget, type ScanThen } from '@/lib/scan-target';

/** Full-screen camera that reads the barcode on a can. */
export default function ScanScreen() {
  const { then } = useLocalSearchParams<{ then?: ScanThen }>();
  const { t } = useI18n();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [looking, setLooking] = useState(false);
  // The camera reports the same code many times a second; handle one at a time.
  const busy = useRef(false);

  async function onScanned({ data }: BarcodeScanningResult) {
    if (busy.current) return;
    const code = normalizeBarcode(data);
    if (!code) return; // A misread or not a product code: keep looking.
    busy.current = true;
    setLooking(true);
    try {
      const link = await repo.findBarcode(code);
      if (link) router.replace(scanTarget(then, link.productId, code));
      else router.replace({ pathname: '/scan/link', params: { code, then } });
    } catch {
      notify(t('scan.error'));
      busy.current = false;
      setLooking(false);
    }
  }

  const closeButton = (
    <Pressable
      onPress={() => router.back()}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={t('scan.close')}
      style={[styles.close, { top: insets.top + Spacing.two }]}>
      <GlassSurface interactive style={styles.closeGlass}>
        <SymbolView
          name={{ ios: 'xmark', android: 'close', web: 'close' }}
          size={18}
          weight="semibold"
          tintColor={theme.text}
        />
      </GlassSurface>
    </Pressable>
  );

  if (!permission) return <ThemedView style={styles.flex} />;

  if (!permission.granted) {
    return (
      <ThemedView style={[styles.flex, styles.center]}>
        <SymbolView
          name={{ ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' }}
          size={56}
          tintColor={theme.tint}
        />
        <ThemedText style={styles.centerText}>{t('scan.permission')}</ThemedText>
        <Pressable
          onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
          accessibilityRole="button">
          <GlassSurface interactive tintColor={theme.tint} style={styles.button}>
            <ThemedText type="smallBold" style={{ color: theme.onTint }}>
              {permission.canAskAgain ? t('scan.allow') : t('scan.openSettings')}
            </ThemedText>
          </GlassSurface>
        </Pressable>
        {closeButton}
      </ThemedView>
    );
  }

  return (
    <View style={[styles.flex, styles.black]}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a'] }}
        onBarcodeScanned={looking ? undefined : onScanned}
      />
      <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
        <View style={styles.frame} />
        <View style={styles.hint}>
          {looking ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <ThemedText type="smallBold" style={styles.hintText}>
              {t('scan.hint')}
            </ThemedText>
          )}
        </View>
      </View>
      {closeButton}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  black: { backgroundColor: '#000' },
  center: { alignItems: 'center', justifyContent: 'center', gap: Spacing.four },
  centerText: { textAlign: 'center', paddingHorizontal: Spacing.five },
  button: {
    height: 50,
    paddingHorizontal: Spacing.five,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  close: { position: 'absolute', left: Spacing.three },
  closeGlass: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: '78%',
    aspectRatio: 1.9,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.9)',
    borderCurve: 'continuous',
  },
  hint: {
    minHeight: 40,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
  },
  hintText: { color: '#fff', textAlign: 'center' },
});
