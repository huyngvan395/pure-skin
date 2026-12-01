import React from 'react';
import { 
  View, 
  StyleSheet, 
  ViewStyle, 
  Platform, 
  StatusBar as RNStatusBar 
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import { colors } from '../../theme/colors';

interface ScreenContainerProps {
  children: React.ReactNode;
  style?: ViewStyle;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  backgroundColor?: string;
  statusBarStyle?: 'light' | 'dark' | 'auto';
}

export const ScreenContainer: React.FC<ScreenContainerProps> = ({
  children,
  style,
  edges = ['top'],
  backgroundColor = colors.background.white,
  statusBarStyle = 'dark',
}) => {
  const insets = useSafeAreaInsets();

  // On Android, if insets.top is unexpectedly 0, fall back to StatusBar.currentHeight
  const topInset = edges.includes('top')
    ? Math.max(insets.top, Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) : 0)
    : 0;

  const bottomInset = edges.includes('bottom')
    ? insets.bottom
    : 0;

  return (
    <View 
      style={[
        styles.container, 
        { 
          backgroundColor,
          paddingTop: topInset,
          paddingBottom: bottomInset,
          paddingLeft: edges.includes('left') ? insets.left : 0,
          paddingRight: edges.includes('right') ? insets.right : 0,
        },
        style
      ]}
    >
      <ExpoStatusBar style={statusBarStyle} />
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
