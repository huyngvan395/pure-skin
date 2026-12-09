import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { adminColors, adminFont, adminRadius } from '../theme/adminTheme';
import { AdminRoute, AdminSessionUser } from '../types';
import {
  IconActivity,
  IconDashboard,
  IconLayers,
  IconLogOut,
  IconSettings,
  IconSparkles,
  IconUsers,
} from './AdminIcons';

const webPointer: ViewStyle = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};

export interface SidebarProps {
  activeRoute: AdminRoute;
  onSelectRoute: (route: AdminRoute) => void;
  sessionUser: AdminSessionUser;
  aiHealthy: boolean;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{
  route: AdminRoute;
  label: string;
  renderIcon: (color: string) => React.ReactNode;
}> = [
  {
    route: 'overview',
    label: 'Tổng quan',
    renderIcon: color => <IconDashboard size={17} color={color} />,
  },
  {
    route: 'users',
    label: 'Người dùng',
    renderIcon: color => <IconUsers size={17} color={color} />,
  },
  {
    route: 'ai_monitoring',
    label: 'Phân tích da & AI',
    renderIcon: color => <IconActivity size={17} color={color} />,
  },
  {
    route: 'content',
    label: 'Nội dung & Quiz',
    renderIcon: color => <IconLayers size={17} color={color} />,
  },
  {
    route: 'settings',
    label: 'Cài đặt hệ thống',
    renderIcon: color => <IconSettings size={17} color={color} />,
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeRoute,
  onSelectRoute,
  sessionUser,
  aiHealthy,
  onSignOut,
}) => {
  const [hoveredRoute, setHoveredRoute] = useState<AdminRoute | null>(null);

  return (
    <View style={styles.sidebar}>
      {/* Brand Header (Mint #55DBBA logo mark synced with Figma) */}
      <View style={styles.brandHeader}>
        <View style={styles.logoMark}>
          <IconSparkles size={18} color={adminColors.textWhite} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.brandRow}>
            <Text style={styles.brandTitle}>PureSkin</Text>
            <View style={styles.adminPill}>
              <Text style={styles.adminPillText}>ADMIN</Text>
            </View>
          </View>
          <Text style={styles.brandSub}>Admin Console</Text>
        </View>
      </View>

      {/* Main Navigation */}
      <View style={styles.navSection}>
        <Text style={styles.navGroupLabel}>QUẢN TRỊ HỆ THỐNG</Text>
        <View style={{ gap: 4 }}>
          {NAV_ITEMS.map(item => {
            const isActive = activeRoute === item.route;
            const isHovered = hoveredRoute === item.route;
            const iconColor = isActive
              ? adminColors.teal
              : isHovered
              ? adminColors.textPrimary
              : adminColors.textSubtle;

            return (
              <Pressable
                key={item.route}
                onPress={() => onSelectRoute(item.route)}
                onHoverIn={() => setHoveredRoute(item.route)}
                onHoverOut={() => setHoveredRoute(null)}
                style={[
                  styles.navItem,
                  isActive && styles.navItemActive,
                  !isActive && isHovered && styles.navItemHover,
                  webPointer,
                ]}
              >
                {item.renderIcon(iconColor)}
                <Text
                  style={[
                    styles.navLabel,
                    isActive && styles.navLabelActive,
                    !isActive && isHovered && { color: adminColors.textPrimary },
                  ]}
                  numberOfLines={1}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Spacer */}
      <View style={{ flex: 1 }} />

      {/* Live AI Engine Status Widget (Synced with Figma) */}
      <View style={styles.statusWidget}>
        <View style={styles.statusWidgetTop}>
          <View
            style={[
              styles.statusDot,
              { backgroundColor: aiHealthy ? adminColors.success : adminColors.warning },
            ]}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.statusTitle}>
              {aiHealthy ? 'AI Engine Hoạt động' : 'AI Engine Kiểm tra'}
            </Text>
            <Text style={styles.statusMeta}>Độ trễ 1.2s · 99.8% uptime</Text>
          </View>
        </View>
      </View>

      {/* Admin Profile Card (Solid Teal Avatar synced with Figma) */}
      <View style={styles.profileCard}>
        <View style={styles.profileAvatar}>
          <Text style={styles.profileInitials}>{sessionUser.initials || 'HN'}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.profileName} numberOfLines={1}>
            {sessionUser.name || 'Huy Nguyễn'}
          </Text>
          <Text style={styles.profileRole} numberOfLines={1}>
            {sessionUser.role || 'Admin'}
          </Text>
        </View>
        <Pressable
          onPress={onSignOut}
          accessibilityLabel="Đăng xuất"
          style={[styles.logoutBtn, webPointer]}
        >
          <IconLogOut size={15} color={adminColors.textSubtle} />
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  sidebar: {
    width: 240,
    backgroundColor: adminColors.surface,
    borderRightWidth: 1,
    borderRightColor: adminColors.border,
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 16,
    gap: 16,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 4,
    paddingBottom: 10,
  },
  logoMark: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: adminColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandTitle: {
    fontFamily: adminFont.family,
    fontSize: 16,
    fontWeight: '700',
    color: adminColors.textPrimary,
    letterSpacing: -0.3,
  },
  adminPill: {
    backgroundColor: adminColors.softMint,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
  },
  adminPillText: {
    fontFamily: adminFont.family,
    fontSize: 9.5,
    fontWeight: '700',
    color: adminColors.teal,
    letterSpacing: 0.4,
  },
  brandSub: {
    fontFamily: adminFont.family,
    fontSize: 11,
    fontWeight: '500',
    color: adminColors.textSubtle,
    marginTop: 1,
  },
  navSection: {
    gap: 8,
  },
  navGroupLabel: {
    fontFamily: adminFont.family,
    fontSize: 10,
    fontWeight: '700',
    color: adminColors.textLight,
    letterSpacing: 0.7,
    paddingHorizontal: 10,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: adminRadius.input,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  navItemActive: {
    backgroundColor: adminColors.softMint,
    borderColor: adminColors.mintBorderSoft,
  },
  navItemHover: {
    backgroundColor: adminColors.surfaceSubtle,
  },
  navLabel: {
    fontFamily: adminFont.family,
    fontSize: 13.5,
    fontWeight: '500',
    color: adminColors.textMuted,
  },
  navLabelActive: {
    color: adminColors.teal,
    fontWeight: '600',
  },
  statusWidget: {
    backgroundColor: adminColors.mintTint,
    borderWidth: 1,
    borderColor: adminColors.mintBorderSoft,
    borderRadius: adminRadius.lg,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  statusWidgetTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusTitle: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '700',
    color: adminColors.teal,
  },
  statusMeta: {
    fontFamily: adminFont.family,
    fontSize: 11,
    color: adminColors.textSubtle,
    marginTop: 1,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: adminRadius.lg,
    backgroundColor: adminColors.surfaceSubtle,
    borderWidth: 1,
    borderColor: adminColors.borderSubtle,
  },
  profileAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: adminColors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInitials: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '700',
    color: adminColors.textWhite,
  },
  profileName: {
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  profileRole: {
    fontFamily: adminFont.family,
    fontSize: 11,
    fontWeight: '500',
    color: adminColors.textSubtle,
  },
  logoutBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: adminColors.surface,
    borderWidth: 1,
    borderColor: adminColors.border,
  },
});
