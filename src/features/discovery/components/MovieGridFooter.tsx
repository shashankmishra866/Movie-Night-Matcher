import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/theme';

import type { MovieDataSource } from '../types';

export interface MovieGridFooterProps {
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  hasNextPage: boolean;
  itemCount: number;
  source?: MovieDataSource;
  onRetryNextPage: () => void;
}

export function MovieGridFooter({
  isFetchingNextPage,
  isFetchNextPageError,
  hasNextPage,
  itemCount,
  source,
  onRetryNextPage,
}: MovieGridFooterProps) {
  if (isFetchingNextPage) {
    return (
      <View style={styles.footer}>
        <ActivityIndicator size="small" color={colors.brand.coral} />
        <Text variant="caption" tone="muted">
          Loading more movies...
        </Text>
      </View>
    );
  }

  if (isFetchNextPageError) {
    return (
      <View style={styles.errorFooter}>
        <ErrorBanner message="Could not load the next page. Your loaded movies are still available." />
        <Button
          label="Retry Next Page"
          variant="secondary"
          fullWidth={false}
          onPress={onRetryNextPage}
        />
      </View>
    );
  }

  if (itemCount === 0) {
    return null;
  }

  return (
    <View style={styles.footer}>
      {!hasNextPage ? (
        <Text variant="caption" tone="muted">
          You have reached the end of this list.
        </Text>
      ) : null}
      <Text variant="caption" tone="muted" style={styles.attribution}>
        {source === 'fixture'
          ? 'Offline sample catalog active for local emulator testing.'
          : 'This product uses the TMDB API but is not endorsed or certified by TMDB.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
    gap: spacing.xs,
  },
  errorFooter: {
    paddingVertical: spacing.md,
    gap: spacing.xs,
    alignItems: 'center',
  },
  attribution: {
    textAlign: 'center',
    opacity: 0.75,
    paddingHorizontal: spacing.md,
  },
});
