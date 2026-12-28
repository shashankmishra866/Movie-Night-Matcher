import { Search, SlidersHorizontal, X } from 'lucide-react-native';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, layout, radii, spacing, typography } from '@/theme';

export interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  onClear: () => void;
  onOpenFilters: () => void;
  activeFilterCount: number;
  isSearching?: boolean;
}

export function SearchBar({
  value,
  onChangeText,
  onClear,
  onOpenFilters,
  activeFilterCount,
  isSearching = false,
}: SearchBarProps) {
  return (
    <View style={styles.row}>
      <View style={styles.inputBox}>
        <Search size={18} color={colors.text.muted} />
        <TextInput
          accessibilityLabel="Search movies"
          placeholder="Search movies..."
          placeholderTextColor={colors.text.muted}
          selectionColor={colors.brand.coral}
          value={value}
          onChangeText={onChangeText}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          style={styles.input}
          testID="discover-search-input"
        />

        {isSearching ? (
          <ActivityIndicator size="small" color={colors.brand.coral} style={styles.inlineIcon} />
        ) : value.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={8}
            onPress={onClear}
            style={styles.clearButton}
            testID="discover-search-clear"
          >
            <X size={16} color={colors.text.secondary} />
          </Pressable>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open filters${activeFilterCount > 0 ? `, ${activeFilterCount} active` : ''}`}
        onPress={onOpenFilters}
        style={({ pressed }) => [
          styles.filterButton,
          activeFilterCount > 0 && styles.filterButtonActive,
          pressed && styles.filterPressed,
        ]}
        testID="discover-filter-button"
      >
        <SlidersHorizontal
          size={18}
          color={activeFilterCount > 0 ? colors.text.onBrand : colors.text.primary}
        />
        {activeFilterCount > 0 ? (
          <View style={styles.countBadge}>
            <Text variant="caption" tone="onBrand" style={styles.countText}>
              {activeFilterCount}
            </Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  inputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: layout.inputHeight - 4,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radii.md,
  },
  input: {
    flex: 1,
    ...typography.bodySmall,
    fontSize: 15,
    color: colors.text.primary,
    paddingVertical: spacing.xs,
  },
  inlineIcon: {
    marginLeft: 2,
  },
  clearButton: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: colors.background.higher,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButton: {
    width: layout.inputHeight - 4,
    height: layout.inputHeight - 4,
    borderRadius: radii.md,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButtonActive: {
    backgroundColor: colors.brand.coral,
    borderColor: colors.brand.coral,
  },
  filterPressed: {
    opacity: 0.85,
  },
  countBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: radii.pill,
    backgroundColor: colors.brand.amber,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  countText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.text.inverse,
    lineHeight: 12,
  },
});
