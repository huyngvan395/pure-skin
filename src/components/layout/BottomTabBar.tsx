import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MainTab } from '../../types';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';

interface BottomTabBarProps {
  activeTab: MainTab;
  onTabChange: (tab: MainTab) => void;
}

interface TabItem {
  id: MainTab;
  label: string;
  iconActive: keyof typeof Ionicons.glyphMap;
  iconInactive: keyof typeof Ionicons.glyphMap;
}

const TABS: TabItem[] = [
  {
    id: 'analysis',
    label: 'Phân tích',
    iconActive: 'scan',
    iconInactive: 'scan-outline',
  },
  {
    id: 'routine',
    label: 'Chu trình',
    iconActive: 'calendar',
    iconInactive: 'calendar-outline',
  },
  {
    id: 'explore',
    label: 'Khám phá',
    iconActive: 'compass',
    iconInactive: 'compass-outline',
  },
  {
    id: 'progress',
    label: 'Tiến trình',
    iconActive: 'stats-chart',
    iconInactive: 'stats-chart-outline',
  },
  {
    id: 'profile',
    label: 'Hồ sơ',
    iconActive: 'person',
    iconInactive: 'person-outline',
  },
];

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeTab,
  onTabChange,
}) => {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 10);

  return (
    <View style={[styles.container, { paddingBottom: bottomPadding, height: 58 + bottomPadding }]}>
      {TABS.map(tab => {
        const isActive = activeTab === tab.id;
        return (
          <TouchableOpacity
            key={tab.id}
            activeOpacity={0.7}
            onPress={() => onTabChange(tab.id)}
            style={styles.tabButton}
          >
            <Ionicons
              name={isActive ? tab.iconActive : tab.iconInactive}
              size={22}
              color={isActive ? colors.primary : colors.text.light}
            />
            <Text
              style={[
                styles.tabLabel,
                isActive ? styles.tabLabelActive : styles.tabLabelInactive,
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: colors.background.white,
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
    paddingHorizontal: 12,
    paddingTop: 8,
    justifyContent: 'space-around',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: typography.size.xs,
    marginTop: 4,
  },
  tabLabelActive: {
    color: colors.primary,
    fontFamily: typography.fontFamily.medium,
    fontWeight: typography.weight.semibold,
  },
  tabLabelInactive: {
    color: colors.text.light,
    fontFamily: typography.fontFamily.regular,
    fontWeight: typography.weight.regular,
  },
});
