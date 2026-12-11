import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';
import { adminColors, adminFont, adminRadius } from '../theme/adminTheme';
import { AdminRoute } from '../types';
import { getOpenAiModel } from '../../services/supabase';
import { IconBell, IconCheckCircle, IconDownload, IconPlus, IconRefresh, IconSearch } from './AdminIcons';
import { AdminButton } from './AdminUI';

const webPointer: ViewStyle = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};

const ROUTE_META: Record<
  AdminRoute,
  {
    breadcrumb: string;
    title: string;
    searchPlaceholder: string;
    ctaLabel: string;
    ctaIcon: 'download' | 'plus' | 'refresh';
    showSearch: boolean;
  }
> = {
  overview: {
    breadcrumb: 'Admin Console  /  Tổng quan',
    title: 'Tổng quan hệ thống',
    searchPlaceholder: 'Tìm người dùng, phiên scan...',
    ctaLabel: 'Xuất báo cáo',
    ctaIcon: 'download',
    showSearch: true,
  },
  users: {
    breadcrumb: 'Admin Console  /  Người dùng',
    title: 'Quản lý người dùng & Hồ sơ da',
    searchPlaceholder: 'Tìm theo họ tên, email...',
    ctaLabel: 'Xuất CSV hồ sơ',
    ctaIcon: 'download',
    showSearch: false,
  },
  ai_monitoring: {
    breadcrumb: 'Admin Console  /  Phân tích da & AI',
    title: 'Giám sát Log & Vận hành AI',
    searchPlaceholder: 'Tìm mã phiên #SC-..., người dùng...',
    ctaLabel: 'Xuất nhật ký AI',
    ctaIcon: 'refresh',
    showSearch: true,
  },
  content: {
    breadcrumb: 'Admin Console  /  Nội dung & Quiz',
    title: 'Quản lý Quiz, Chu trình & Danh mục Sản phẩm',
    searchPlaceholder: 'Tìm câu hỏi, sản phẩm, hoạt chất...',
    ctaLabel: 'Xuất danh mục',
    ctaIcon: 'download',
    showSearch: true,
  },
  settings: {
    breadcrumb: 'Admin Console  /  Cài đặt hệ thống',
    title: 'Cài đặt Hệ thống & AI',
    searchPlaceholder: 'Tìm cấu hình, quản trị viên...',
    ctaLabel: 'Lưu cấu hình',
    ctaIcon: 'download',
    showSearch: false,
  },
};

