import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  rightAction?: React.ReactNode;
  align?: 'center' | 'left';
  showBorder?: boolean;
  style?: ViewStyle;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  onBack,
  rightAction,
  align = 'center',
  showBorder = true,
  style,
}) => {
  const isCentered = align === 'center';

  return (
    <View style={[styles.container, showBorder && styles.bordered, style]}>
      <View style={[styles.sideSlot, styles.leftSlot]}>
        {onBack ? (
          <TouchableOpacity
            onPress={onBack}
            style={styles.backButton}
            activeOpacity={0.75}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="chevron-back" size={20} color={colors.text.primary} />
          </TouchableOpacity>
        ) : (
          isCentered && rightAction ? <View style={styles.placeholderSlot} /> : null
        )}
      </View>

      {title && (
        <View style={[styles.titleContainer, isCentered && styles.titleCentered]}>
          <Text
            style={[styles.title, isCentered && styles.textCentered]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle && (
            <Text
              style={[styles.subtitle, isCentered && styles.textCentered]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          )}
        </View>
      )}

      <View style={[styles.sideSlot, styles.rightSlot]}>
        {rightAction ? (
          rightAction
        ) : (
          isCentered && onBack ? <View style={styles.placeholderSlot} /> : null
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screenPadding,
    backgroundColor: colors.background.white,
  },
  bordered: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  sideSlot: {
    minWidth: 36,
    flexDirection: 'row',
    alignItems: 'center',
  },
  leftSlot: {
    justifyContent: 'flex-start',
  },
  rightSlot: {
    justifyContent: 'flex-end',
  },
  placeholderSlot: {
    width: 36,
    height: 36,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    flex: 1,
    paddingHorizontal: 8,
  },
  titleCentered: {
    alignItems: 'center',
  },
  title: {
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  textCentered: {
    textAlign: 'center',
  },
  subtitle: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 1,
  },
});

