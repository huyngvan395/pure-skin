import React, { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';
import {
  IconDatabase,
  IconEye,
  IconEyeOff,
  IconPlus,
  IconRefresh,
  IconShield,
} from '../components/AdminIcons';
import {
  AccountStatusBadge,
  AdminButton,
  AdminCard,
  AdminModal,
  AdminToggle,
  EmptyState,
  ErrorBanner,
  SkeletonBlock,
} from '../components/AdminUI';
import {
  createAdminStaffAccount,
  fetchSystemSettingsBundle,
  pingSystemServices,
  saveSystemSettings,
  toggleAdminStaffStatus,
} from '../services/adminService';
import { adminColors, adminFont, adminRadius, getInitials } from '../theme/adminTheme';
import {
  AdminAuditLog,
  AdminRole,
  AdminSessionUser,
  AdminStaffAccount,
  AdminSystemSettings,
  ServiceHealthItem,
} from '../types';
import { exportToCsv, formatDateVi, formatRelativeTimeVi } from '../utils/csvExport';

const webPointer: ViewStyle = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};

const AI_MODEL_CHOICES = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-2.5-flash',
];

const FALLBACK_CHOICES = [
  'Chỉ dùng kết quả phân tích cloud',
  'Thử lại 2 lần trước khi báo lỗi',
];

export interface SystemSettingsScreenProps {
  sessionUser: AdminSessionUser;
  onRegisterExporter: (fn: () => void) => void;
  onRegisterSettingsActions?: (actions: { reset: () => void; save: () => void }) => void;
  onSavingChange?: (saving: boolean) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const SystemSettingsScreen: React.FC<SystemSettingsScreenProps> = ({
  sessionUser,
  onRegisterExporter,
  onRegisterSettingsActions,
  onSavingChange,
  onToast,
}) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [migrationRequired, setMigrationRequired] = useState(false);

  const [settings, setSettings] = useState<AdminSystemSettings | null>(null);
  const [admins, setAdmins] = useState<AdminStaffAccount[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [services, setServices] = useState<ServiceHealthItem[]>([]);
  const [togglingAdminId, setTogglingAdminId] = useState<string | null>(null);

  // Add Admin modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [newRole, setNewRole] = useState<AdminRole>('Admin');
  const [newScope, setNewScope] = useState('Toàn quyền vận hành hệ thống');
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchSystemSettingsBundle();
    setSettings(res.settings);
    setAdmins(res.admins);
    setAuditLogs(res.auditLogs);
    setServices(res.services);
    setMigrationRequired(res.migrationRequired);
    setError(res.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    onRegisterExporter(() => {
      exportToCsv(
        `pureskin-nhat-ky-van-hanh-${new Date().toISOString().slice(0, 10)}.csv`,
        ['Quản trị viên', 'Hành động', 'Phạm vi', 'Thời điểm'],
        auditLogs.map(l => [l.actorName, l.actionText, l.targetType, l.createdAt])
      );
      onToast('success', 'Đã xuất nhật ký thao tác quản trị (CSV UTF-8).');
    });
  }, [auditLogs, onRegisterExporter, onToast]);

  const handleSaveSettings = useCallback(async () => {
    if (!settings) return;
    setSaving(true);
    onSavingChange?.(true);
    const res = await saveSystemSettings(settings, sessionUser.name);
    setSaving(false);
    onSavingChange?.(false);
    if (!res.success) {
      onToast('error', res.error || 'Không thể lưu cấu hình hệ thống.');
      return;
    }
    onToast('success', 'Đã lưu cấu hình AI & giới hạn hệ thống lên Supabase.');
    loadAll();
  }, [settings, sessionUser.name, onSavingChange, onToast, loadAll]);