export interface TopHeaderProps {
  activeRoute: AdminRoute;
  globalSearch: string;
  onGlobalSearchChange: (val: string) => void;
  onExportCsv: () => void;
  onSettingsReset?: () => void;
  onSettingsSave?: () => void;
  settingsSaving?: boolean;
  alertCount?: number;
  alertItems?: {
    id: string;
    title: string;
    subtitle?: string;
    time: string;
    tone?: 'warning' | 'error' | 'success';
  }[];
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  activeRoute,
  globalSearch,
  onGlobalSearchChange,
  onExportCsv,
  onSettingsReset,
  onSettingsSave,
  settingsSaving = false,
  alertCount = 0,
  alertItems = [],
}) => {
  const [showNotif, setShowNotif] = useState(false);
  const [markedRead, setMarkedRead] = useState(false);
  const unreadCount = markedRead ? 0 : alertCount;
  const meta = ROUTE_META[activeRoute];

  const renderCtaIcon = () => {
    if (meta.ctaIcon === 'plus') return <IconPlus size={14} color={adminColors.textWhite} />;
    if (meta.ctaIcon === 'refresh') return <IconRefresh size={14} color={adminColors.textWhite} />;
    return <IconDownload size={14} color={adminColors.textWhite} />;
  };

  return (
    <View style={styles.header}>
      <View style={{ flex: 1, minWidth: 200 }}>
        <Text style={styles.breadcrumb}>{meta.breadcrumb}</Text>
        <Text style={styles.pageTitle} numberOfLines={1}>
          {meta.title}
        </Text>
      </View>

      <View style={styles.rightControls}>
        {meta.showSearch ? (
          <View style={styles.searchBox}>
            <IconSearch size={15} color={adminColors.textLight} />
            <TextInput
              value={globalSearch}
              onChangeText={onGlobalSearchChange}
              placeholder={meta.searchPlaceholder}
              placeholderTextColor={adminColors.textLight}
              style={styles.searchInput}
            />
          </View>
        ) : null}

        {/* Notifications Bell */}
        <View style={{ position: 'relative' }}>
          <Pressable
            onPress={() => setShowNotif(prev => !prev)}
            style={[styles.bellBtn, webPointer]}
          >
            <IconBell size={18} color={adminColors.textSecondary} />
            {unreadCount > 0 ? <View style={styles.bellBadge} /> : null}
          </Pressable>

          {showNotif ? (
            <View style={styles.popover}>
              <View style={styles.popoverHeader}>
                <View style={styles.popoverTitleRow}>
                  <IconBell size={15} color={adminColors.textPrimary} />
                  <Text style={styles.popoverTitle}>Thông báo vận hành</Text>
                </View>
                <Text style={styles.popoverCount}>{unreadCount} mới</Text>
              </View>
              {alertItems.length === 0 ? (
                <View style={styles.popoverItemRow}>
                  <View style={[styles.popoverDot, { backgroundColor: adminColors.success }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.popoverItemTitle}>
                      AI Engine OpenAI ({getOpenAiModel()}) ổn định 99.4%
                    </Text>
                    <Text style={styles.popoverItemTime}>Hệ thống vận hành · Vừa xong</Text>
                  </View>
                </View>
              ) : (
                <View style={{ gap: 2 }}>
                  {alertItems.slice(0, 5).map(item => {
                    const dotColor =
                      item.tone === 'error'
                        ? adminColors.error
                        : item.tone === 'success'
                        ? adminColors.success
                        : adminColors.warning;
                    return (
                      <View
                        key={item.id}
                        style={[styles.popoverItemRow, markedRead && { opacity: 0.65 }]}
                      >
                        <View style={[styles.popoverDot, { backgroundColor: dotColor }]} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.popoverItemTitle}>{item.title}</Text>
                          <Text style={styles.popoverItemTime}>
                            {item.subtitle ? `${item.subtitle} · ${item.time}` : item.time}
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
              <View style={styles.popoverFooter}>
                <Pressable
                  onPress={() => setMarkedRead(true)}
                  style={[styles.popoverMarkReadBtn, webPointer]}
                >
                  <Text style={styles.popoverMarkReadText}>
                    {markedRead ? 'Đã đọc tất cả' : 'Đánh dấu đã đọc'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setShowNotif(false)}
                  style={[styles.popoverCloseBtn, webPointer]}
                >
                  <Text style={styles.popoverCloseText}>Đóng</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>

        {/* Route-specific TopHeader Action Buttons (Synced with Figma 01–05) */}
        {activeRoute === 'settings' ? (
          <>
            <AdminButton
              label="Khôi phục mặc định"
              variant="secondary"
              onPress={() => onSettingsReset?.()}
            />
            <AdminButton
              label="Lưu cấu hình"
              variant="primary"
              loading={settingsSaving}
              onPress={() => onSettingsSave?.()}
              leftIcon={<IconCheckCircle size={14} color={adminColors.textWhite} />}
            />
          </>
        ) : (
          <AdminButton
            label={meta.ctaLabel}
            variant="primary"
            onPress={onExportCsv}
            leftIcon={renderCtaIcon()}
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    height: 70,
    backgroundColor: adminColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
    paddingHorizontal: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    zIndex: 30,
  },
  breadcrumb: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    fontWeight: '500',
    color: adminColors.textSubtle,
  },
  pageTitle: {
    fontFamily: adminFont.family,
    fontSize: 19,
    fontWeight: '700',
    color: adminColors.textPrimary,
    letterSpacing: -0.3,
    marginTop: 1,
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchBox: {
    width: 268,
    height: 38,
    borderRadius: adminRadius.input,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surfaceSubtle,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontFamily: adminFont.family,
    fontSize: 13,
    color: adminColors.textPrimary,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: adminRadius.input,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: adminColors.error,
  },
  popover: {
    position: 'absolute' as any,
    top: 46,
    right: 0,
    width: 340,
    backgroundColor: adminColors.surface,
    borderRadius: adminRadius.lg,
    borderWidth: 1,
    borderColor: adminColors.border,
    padding: 16,
    zIndex: 60,
    gap: 10,
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '0 14px 32px rgba(15, 23, 42, 0.10)' } as any)
      : {}),
  },
  popoverHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
  },
  popoverTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  popoverTitle: {
    fontFamily: adminFont.family,
    fontSize: 13.5,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  popoverCount: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    fontWeight: '700',
    color: adminColors.teal,
    backgroundColor: adminColors.softMint,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  popoverItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
  },
  popoverDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 5,
  },
  popoverItemTitle: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '600',
    color: adminColors.textPrimary,
  },
  popoverItemTime: {
    fontFamily: adminFont.family,
    fontSize: 11,
    color: adminColors.textLight,
    marginTop: 2,
  },
  popoverFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: adminColors.borderSubtle,
    gap: 8,
  },
  popoverMarkReadBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  popoverMarkReadText: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '600',
    color: adminColors.teal,
  },
  popoverCloseBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: adminRadius.sm,
    backgroundColor: adminColors.surfaceSubtle,
    borderWidth: 1,
    borderColor: adminColors.border,
  },
  popoverCloseText: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '600',
    color: adminColors.textSecondary,
  },
});
