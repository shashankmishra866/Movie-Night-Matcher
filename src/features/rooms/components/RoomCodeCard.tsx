import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { Check, Copy, Link2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { colors, radii, spacing } from '@/theme';

export interface RoomCodeCardProps {
  code: string;
  readOnly?: boolean;
}

export function RoomCodeCard({ code, readOnly = false }: RoomCodeCardProps) {
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const inviteUrl = Linking.createURL('/rooms/join', { queryParams: { code } });

  const handleCopy = async (type: 'code' | 'link') => {
    const value = type === 'code' ? code : inviteUrl;
    await Clipboard.setStringAsync(value);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  return (
    <Card variant="highlighted" style={styles.card}>
      <Text variant="caption" tone="amber" style={styles.kicker}>
        INVITE CODE
      </Text>

      <View style={styles.codeBox}>
        <Text
          variant="display"
          tone="primary"
          selectable
          style={styles.codeText}
          testID="room-code-text"
        >
          {code}
        </Text>
      </View>

      {!readOnly ? (
        <View style={styles.actions}>
          <Button
            label={copiedType === 'code' ? 'Copied Code' : 'Copy Code'}
            variant="secondary"
            fullWidth={false}
            icon={
              copiedType === 'code' ? (
                <Check size={16} color={colors.status.success} />
              ) : (
                <Copy size={16} color={colors.text.primary} />
              )
            }
            onPress={() => void handleCopy('code')}
            style={styles.actionBtn}
            testID="copy-room-code-button"
          />
          <Button
            label={copiedType === 'link' ? 'Copied Link' : 'Copy Link'}
            variant="primary"
            fullWidth={false}
            icon={
              copiedType === 'link' ? (
                <Check size={16} color={colors.text.onBrand} />
              ) : (
                <Link2 size={16} color={colors.text.onBrand} />
              )
            }
            onPress={() => void handleCopy('link')}
            style={styles.actionBtn}
            testID="copy-invite-link-button"
          />
        </View>
      ) : null}

      <Text variant="caption" tone="muted" numberOfLines={1} style={styles.urlPreview}>
        {inviteUrl}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  kicker: {
    letterSpacing: 1.6,
    fontWeight: '800',
  },
  codeBox: {
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
    borderRadius: radii.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
  },
  codeText: {
    letterSpacing: 6,
    fontSize: 30,
    lineHeight: 36,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  actionBtn: {
    flex: 1,
  },
  urlPreview: {
    maxWidth: '100%',
  },
});
