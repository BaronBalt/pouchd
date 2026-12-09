import { router, useLocalSearchParams } from 'expo-router';

import { CheckInForm } from '@/components/check-in-form';
import { ScannedBarcodeNote } from '@/components/scanned-barcode-note';
import { invalidateQueries, repo, useQuery } from '@/data';
import { useI18n } from '@/i18n';

export default function NewCheckInScreen() {
  // via=tab: opened from the "+" check-in tab; after saving, show the feed.
  // barcode: opened from a scan; offers "Wrong product?".
  const {
    productId: id,
    via,
    barcode,
  } = useLocalSearchParams<{ productId: string; via?: string; barcode?: string }>();
  const { t } = useI18n();
  const product = useQuery(`product:${id}`, () => repo.getProduct(id));

  return (
    <CheckInForm
      title={product.data ? `${product.data.brand} ${product.data.name}` : undefined}
      banner={barcode ? <ScannedBarcodeNote code={barcode} then="checkin" /> : undefined}
      saveLabel={t('checkIn.save')}
      onSave={async ({ photoUri, ...values }) => {
        await repo.createCheckIn({ productId: id, ...values, photoUri: photoUri ?? null });
        invalidateQueries();
        router.back();
        if (via === 'tab') router.navigate('/');
      }}
    />
  );
}
