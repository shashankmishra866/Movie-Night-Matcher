import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, radii, spacing } from '@/theme';

import type { Genre } from '../types';

export interface GenreChipsProps {
  genres: Genre[];
  selectedGenreIds: number[];
  onToggleGenre: (genreId: number) => void;
  onClearGenres: () => void;
}

export function GenreChips({
  genres,
  selectedGenreIds,
  onToggleGenre,
  onClearGenres,
}: GenreChipsProps) {
  const allSelected = selectedGenreIds.length === 0;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: allSelected }}
        onPress={onClearGenres}
        style={[styles.chip, allSelected && styles.chipActive]}
      >
        <Text
          variant="caption"
          tone={allSelected ? 'onBrand' : 'secondary'}
          style={styles.chipText}
        >
          All
        </Text>
      </Pressable>

      {genres.map((genre) => {
        const selected = selectedGenreIds.includes(genre.id);
        return (
          <Pressable
            key={genre.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onToggleGenre(genre.id)}
            style={[styles.chip, selected && styles.chipActive]}
            testID={`genre-chip-${genre.id}`}
          >
            <Text
              variant="caption"
              tone={selected ? 'onBrand' : 'secondary'}
              style={styles.chipText}
            >
              {genre.name}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  chipActive: {
    backgroundColor: colors.brand.coral,
    borderColor: colors.brand.coral,
  },
  chipText: {
    fontWeight: '600',
  },
});
