import { RotateCcw, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { colors, radii, spacing } from '@/theme';

import { DEFAULT_MOVIE_FILTERS } from '../store';
import type { DiscoverSortOption, Genre, MovieFilters } from '../types';

const SORT_OPTIONS: { value: DiscoverSortOption; label: string }[] = [
  { value: 'popularity.desc', label: 'Most Popular' },
  { value: 'vote_average.desc', label: 'Highest Rated' },
  { value: 'primary_release_date.desc', label: 'Newest First' },
];

const RATING_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: 'Any' },
  { value: 6, label: '6.0+' },
  { value: 7, label: '7.0+' },
  { value: 8, label: '8.0+' },
];

const YEAR_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: 'Any Year' },
  { value: 2025, label: '2025' },
  { value: 2024, label: '2024' },
  { value: 2023, label: '2023' },
  { value: 2022, label: '2022' },
];

export interface FilterModalProps {
  visible: boolean;
  genres: Genre[];
  initialFilters: MovieFilters;
  onApply: (filters: MovieFilters) => void;
  onClose: () => void;
}

export function FilterModal({
  visible,
  genres,
  initialFilters,
  onApply,
  onClose,
}: FilterModalProps) {
  const [draft, setDraft] = useState<MovieFilters>(initialFilters);
  const [prevVisible, setPrevVisible] = useState(visible);
  const [prevInitialFilters, setPrevInitialFilters] = useState(initialFilters);

  if (visible !== prevVisible || initialFilters !== prevInitialFilters) {
    setPrevVisible(visible);
    setPrevInitialFilters(initialFilters);
    if (visible) {
      setDraft(initialFilters);
    }
  }

  const toggleDraftGenre = (genreId: number) => {
    setDraft((prev) => {
      const exists = prev.genreIds.includes(genreId);
      const next = exists
        ? prev.genreIds.filter((id) => id !== genreId)
        : prev.genreIds.length >= 5
          ? prev.genreIds
          : [...prev.genreIds, genreId];
      return { ...prev, genreIds: next };
    });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text variant="heading">Filter & Sort</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close filters"
              hitSlop={8}
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X size={20} color={colors.text.secondary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <View style={styles.section}>
              <Text variant="label" tone="secondary">
                Sort by
              </Text>
              <View style={styles.pillRow}>
                {SORT_OPTIONS.map((opt) => {
                  const active = draft.sortBy === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => setDraft((prev) => ({ ...prev, sortBy: opt.value }))}
                      style={[styles.pill, active && styles.pillActive]}
                    >
                      <Text
                        variant="caption"
                        tone={active ? 'onBrand' : 'secondary'}
                        style={styles.pillText}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.section}>
              <Text variant="label" tone="secondary">
                Minimum rating
              </Text>
              <View style={styles.pillRow}>
                {RATING_OPTIONS.map((opt) => {
                  const active = draft.minRating === opt.value;
                  return (
                    <Pressable
                      key={opt.label}
                      onPress={() => setDraft((prev) => ({ ...prev, minRating: opt.value }))}
                      style={[styles.pill, active && styles.pillAmber]}
                    >
                      <Text
                        variant="caption"
                        tone={active ? 'primary' : 'secondary'}
                        style={[styles.pillText, active && styles.pillAmberText]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.section}>
              <Text variant="label" tone="secondary">
                Release year
              </Text>
              <View style={styles.pillRow}>
                {YEAR_OPTIONS.map((opt) => {
                  const active = draft.year === opt.value;
                  return (
                    <Pressable
                      key={opt.label}
                      onPress={() => setDraft((prev) => ({ ...prev, year: opt.value }))}
                      style={[styles.pill, active && styles.pillActive]}
                    >
                      <Text
                        variant="caption"
                        tone={active ? 'onBrand' : 'secondary'}
                        style={styles.pillText}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {genres.length > 0 ? (
              <View style={styles.section}>
                <Text variant="label" tone="secondary">
                  Genres (up to 5)
                </Text>
                <View style={styles.pillRow}>
                  {genres.map((genre) => {
                    const active = draft.genreIds.includes(genre.id);
                    return (
                      <Pressable
                        key={genre.id}
                        onPress={() => toggleDraftGenre(genre.id)}
                        style={[styles.pill, active && styles.pillActive]}
                      >
                        <Text
                          variant="caption"
                          tone={active ? 'onBrand' : 'secondary'}
                          style={styles.pillText}
                        >
                          {genre.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.footer}>
            <Button
              label="Reset"
              variant="secondary"
              fullWidth={false}
              icon={<RotateCcw size={16} color={colors.text.primary} />}
              onPress={() => setDraft(DEFAULT_MOVIE_FILTERS)}
              style={styles.footerBtn}
            />
            <Button
              label="Apply Filters"
              fullWidth={false}
              onPress={() => {
                onApply(draft);
                onClose();
              }}
              style={styles.footerApplyBtn}
              testID="filter-apply-button"
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.background.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.background.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    borderTopWidth: 1,
    borderColor: colors.border.default,
    maxHeight: '82%',
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: colors.background.elevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  section: {
    gap: spacing.xs,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  pill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  pillActive: {
    backgroundColor: colors.brand.coral,
    borderColor: colors.brand.coral,
  },
  pillAmber: {
    backgroundColor: colors.brand.amberSoft,
    borderColor: colors.brand.amberBorder,
  },
  pillAmberText: {
    color: colors.brand.amber,
  },
  pillText: {
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
  },
  footerBtn: {
    flex: 1,
  },
  footerApplyBtn: {
    flex: 2,
  },
});