  const handleResetDefaults = useCallback(() => {
    setSettings(prev =>
      prev
        ? {
            ...prev,
            aiModel: 'gemini-3.5-flash-lite',
            fallbackMode: 'Chỉ dùng kết quả phân tích cloud',
            dailyScanLimit: 10,
            apiTimeoutSec: 15,
            autoGenerateRoutine: true,
            sensitiveFilterEnabled: true,
            autoErrorLogging: true,
            minImageConfidence: 80,
            errorRateThreshold: 1.5,
          }
        : prev
    );
    onToast('info', 'Đã khôi phục thông số mặc định. Nhấn "Lưu cấu hình" để áp dụng lên Supabase.');
  }, [onToast]);

  useEffect(() => {
    onRegisterSettingsActions?.({
      reset: handleResetDefaults,
      save: handleSaveSettings,
    });
  }, [onRegisterSettingsActions, handleResetDefaults, handleSaveSettings]);

  const handlePing = async () => {
    setPinging(true);
    const nextServices = await pingSystemServices();
    setServices(nextServices);
    setPinging(false);
    const allOk = nextServices.every(s => s.healthy);
    onToast(
      allOk ? 'success' : 'info',
      allOk
        ? 'Tất cả kết nối Supabase & API đều hoạt động bình thường.'
        : 'Đã kiểm tra xong kết nối. Có dịch vụ cần xem lại cấu hình.'
    );
  };

  const handleSelectRole = (role: AdminRole) => {
    setNewRole(role);
    if (role === 'Admin') setNewScope('Toàn quyền vận hành hệ thống');
    else if (role === 'Content Ops') setNewScope('Quản lý Nội dung & Quiz');
    else setNewScope('Giám sát AI & Catalog');
  };

