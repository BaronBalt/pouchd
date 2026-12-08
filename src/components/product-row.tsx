import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import type { ProductWithStats } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { useI18n } from '@/i18n';
import { productSubtitle } from '@/lib/product-text';

import { PouchBadge } from './pouch-badge';
import { RatingStars } from './rating-stars';
import { ThemedText } from './themed-text';

export function ProductRow({
  product,
  onPress,
}: {
  product: ProductWithStats;
  /** Defaults to opening the product page. */
  onPress?: () => void;
}) {
  const { t, language } = useI18n();
  const theme = useTheme();
  return (
    <Pressable
      onPress={
        onPress ?? (() => router.push({ pathname: '/product/[id]', params: { id: product.id } }))
      }>
      {({ pressed }) => (
        <View style={[styles.row, pressed && { opacity: 0.6 }]}>
          <PouchBadge
            type={product.type}
            imageUrl={product.imageUrl}
            logoUrl={product.brandLogo?.url}
            brand={product.brand}
            flavor={product.flavor}
          />
          <View style={styles.text}>
            <ThemedText type="smallBold" themeColor="textSecondary">
              {product.brand}
            </ThemedText>
            <ThemedText numberOfLines={1}>{product.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {productSubtitle(product, t, language)}
            </ThemedText>
          </View>
          <View style={styles.rating}>
            <RatingStars value={product.avgRating} size={12} />
            <ThemedText type="small" style={{ color: theme.textSecondary }}>
              {product.avgRating?.toFixed(2) ?? '–'}
            </ThemedText>
          </View>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two + 2,
    paddingHorizontal: Spacing.three,
  },
  text: { flex: 1 },
  rating: { alignItems: 'flex-end', gap: 2 },
});
