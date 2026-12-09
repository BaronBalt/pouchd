import { router, useLocalSearchParams } from 'expo-router';

import { CheckInForm } from '@/components/check-in-form';
import { QueryState } from '@/components/query-state';
import { ThemedView } from '@/components/themed-view';
import { invalidateQueries, repo, useQuery } from '@/data';
import { useI18n } from '@/i18n';

export default function EditCheckInScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useI18n();
  const checkIn = useQuery(`checkin:${id}`, () => repo.getCheckIn(id));
  const c = checkIn.data;

  if (!c) {
    return (
      <ThemedView style={{ flex: 1 }}>
        <QueryState
          loading={checkIn.loading}
          error={checkIn.error}
          empty
          emptyText={t('checkInDetail.notFound')}
          onRetry={checkIn.refetch}
        />
      </ThemedView>
    );
  }

  return (
    <CheckInForm
      title={`${c.product.brand} ${c.product.name}`}
      initial={c}
      saveLabel={t('checkIn.saveChanges')}
      onSave={async (values) => {
        await repo.updateCheckIn(id, values);
        invalidateQueries();
        router.back();
      }}
    />
  );
}