  const handleCreateAdmin = async () => {
    if (!newName.trim() || !newEmail.trim() || !newPassword) {
      onToast('error', 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu quản trị viên.');
      return;
    }
    if (newPassword.length < 8) {
      onToast('error', 'Mật khẩu quản trị cần tối thiểu 8 ký tự.');
      return;
    }
    setCreatingAdmin(true);
    const res = await createAdminStaffAccount(
      {
        fullName: newName,
        email: newEmail,
        password: newPassword,
        role: newRole,
        scopeDesc: newScope,
      },
      sessionUser.name
    );
    setCreatingAdmin(false);
    if (!res.success) {
      onToast('error', res.error || 'Không thể tạo tài khoản quản trị viên.');
      return;
    }
    setCreateModalOpen(false);
    setNewName('');
    setNewEmail('');
    setNewPassword('');
    setShowNewPassword(false);
    handleSelectRole('Admin');
    onToast(
      'success',
      `Đã tạo tài khoản quản trị ${newName} (${newEmail}). Phiên làm việc hiện tại vẫn giữ nguyên.`
    );
    loadAll();
  };

  const handleToggleAdminStatus = async (staff: AdminStaffAccount) => {
    setTogglingAdminId(staff.id);
    const res = await toggleAdminStaffStatus(
      staff,
      sessionUser.name,
      sessionUser.id,
      sessionUser.email
    );
    setTogglingAdminId(null);
    if (!res.success) {
      onToast('error', res.error || 'Không thể cập nhật trạng thái quản trị viên.');
      return;
    }
    onToast(
      'success',
      `${staff.isActive ? 'Đã tạm khóa' : 'Đã mở khóa'} tài khoản quản trị ${staff.fullName}.`
    );
    loadAll();
  };

  if (loading && !settings) {
    return (
      <View style={styles.page}>
        <AdminCard style={{ gap: 14 }}>
          <SkeletonBlock width="40%" height={20} />
          <SkeletonBlock height={44} />
          <SkeletonBlock height={44} />
        </AdminCard>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      {error ? (
        <ErrorBanner
          tone={migrationRequired ? 'warning' : 'error'}
          message={error}
          onRetry={loadAll}
        />
      ) : null}

      {/* FULL-WIDTH DEDICATED ADMIN MANAGEMENT SECTION */}
      <AdminCard style={{ padding: 0, overflow: 'hidden' }}>
        <View style={styles.rbacHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
            <View style={styles.shieldBox}>
              <IconShield size={18} color={adminColors.teal} />
            </View>
            <View>
              <Text style={styles.sectionTitle}>Quản lý Quản trị viên</Text>
              <Text style={styles.sectionSub}>
                Danh sách tài khoản vận hành nội bộ tách biệt hoàn toàn khỏi người dùng ứng dụng
                PureSkin
              </Text>
            </View>
          </View>
          <AdminButton
            label="Thêm quản trị viên"
            variant="teal"
            size="sm"
            disabled={migrationRequired}
            onPress={() => setCreateModalOpen(true)}
            leftIcon={<IconPlus size={14} color={adminColors.textWhite} />}
          />
        </View>

        <View style={styles.adminTableHead}>
          <Text style={[styles.th, { flex: 1.4 }]}>HỌ TÊN</Text>
          <Text style={[styles.th, { flex: 1.6 }]}>EMAIL</Text>
          <Text style={[styles.th, { width: 120 }]}>VAI TRÒ</Text>
          <Text style={[styles.th, { width: 130 }]}>TRẠNG THÁI</Text>
          <Text style={[styles.th, { width: 115 }]}>NGÀY TẠO</Text>
          <Text style={[styles.th, { width: 120, textAlign: 'right' }]}>THAO TÁC</Text>
        </View>

        {admins.length === 0 ? (
          <EmptyState
            title="Chưa có tài khoản quản trị viên"
            description="Chạy file supabase/admin_refactor_auth.sql hoặc bấm '+ Thêm quản trị viên'."
          />
        ) : (
          admins.map(a => {
            const isCurrentSelf =
              a.id === sessionUser.id ||
              a.authUserId === sessionUser.id ||
              a.email.toLowerCase() === sessionUser.email.toLowerCase();

            return (
              <View key={a.id} style={styles.staffRow}>
                <View style={[styles.nameCell, { flex: 1.4 }]}>
                  <View style={styles.staffAvatar}>
                    <Text style={styles.staffAvatarText}>{getInitials(a.fullName)}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.cellBold} numberOfLines={1}>
                        {a.fullName}
                      </Text>
                      {isCurrentSelf ? (
                        <View style={styles.selfTag}>
                          <Text style={styles.selfTagText}>Bạn</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.cellSub} numberOfLines={1}>
                      {a.scopeDesc}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.cellRegular, { flex: 1.6 }]} numberOfLines={1}>
                  {a.email}
                </Text>

                <View style={{ width: 120 }}>
                  <View
                    style={[
                      styles.roleBadge,
                      {
                        backgroundColor:
                          a.role === 'Admin'
                            ? adminColors.softMint
                            : a.role === 'Content Ops'
                            ? adminColors.infoBg
                            : adminColors.purpleBg,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.roleBadgeText,
                        {
                          color:
                            a.role === 'Admin'
                              ? adminColors.teal
                              : a.role === 'Content Ops'
                              ? adminColors.infoDark
                              : adminColors.purpleDark,
                        },
                      ]}
                    >
                      {a.role}
                    </Text>
                  </View>
                </View>

                <View style={{ width: 130 }}>
                  <AccountStatusBadge status={a.isActive ? 'Hoạt động' : 'Tạm khóa'} />
                </View>

                <Text style={[styles.cellSub, { width: 115 }]}>{formatDateVi(a.createdAt)}</Text>

                <View style={{ width: 120, alignItems: 'flex-end' }}>
                  {isCurrentSelf ? (
                    <Text style={styles.selfHint}>Đang đăng nhập</Text>
                  ) : (
                    <AdminButton
                      label={a.isActive ? 'Khóa' : 'Mở khóa'}
                      variant={a.isActive ? 'destructive' : 'secondary'}
                      size="sm"
                      loading={togglingAdminId === a.id}
                      onPress={() => handleToggleAdminStatus(a)}
                    />
                  )}
                </View>
              </View>
            );
          })
        )}
      </AdminCard>

      <View style={styles.twoCol}>
        {/* LEFT COLUMN: AI Config + System Limits */}
        <View style={{ flex: 1.35, minWidth: 440, gap: 18 }}>
          {settings ? (
            <AdminCard style={{ gap: 18 }}>
              <View style={styles.sectionHeader}>
                <View>
                  <Text style={styles.sectionTitle}>Cấu hình Mô hình AI & Dự phòng</Text>
                  <Text style={styles.sectionSub}>
                    Điều chỉnh mô hình phân tích da, giới hạn lượt scan mỗi ngày và cơ chế dự phòng
                  </Text>
                </View>
                <AdminButton
                  label="Lưu cấu hình"
                  variant="primary"
                  size="sm"
                  loading={saving}
                  disabled={migrationRequired}
                  onPress={handleSaveSettings}
                />
              </View>

              {/* AI Model Selection */}
              <View style={{ gap: 8 }}>
                <Text style={styles.fieldLabel}>Mô hình AI mặc định</Text>
                <View style={styles.choiceList}>
                  {AI_MODEL_CHOICES.map(model => {
                    const active = settings.aiModel === model;
                    return (
                      <Pressable
                        key={model}
                        onPress={() => setSettings({ ...settings, aiModel: model })}
                        style={[styles.choicePill, active && styles.choicePillActive, webPointer]}
                      >
                        <Text
                          style={[
                            styles.choicePillText,
                            active && { color: adminColors.teal, fontWeight: '600' },
                          ]}
                        >
                          {model}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Fallback Mode */}
              <View style={{ gap: 8 }}>
                <Text style={styles.fieldLabel}>Chế độ Fallback khi API quá tải</Text>
                <View style={styles.choiceList}>
                  {FALLBACK_CHOICES.map(mode => {
                    const active = settings.fallbackMode === mode;
                    return (
                      <Pressable
                        key={mode}
                        onPress={() => setSettings({ ...settings, fallbackMode: mode })}
                        style={[styles.choicePill, active && styles.choicePillActive, webPointer]}
                      >
                        <Text
                          style={[
                            styles.choicePillText,
                            active && { color: adminColors.teal, fontWeight: '600' },
                          ]}
                        >
                          {mode}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Numeric Limits Row */}
              <View style={styles.limitsGrid}>
                <View style={styles.limitBox}>
                  <Text style={styles.fieldLabel}>Giới hạn scan / ngày / user</Text>
                  <View style={styles.stepper}>
                    <Pressable
                      onPress={() =>
                        setSettings({
                          ...settings,
                          dailyScanLimit: Math.max(1, settings.dailyScanLimit - 1),
                        })
                      }
                      style={[styles.stepBtn, webPointer]}
                    >
                      <Text style={styles.stepBtnText}>−</Text>
                    </Pressable>
                    <Text style={styles.stepValue}>{settings.dailyScanLimit} lượt/ngày</Text>
                    <Pressable
                      onPress={() =>
                        setSettings({
                          ...settings,
                          dailyScanLimit: Math.min(50, settings.dailyScanLimit + 1),
                        })
                      }
                      style={[styles.stepBtn, webPointer]}
                    >
                      <Text style={styles.stepBtnText}>+</Text>
                    </Pressable>
                  </View>
                </View>

                <View style={styles.limitBox}>
                  <Text style={styles.fieldLabel}>Thời gian chờ API (giây)</Text>
                  <View style={styles.stepper}>
                    <Pressable
                      onPress={() =>
                        setSettings({
                          ...settings,
                          apiTimeoutSec: Math.max(5, settings.apiTimeoutSec - 5),
                        })
                      }
                      style={[styles.stepBtn, webPointer]}
                    >
                      <Text style={styles.stepBtnText}>−</Text>
                    </Pressable>
                    <Text style={styles.stepValue}>{settings.apiTimeoutSec} giây</Text>
                    <Pressable
                      onPress={() =>
                        setSettings({
                          ...settings,
                          apiTimeoutSec: Math.min(60, settings.apiTimeoutSec + 5),
                        })
                      }
                      style={[styles.stepBtn, webPointer]}
                    >
                      <Text style={styles.stepBtnText}>+</Text>
                    </Pressable>
                  </View>
                </View>
              </View>

              {/* Alert Thresholds */}
              <View style={styles.limitsGrid}>
                <View style={styles.limitBox}>
                  <Text style={styles.fieldLabel}>Ngưỡng độ tin cậy tối thiểu (%)</Text>
                  <TextInput
                    value={String(settings.minImageConfidence)}
                    onChangeText={t =>
                      setSettings({
                        ...settings,
                        minImageConfidence: Math.min(99, Math.max(50, Number(t) || 80)),
                      })
                    }
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>
                <View style={styles.limitBox}>
                  <Text style={styles.fieldLabel}>Ngưỡng cảnh báo tỉ lệ lỗi API (%)</Text>
                  <TextInput
                    value={String(settings.errorRateThreshold)}
                    onChangeText={t =>
                      setSettings({
                        ...settings,
                        errorRateThreshold: Math.max(0.1, Number(t) || 1.5),
                      })
                    }
                    keyboardType="numeric"
                    style={styles.input}
                  />
                </View>
              </View>

              {/* 3 Operational Toggles */}
              <View style={styles.toggleList}>
                <View style={styles.toggleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleTitle}>Tự động tạo chu trình chăm sóc sau khi Scan</Text>
                    <Text style={styles.toggleSub}>
                      Gợi ý chu trình Sáng / Tối dựa trên điểm 7 chỉ số da của người dùng
                    </Text>
                  </View>
                  <AdminToggle
                    value={settings.autoGenerateRoutine}
                    onChange={val => setSettings({ ...settings, autoGenerateRoutine: val })}
                  />
                </View>

                <View style={styles.toggleRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleTitle}>Bộ lọc an toàn & kiểm tra chất lượng ảnh đầu vào</Text>
                    <Text style={styles.toggleSub}>
                      Cảnh báo ảnh thiếu sáng hoặc mờ trước khi gọi API phân tích
                    </Text>
                  </View>
                  <AdminToggle
                    value={settings.sensitiveFilterEnabled}
                    onChange={val => setSettings({ ...settings, sensitiveFilterEnabled: val })}
                  />
                </View>

                <View style={[styles.toggleRow, { borderBottomWidth: 0 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleTitle}>Tự động ghi nhật ký lỗi AI & cảnh báo vận hành</Text>
                    <Text style={styles.toggleSub}>
                      Lưu thông tin độ trễ và lỗi phản hồi để đội ngũ vận hành kiểm tra
                    </Text>
                  </View>
                  <AdminToggle
                    value={settings.autoErrorLogging}
                    onChange={val => setSettings({ ...settings, autoErrorLogging: val })}
                  />
                </View>
              </View>
            </AdminCard>
          ) : null}

          {/* Dedicated Threshold Summary Card (Synced 100% with Figma 05 bottom-left card) */}
          {settings ? (
            <AdminCard style={{ gap: 14 }}>
              <Text style={styles.sectionTitle}>Giới hạn hệ thống & Ngưỡng cảnh báo vận hành</Text>
              <View style={styles.thresholdSummaryGrid}>
                <View style={styles.thresholdTile}>
                  <Text style={styles.thresholdTileLabel}>Giới hạn scan / ngày</Text>
                  <View style={[styles.thresholdPill, { backgroundColor: adminColors.errorBg }]}>
                    <Text style={[styles.thresholdPillText, { color: adminColors.errorDark }]}>
                      {settings.dailyScanLimit} lượt / user
                    </Text>
                  </View>
                  <Text style={styles.thresholdTileHint}>Chống spam & tối ưu quota</Text>
                </View>

                <View style={styles.thresholdTile}>
                  <Text style={styles.thresholdTileLabel}>Độ tin cậy ảnh tối thiểu</Text>
                  <View style={[styles.thresholdPill, { backgroundColor: adminColors.warningBg }]}>
                    <Text style={[styles.thresholdPillText, { color: adminColors.warningDark }]}>
                      &gt;= {settings.minImageConfidence}%
                    </Text>
                  </View>
                  <Text style={styles.thresholdTileHint}>Gắn cờ Cảnh báo nếu ảnh mờ</Text>
                </View>

                <View style={styles.thresholdTile}>
                  <Text style={styles.thresholdTileLabel}>Ngưỡng tỉ lệ lỗi API</Text>
                  <View style={[styles.thresholdPill, { backgroundColor: adminColors.errorBg }]}>
                    <Text style={[styles.thresholdPillText, { color: adminColors.errorDark }]}>
                      &gt; {settings.errorRateThreshold}% / 15p
                    </Text>
                  </View>
                  <Text style={styles.thresholdTileHint}>Gửi cảnh báo vận hành</Text>
                </View>
              </View>
            </AdminCard>
          ) : null}
        </View>

        {/* RIGHT COLUMN: Live Connection Status + Audit Logs */}
        <View style={{ flex: 1, minWidth: 340, gap: 18 }}>
          <AdminCard style={{ gap: 14 }}>
            <View style={styles.sectionHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                <IconDatabase size={18} color={adminColors.teal} />
                <View>
                  <Text style={styles.sectionTitle}>Trạng thái kết nối Supabase & API</Text>
                  <Text style={styles.sectionSub}>Kiểm tra ping trực tiếp tới máy chủ dữ liệu</Text>
                </View>
              </View>
              <AdminButton
                label="Kiểm tra lại toàn bộ kết nối"
                variant="mintOutline"
                size="sm"
                loading={pinging}
                onPress={handlePing}
                leftIcon={<IconRefresh size={13} color={adminColors.teal} />}
              />
            </View>

            <View style={{ gap: 10 }}>
              {services.map(s => (
                <View key={s.id} style={styles.serviceCard}>
                  <View style={styles.serviceTop}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View
                        style={[
                          styles.statusDot,
                          {
                            backgroundColor: s.healthy
                              ? adminColors.success
                              : adminColors.warning,
                          },
                        ]}
                      />
                      <Text style={styles.cellBold}>{s.name}</Text>
                    </View>
                    <View
                      style={[
                        styles.roleBadge,
                        {
                          backgroundColor: s.healthy
                            ? adminColors.successBg
                            : adminColors.warningBg,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.roleBadgeText,
                          {
                            color: s.healthy
                              ? adminColors.successDark
                              : adminColors.warningDark,
                          },
                        ]}
                      >
                        {s.metric}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.cellSub}>{s.detail}</Text>
                </View>
              ))}
            </View>
          </AdminCard>

          {/* Operational Audit Logs */}
          <AdminCard style={{ gap: 14 }}>
            <View>
              <Text style={styles.sectionTitle}>Nhật ký thao tác vận hành</Text>
              <Text style={styles.sectionSub}>
                Lịch sử thay đổi cấu hình, cấp quyền quản trị và cập nhật danh mục
              </Text>
            </View>

            {auditLogs.length === 0 ? (
              <EmptyState
                title="Chưa có nhật ký thao tác"
                description="Mọi thay đổi của quản trị viên sẽ được lưu tự động vào bảng admin_audit_logs."
              />
            ) : (
              <View style={{ gap: 10 }}>
                {auditLogs.slice(0, 12).map(log => (
                  <View key={log.id} style={styles.auditRow}>
                    <View style={styles.auditDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.auditText}>
                        <Text style={{ fontWeight: '700' }}>{log.actorName}</Text> · {log.actionText}
                      </Text>
                      <Text style={styles.auditTime}>{formatRelativeTimeVi(log.createdAt)}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </AdminCard>
        </View>
      </View>

      {/* CREATE NEW ADMIN MODAL */}
      <AdminModal
        visible={createModalOpen}
        title="Thêm quản trị viên mới"
        subtitle="Tạo tài khoản Supabase Auth riêng biệt (is_admin=true) — không tạo hồ sơ người dùng app và không làm ngắt phiên đăng nhập hiện tại."
        width={540}
        onClose={() => setCreateModalOpen(false)}
        footer={
          <>
            <AdminButton
              label="Hủy"
              variant="secondary"
              onPress={() => setCreateModalOpen(false)}
            />
              <AdminButton
                label="Tạo quản trị viên"
                variant="teal"
                loading={creatingAdmin}
                onPress={handleCreateAdmin}
              />
          </>
        }
      >
        <View style={styles.formField}>
          <Text style={styles.fieldLabel}>Họ và tên *</Text>
          <TextInput
            value={newName}
            onChangeText={setNewName}
            placeholder="Nguyễn Minh Anh"
            placeholderTextColor={adminColors.textLight}
            style={styles.input}
          />
        </View>

        <View style={styles.formField}>
          <Text style={styles.fieldLabel}>Email đăng nhập *</Text>
          <TextInput
            value={newEmail}
            onChangeText={setNewEmail}
            placeholder="ops@pureskin.vn"
            placeholderTextColor={adminColors.textLight}
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
          />
        </View>

        <View style={styles.formField}>
          <Text style={styles.fieldLabel}>Mật khẩu khởi tạo * (tối thiểu 8 ký tự)</Text>
          <View style={styles.passwordInputWrap}>
            <TextInput
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="Nhập mật khẩu mạnh cho tài khoản quản trị"
              placeholderTextColor={adminColors.textLight}
              secureTextEntry={!showNewPassword}
              style={styles.passwordInputInner}
            />
            <Pressable
              onPress={() => setShowNewPassword(p => !p)}
              style={[styles.eyeBtn, webPointer]}
            >
              {showNewPassword ? (
                <IconEyeOff size={16} color={adminColors.textSubtle} />
              ) : (
                <IconEye size={16} color={adminColors.textSubtle} />
              )}
            </Pressable>
          </View>
        </View>

        <View style={styles.formField}>
          <Text style={styles.fieldLabel}>Vai trò vận hành</Text>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {(['Admin', 'Content Ops', 'System Ops'] as const).map(r => (
              <Pressable
                key={r}
                onPress={() => handleSelectRole(r)}
                style={[styles.choicePill, newRole === r && styles.choicePillActive, webPointer]}
              >
                <Text
                  style={[
                    styles.choicePillText,
                    newRole === r && { color: adminColors.teal, fontWeight: '600' },
                  ]}
                >
                  {r}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.formField}>
          <Text style={styles.fieldLabel}>Phạm vi phụ trách</Text>
          <TextInput value={newScope} onChangeText={setNewScope} style={styles.input} />
        </View>
      </AdminModal>
    </View>
  );
};

const styles = StyleSheet.create({
  page: {
    gap: 18,
    paddingBottom: 32,
  },
  twoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 18,
    alignItems: 'flex-start',
  },
  thresholdSummaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  thresholdTile: {
    flex: 1,
    minWidth: 160,
    backgroundColor: adminColors.canvas,
    borderWidth: 1,
    borderColor: adminColors.borderSubtle,
    borderRadius: adminRadius.lg,
    padding: 14,
    gap: 8,
  },
  thresholdTileLabel: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '600',
    color: adminColors.textSecondary,
  },
  thresholdPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: adminRadius.md,
  },
  thresholdPillText: {
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '700',
  },
  thresholdTileHint: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    color: adminColors.textLight,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  shieldBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: adminColors.softMint,
    borderWidth: 1,
    borderColor: adminColors.mintBorderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontFamily: adminFont.family,
    fontSize: 15.5,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  sectionSub: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    color: adminColors.textSubtle,
    marginTop: 2,
  },
  adminTableHead: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: adminColors.surfaceSubtle,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.border,
    gap: 12,
  },
  th: {
    fontFamily: adminFont.family,
    fontSize: 11,
    fontWeight: '700',
    color: adminColors.textSubtle,
    letterSpacing: 0.4,
  },
  fieldLabel: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '600',
    color: adminColors.textSecondary,
  },
  choiceList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choicePill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: adminRadius.input,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surfaceSubtle,
  },
  choicePillActive: {
    backgroundColor: adminColors.softMint,
    borderColor: adminColors.teal,
  },
  choicePillText: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    color: adminColors.textSecondary,
  },
  limitsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  limitBox: {
    flex: 1,
    minWidth: 200,
    gap: 6,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 40,
    borderRadius: adminRadius.input,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surfaceSubtle,
    paddingHorizontal: 6,
  },
  stepBtn: {
    width: 30,
    height: 28,
    borderRadius: 7,
    backgroundColor: adminColors.surface,
    borderWidth: 1,
    borderColor: adminColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontFamily: adminFont.family,
    fontSize: 16,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  stepValue: {
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '700',
    color: adminColors.teal,
  },
  input: {
    height: 40,
    borderRadius: adminRadius.input,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surfaceSubtle,
    paddingHorizontal: 12,
    fontFamily: adminFont.family,
    fontSize: 13,
    color: adminColors.textPrimary,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  passwordInputWrap: {
    height: 40,
    borderRadius: adminRadius.input,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surfaceSubtle,
    paddingLeft: 12,
    paddingRight: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  passwordInputInner: {
    flex: 1,
    height: '100%',
    fontFamily: adminFont.family,
    fontSize: 13,
    color: adminColors.textPrimary,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  eyeBtn: {
    width: 28,
    height: 28,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleList: {
    borderTopWidth: 1,
    borderTopColor: adminColors.borderSubtle,
    paddingTop: 6,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
  },
  toggleTitle: {
    fontFamily: adminFont.family,
    fontSize: 13.5,
    fontWeight: '600',
    color: adminColors.textPrimary,
  },
  toggleSub: {
    fontFamily: adminFont.family,
    fontSize: 12,
    color: adminColors.textSubtle,
    marginTop: 2,
  },
  rbacHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
    gap: 12,
    flexWrap: 'wrap',
  },
  staffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
  },
  nameCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  staffAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: adminColors.softMint,
    borderWidth: 1,
    borderColor: adminColors.mintBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  staffAvatarText: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '700',
    color: adminColors.teal,
  },
  selfTag: {
    backgroundColor: adminColors.softMint,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  selfTagText: {
    fontFamily: adminFont.family,
    fontSize: 10.5,
    fontWeight: '700',
    color: adminColors.teal,
  },
  selfHint: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '500',
    color: adminColors.textLight,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: adminRadius.full,
  },
  roleBadgeText: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    fontWeight: '600',
  },
  serviceCard: {
    padding: 14,
    borderRadius: adminRadius.lg,
    borderWidth: 1,
    borderColor: adminColors.borderSubtle,
    backgroundColor: adminColors.surfaceSubtle,
    gap: 6,
  },
  serviceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  auditRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
  },
  auditDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: adminColors.teal,
    marginTop: 6,
  },
  auditText: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    color: adminColors.textPrimary,
    lineHeight: 18,
  },
  auditTime: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    color: adminColors.textLight,
    marginTop: 2,
  },
  cellBold: {
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '600',
    color: adminColors.textPrimary,
  },
  cellRegular: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    color: adminColors.textSecondary,
  },
  cellSub: {
    fontFamily: adminFont.family,
    fontSize: 12,
    color: adminColors.textSubtle,
  },
  formField: {
    gap: 6,
  },
});
