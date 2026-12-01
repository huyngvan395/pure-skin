import React from 'react';
import { View, Text, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { borderRadius } from '../../theme/spacing';

interface BadgeProps {
  label: string;
  variant?: 'primary' | 'primaryLight' | 'pinkLight' | 'neutral';
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  variant = 'primaryLight',
  style,
  textStyle,
}) => {
  const getContainerStyle = () => {
    switch (variant) {
      case 'primary':
        return styles.primary;
      case 'primaryLight':
        return styles.primaryLight;
      case 'pinkLight':
        return styles.pinkLight;
      case 'neutral':
        return styles.neutral;
    }
  };

  const getTextStyle = () => {
    switch (variant) {
      case 'primary':
        return styles.textPrimary;
      case 'primaryLight':
        return styles.textPrimaryLight;
      case 'pinkLight':
        return styles.textPinkLight;
      case 'neutral':
        return styles.textNeutral;
    }
  };

  return (
    <View style={[styles.base, getContainerStyle(), style]}>
      <Text style={[styles.textBase, getTextStyle(), textStyle]}>
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: colors.primary,
  },
  primaryLight: {
    backgroundColor: colors.primaryLight,
  },
  pinkLight: {
    backgroundColor: colors.secondaryPinkLight,
  },
  neutral: {
    backgroundColor: colors.background.subtle,
  },
  textBase: {
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    fontSize: typography.size.xs,
    lineHeight: 16,
  },
  textPrimary: {
    color: '#FFFFFF',
  },
  textPrimaryLight: {
    color: colors.primaryDark,
  },
  textPinkLight: {
    color: '#9E3A3A',
  },
  textNeutral: {
    color: colors.text.body,
  },
});
