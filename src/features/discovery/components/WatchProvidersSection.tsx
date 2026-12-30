import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { ExternalLink, Tv } from 'lucide-react-native';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { colors, radii, spacing } from '@/theme';

import type { MovieWatchProviders, WatchProvider } from '../types';

export interface WatchProvidersSectionProps {
  providers: MovieWatchProviders;
}

function ProviderBadge({ provider }: { provider: WatchProvider }) {
  const [imageError, setImageError] = useState(false);
  const showLogo = Boolean(provider.logoUrl) && !imageError;

  return (
    <View style={styles.providerTile} testID={`provider-${provider.providerId}`}>
      <View style={styles.logoFrame}>
        {showLogo ? (
          <Image
            source={{ uri: provider.logoUrl! }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={180}
            cachePolicy="memory-disk"
            onError={() => setImageError(true)}
          />
        ) : (
          <Tv size={18} color={colors.text.muted} />
        )}
      </View>
      <Text variant="caption" tone="primary" numberOfLines={1} style={styles.providerName}>
        {provider.providerName}
      </Text>
    </View>
  );
}

function ProviderBucket({ label, items }: { label: string; items: readonly WatchProvider[] }) {
  if (items.length === 0) {
    return null;
  }

  return (
    <View style={styles.bucket}>
      <Text variant="caption" tone="muted" style={styles.bucketLabel}>
        {label}
      </Text>
      <View style={styles.providerGrid}>
        {items.map((provider) => (
          <ProviderBadge key={`${label}-${provider.providerId}`} provider={provider} />
        ))}
      </View>
    </View>
  );
}

function isSafeExternalLink(url: string | null): url is string {
  return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
}

export const WatchProvidersSection = memo(function WatchProvidersSection({
  providers,
}: WatchProvidersSectionProps) {
  const hasAnyProvider =
    providers.flatrate.length > 0 || providers.rent.length > 0 || providers.buy.length > 0;
  const safeLink = isSafeExternalLink(providers.link) ? providers.link : null;

  const handleOpenLink = async () => {
    if (!safeLink) return;
    await WebBrowser.openBrowserAsync(safeLink);
  };

  return (
    <View testID="watch-providers-section">
      <Card variant="default">
        <View style={styles.headerRow}>
          <Text variant="label" tone="secondary">
            Where to Watch ({providers.region})
          </Text>
          {safeLink ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={`View all streaming options in ${providers.region}`}
              onPress={() => void handleOpenLink()}
              style={({ pressed }) => [styles.linkBtn, pressed && styles.pressed]}
              testID="watch-providers-link"
            >
              <Text variant="caption" tone="coral" style={styles.linkText}>
                View Options
              </Text>
              <ExternalLink size={13} color={colors.brand.coral} />
            </Pressable>
          ) : null}
        </View>

        {hasAnyProvider ? (
          <View style={styles.buckets}>
            <ProviderBucket label="Stream" items={providers.flatrate} />
            <ProviderBucket label="Rent" items={providers.rent} />
            <ProviderBucket label="Buy" items={providers.buy} />
          </View>
        ) : (
          <View style={styles.emptyBox} testID="watch-providers-empty">
            <Tv size={20} color={colors.text.muted} />
            <Text variant="bodySmall" tone="secondary" style={styles.emptyText}>
              No streaming, rental, or purchase options listed for {providers.region}.
            </Text>
          </View>
        )}

        <Text variant="caption" tone="muted" style={styles.attribution}>
          Streaming availability provided by JustWatch via TMDB.
        </Text>
      </Card>
    </View>
  );
});

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 2,
    paddingHorizontal: 4,
  },
  linkText: {
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.72,
  },
  buckets: {
    gap: spacing.sm,
  },
  bucket: {
    gap: spacing.xs,
  },
  bucketLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontWeight: '700',
    fontSize: 11,
  },
  providerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  providerTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: 6,
    paddingHorizontal: spacing.xs + 2,
    borderRadius: radii.md,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    maxWidth: 196,
  },
  logoFrame: {
    width: 30,
    height: 30,
    borderRadius: radii.xs,
    overflow: 'hidden',
    backgroundColor: colors.background.higher,
    alignItems: 'center',
    justifyContent: 'center',
  },
  providerName: {
    fontWeight: '600',
    flexShrink: 1,
  },
  emptyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  emptyText: {
    flex: 1,
  },
  attribution: {
    opacity: 0.75,
    fontSize: 11,
  },
});
