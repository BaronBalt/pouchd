import { Link, router, Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CheckInCard } from '@/components/checkin-card';
import { Chip } from '@/components/chip';
import { GlassSurface } from '@/components/glass-surface';
import { ImageViewer } from '@/components/image-viewer';
import { PouchBadge } from '@/components/pouch-badge';
import { QueryState } from '@/components/query-state';
import { RatingChart } from '@/components/rating-chart';
import { RatingStars } from '@/components/rating-stars';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ScannedBarcodeNote } from '@/components/scanned-barcode-note';
import { Spacing } from '@/constants/theme';
import { invalidateQueries, repo, useQuery, type CheckInScope, type Credit } from '@/data';
import { useTheme } from '@/hooks/use-theme';
import { formatNumber, useI18n } from '@/i18n';
import { notify } from '@/lib/confirm';
import { hasNicotine } from '@/lib/product-text';
import { selectImage } from '@/lib/select-image';

export default function ProductScreen() {
  // barcode: opened from a scan; offers "Wrong product?".
  const { id, barcode } = useLocalSearchParams<{ id: string; barcode?: string }>();
  const { t, language } = useI18n();
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const product = useQuery(`product:${id}`, () => repo.getProduct(id));
  const [scope, setScope] = useState<CheckInScope>('all');
  const checkIns = useQuery(`product-checkins:${id}:${scope}`, () =>
    repo.listProductCheckIns(id, scope),
  );
  const access = useQuery(`brand-access:${product.data?.brand ?? ''}`, () =>
    product.data ? repo.getBrandAccess(product.data.brand) : Promise.resolve(null),
  );
  const ratingCounts = useQuery(`rating-counts:${id}`, () => repo.getRatingCounts(id));
  const tagCounts = useQuery(`tag-counts:${id}`, () => repo.getTagCounts(id));
  const [uploading, setUploading] = useState<'photo' | 'logo' | null>(null);
  const [viewing, setViewing] = useState(false);
  const p = product.data;

  async function upload(kind: 'photo' | 'logo') {
    if (!p) return;
    const picked = await selectImage(t, { maxSize: kind === 'logo' ? 800 : 1200, square: true });
    if (!picked || picked === 'remove') return;
    setUploading(kind);
    try {
      if (kind === 'photo') await repo.setProductImage(p.id, picked.uri);
      else await repo.setBrandLogo(p.brand, picked.uri);
      invalidateQueries();
    } catch {
      notify(t('product.uploadError'));
    } finally {
      setUploading(null);
    }
  }

  if (!p) {
    return (
      <ThemedView style={styles.flex}>
        <QueryState
          loading={product.loading}
          error={product.error}
          empty
          emptyText={t('product.notFound')}
          onRetry={product.refetch}
        />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.flex}>
      <Stack.Screen options={{ title: `${p.brand} ${p.name}` }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 100 }]}>
        {!!barcode && <ScannedBarcodeNote code={barcode} then="product" />}
        <View style={styles.hero}>
          <Pressable
            disabled={!p.imageUrl}
            onPress={() => setViewing(true)}
            accessibilityRole={p.imageUrl ? 'imagebutton' : undefined}
            accessibilityLabel={p.imageUrl ? t('images.view') : undefined}>
            <PouchBadge
              type={p.type}
              size={160}
              imageUrl={p.imageUrl}
              logoUrl={p.brandLogo?.url}
              brand={p.brand}
              flavor={p.flavor}
            />
          </Pressable>
          <ImageViewer
            url={viewing ? (p.imageUrl ?? null) : null}
            onClose={() => setViewing(false)}
          />
          {/* Photographer or logo owner and licence, as e.g. CC BY-SA requires. The logo
              only shows (and needs crediting) when there is no photo. */}
          {p.imageCredit ? (
            <CreditLine label={t('product.photo')} credit={p.imageCredit} />
          ) : (
            !p.imageUrl &&
            p.brandLogo?.credit && (
              <CreditLine label={t('product.logo')} credit={p.brandLogo.credit} />
            )
          )}
          <View style={styles.brandRow}>
            <ThemedText type="smallBold" themeColor="textSecondary">
              {p.brand}
            </ThemedText>
            {p.brandVerified && (
              <SymbolView
                name={{ ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' }}
                size={15}
                tintColor={theme.tint}
                accessibilityLabel={t('product.verifiedBrand')}
              />
            )}
          </View>
          <ThemedText type="subtitle" style={styles.center}>
            {p.name}
          </ThemedText>
          <View style={styles.ratingRow}>
            <RatingStars value={p.avgRating} size={20} />
            <ThemedText type="smallBold">{p.avgRating?.toFixed(2) ?? ''}</ThemedText>
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            {t('product.ratings', { count: p.ratingCount })}
          </ThemedText>
        </View>

        <View style={styles.chips}>
          <Chip label={t(`types.${p.type}`)} />
          {p.type !== 'nicotine_free' && (
            <Chip label={t('product.strength', { mg: formatNumber(p.strengthMg, language) })} />
          )}
          <Chip label={t(`formats.${p.format}`)} />
          <Chip label={t(`flavors.${p.flavor}`)} />
        </View>

        {p.description && <ThemedText>{p.description[language]}</ThemedText>}

        <Pressable
          onPress={() => router.push({ pathname: '/save-to-list', params: { productId: p.id } })}
          accessibilityRole="button"
          style={styles.saveWrap}>
          <GlassSurface interactive style={styles.save}>
            <SymbolView
              name={{ ios: 'bookmark', android: 'bookmark_border', web: 'bookmark_border' }}
              size={16}
              tintColor={theme.tint}
            />
            <ThemedText type="smallBold">{t('lists.saveTo')}</ThemedText>
          </GlassSurface>
        </Pressable>

        {ratingCounts.data && <RatingChart counts={ratingCounts.data} />}

        {!!tagCounts.data?.length && (
          <View style={styles.tagsBlock}>
            <ThemedText type="smallBold">{t('tags.common')}</ThemedText>
            <View style={styles.tagRow}>
              {tagCounts.data.slice(0, 8).map((c) => (
                <Chip key={c.tag} label={`${t(`tags.${c.tag}`)} · ${c.count}`} />
              ))}
            </View>
          </View>
        )}

        <View style={styles.section}>
          <View style={styles.recentHeader}>
            <ThemedText type="smallBold" style={styles.flex}>
              {t('product.recent')}
            </ThemedText>
            <Chip
              label={t('product.filterFriends')}
              selected={scope === 'friends'}
              onPress={() => setScope('friends')}
            />
            <Chip
              label={t('product.filterAll')}
              selected={scope === 'all'}
              onPress={() => setScope('all')}
            />
          </View>
          {(checkIns.data ?? []).map((c) => (
            <CheckInCard key={c.id} checkIn={c} />
          ))}
          <QueryState
            loading={checkIns.loading}
            error={checkIns.error}
            empty={!checkIns.data?.length}
            emptyText={
              scope === 'friends' ? t('product.noFriendCheckIns') : t('product.noCheckIns')
            }
            onRetry={checkIns.refetch}
          />
        </View>

        {access.data?.member ? (
          <View style={[styles.brandTools, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">{t('product.brandTools', { brand: p.brand })}</ThemedText>
            <View style={styles.toolButtons}>
              <Chip
                label={uploading === 'photo' ? t('product.uploading') : t('product.changePhoto')}
                onPress={uploading ? undefined : () => upload('photo')}
              />
              <Chip
                label={uploading === 'logo' ? t('product.uploading') : t('product.changeLogo')}
                onPress={uploading ? undefined : () => upload('logo')}
              />
            </View>
          </View>
        ) : access.data?.claim === 'pending' ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {t('product.claimPending', { brand: p.brand })}
          </ThemedText>
        ) : (
          access.data && (
            <Link href={{ pathname: '/brand-claim', params: { brand: p.brand } }} asChild>
              <Pressable accessibilityRole="link" hitSlop={6}>
                <ThemedText type="small" themeColor="textSecondary" style={styles.claimLink}>
                  {t('product.claimBrand', { brand: p.brand })}
                </ThemedText>
              </Pressable>
            </Link>
          )
        )}

        {hasNicotine(p) && (
          <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
            {t('warning')}
          </ThemedText>
        )}
      </ScrollView>

      {/* Floating Liquid Glass action button */}
      <View
        style={[styles.fabWrap, { bottom: insets.bottom + Spacing.three }]}
        pointerEvents="box-none">
        <Link href={{ pathname: '/check-in/new/[productId]', params: { productId: p.id } }} asChild>
          <Pressable accessibilityRole="button">
            <GlassSurface interactive tintColor={theme.tint} style={styles.fab}>
              <ThemedText type="smallBold" style={{ color: theme.onTint, fontSize: 17 }}>
                {t('product.checkIn')}
              </ThemedText>
            </GlassSurface>
          </Pressable>
        </Link>
      </View>
    </ThemedView>
  );
}

/** "Photo: …" under the image, linking to the source page when there is one. */
function CreditLine({ label, credit }: { label: string; credit: Credit }) {
  return (
    <Pressable
      disabled={!credit.url}
      onPress={() => credit.url && WebBrowser.openBrowserAsync(credit.url)}
      accessibilityRole={credit.url ? 'link' : undefined}
      hitSlop={6}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.credit}>
        {label}: {credit.text}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  saveWrap: { alignSelf: 'center' },
  save: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    height: 40,
    paddingHorizontal: Spacing.three,
    borderRadius: 20,
  },
  tagsBlock: { gap: Spacing.two },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  flex: { flex: 1 },
  credit: { fontSize: 11, textAlign: 'center', textDecorationLine: 'underline' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  brandTools: {
    borderRadius: 18,
    padding: Spacing.three,
    gap: Spacing.two,
    borderCurve: 'continuous',
  },
  toolButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  claimLink: { textAlign: 'center', textDecorationLine: 'underline' },
  recentHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  content: { padding: Spacing.three, gap: Spacing.four },
  hero: { alignItems: 'center', gap: Spacing.one, paddingTop: Spacing.three },
  center: { textAlign: 'center' },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, justifyContent: 'center' },
  section: { gap: Spacing.two + 4 },
  fabWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  fab: {
    height: 56,
    paddingHorizontal: Spacing.five + 8,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
