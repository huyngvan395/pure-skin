import { Platform } from 'react-native';

const baseFontFamily = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  web: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  default: 'System',
});

const mediumFontFamily = Platform.select({
  ios: 'System',
  android: 'sans-serif-medium',
  web: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  default: 'System',
});

export const typography = {
  fontFamily: {
    regular: baseFontFamily,
    medium: mediumFontFamily,
    semibold: mediumFontFamily,
    bold: baseFontFamily,
  },
  size: {
    xs: 12,
    sm: 13,
    base: 14,
    md: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    heading: 28,
    hero: 56,
  },
  weight: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
  lineHeight: {
    tight: 18,
    base: 21,
    relaxed: 24,
    loose: 28,
    heading: 36,
  },
};
