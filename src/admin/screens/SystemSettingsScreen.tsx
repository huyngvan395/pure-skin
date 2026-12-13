import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';
import {
  IconCheckCircle,
  IconChevronDown,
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
  'gpt-4o-mini',
  'gpt-4o',
];

const FALLBACK_CHOICES = [
  'Chỉ dùng kết quả phân tích cloud',
  'Thử lại 2 lần trước khi báo lỗi',
];

export interface SystemSettingsScreenProps {
  sessionUser: AdminSessionUser;
  syncVersion?: number;
  onRegisterExporter: (fn: () => void) => void;
  onRegisterSettingsActions?: (actions: { reset: () => void; save: () => void }) => void;
  onSavingChange?: (saving: boolean) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const SystemSettingsScreen: React.FC<SystemSettingsScreenProps> = ({
  sessionUser,
  syncVersion = 0,
  onRegisterExporter,
  onRegisterSettingsActions,
  onSavingChange,
  onToast,
}) => {
  const [loading, setLoading] = useState(true);
  const [pinging, setPinging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [openSelect, setOpenSelect] = useState<'model' | 'fallback' | null>(null);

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

  const isDirtyRef = useRef(false);
  const createModalOpenRef = useRef(false);

  useEffect(() => {
    createModalOpenRef.current = createModalOpen;
  }, [createModalOpen]);

  const updateSettingsDraft = useCallback(
    (patch: Partial<AdminSystemSettings>) => {
      isDirtyRef.current = true;
      setSettings(prev => (prev ? { ...prev, ...patch } : prev));
    },
    []
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchSystemSettingsBundle();
    isDirtyRef.current = false;
    setSettings(res.settings);
    setAdmins(res.admins);
    setAuditLogs(res.auditLogs);
    setServices(res.services);
    setMigrationRequired(res.migrationRequired);
    setError(res.error);
    setLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchSystemSettingsBundle().then(res => {
      if (cancelled) return;
      isDirtyRef.current = false;
      setSettings(res.settings);
      setAdmins(res.admins);
      setAuditLogs(res.auditLogs);
      setServices(res.services);
      setMigrationRequired(res.migrationRequired);
      setError(res.error);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (syncVersion <= 0 || createModalOpenRef.current) return;
    let cancelled = false;
    fetchSystemSettingsBundle().then(res => {
      if (cancelled || createModalOpenRef.current) return;
      if (!isDirtyRef.current) {
        setSettings(res.settings);
      }
      setAdmins(res.admins);
      setAuditLogs(res.auditLogs);
      setServices(res.services);
      setMigrationRequired(res.migrationRequired);
      setError(res.error);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [syncVersion]);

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
    onSavingChange?.(true);
    const res = await saveSystemSettings(settings, sessionUser.name);
    onSavingChange?.(false);
    if (!res.success) {
      onToast('error', res.error || 'Không thể lưu cấu hình hệ thống.');
      return;
    }
    onToast('success', 'Đã lưu cấu hình AI & giới hạn hệ thống lên Supabase.');
    loadAll();
  }, [settings, sessionUser.name, onSavingChange, onToast, loadAll]);

  const handleResetDefaults = useCallback(() => {
    isDirtyRef.current = true;
    setSettings(prev =>
      prev
        ? {
            ...prev,
            aiModel: 'gpt-4o-mini',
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
        {/* LEFT COLUMN: AI Config + System Limits (1:1 Figma Screen 05) */}
        <View style={{ flex: 1.35, minWidth: 440, gap: 18 }}>
          {settings ? (
            <AdminCard style={{ gap: 18, zIndex: 20 }}>
              <Text style={styles.sectionTitle}>Cấu hình AI Model & Cơ chế Fallback</Text>

              {/* Row 1: AI Model + Fallback Dropdowns side by side */}
              <View style={[styles.limitsGrid, { zIndex: 30 }]}>
                <View style={[styles.limitBox, { position: 'relative' as any, zIndex: 32 }]}>
                  <Text style={styles.fieldLabel}>AI Model chính</Text>
                  <Pressable
                    onPress={() => setOpenSelect(prev => (prev === 'model' ? null : 'model'))}
                    style={[styles.selectBox, webPointer]}
                  >
                    <Text style={styles.selectBoxText} numberOfLines={1}>
                      {settings.aiModel}
                    </Text>
                    <IconChevronDown size={15} color={adminColors.textSubtle} />
                  </Pressable>
                  {openSelect === 'model' ? (
                    <View style={styles.selectMenu}>
                      {AI_MODEL_CHOICES.map(model => {
                        const active = settings.aiModel === model;
                        return (
                          <Pressable
                            key={model}
                            onPress={() => {
                              updateSettingsDraft({ aiModel: model });
                              setOpenSelect(null);
                            }}
                            style={[styles.selectItem, active && styles.selectItemActive, webPointer]}
                          >
                            <Text
                              style={[
                                styles.selectItemText,
                                active && { color: adminColors.teal, fontWeight: '600' },
                              ]}
                            >
                              {model}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                </View>

                <View style={[styles.limitBox, { position: 'relative' as any, zIndex: 31 }]}>
                  <Text style={styles.fieldLabel}>Cơ chế Fallback khi lỗi API</Text>
                  <Pressable
                    onPress={() => setOpenSelect(prev => (prev === 'fallback' ? null : 'fallback'))}
                    style={[styles.selectBox, webPointer]}
                  >
                    <Text style={styles.selectBoxText} numberOfLines={1}>
                      {settings.fallbackMode}
                    </Text>
                    <IconChevronDown size={15} color={adminColors.textSubtle} />
                  </Pressable>
                  {openSelect === 'fallback' ? (
                    <View style={styles.selectMenu}>
                      {FALLBACK_CHOICES.map(mode => {
                        const active = settings.fallbackMode === mode;
                        return (
                          <Pressable
                            key={mode}
                            onPress={() => {
                              updateSettingsDraft({ fallbackMode: mode });
                              setOpenSelect(null);
                            }}
                            style={[styles.selectItem, active && styles.selectItemActive, webPointer]}
                          >
                            <Text
                              style={[
                                styles.selectItemText,
                                active && { color: adminColors.teal, fontWeight: '600' },
                              ]}
                            >
                              {mode}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                </View>
              </View>

              {/* Row 2: Daily Scan Limit (with Mint Progress Track) + API Timeout */}
              <View style={styles.limitsGrid}>
                <View style={styles.limitBox}>
                  <View style={styles.limitHeaderRow}>
                    <Text style={styles.fieldLabel}>Giới hạn lượt scan / ngày / user</Text>
                    <Text style={styles.limitValueTeal}>{settings.dailyScanLimit} lượt / ngày</Text>
                  </View>
                  <View style={styles.stepper}>
                    <Pressable
                      onPress={() =>
                        updateSettingsDraft({
                          dailyScanLimit: Math.max(1, settings.dailyScanLimit - 1),
                        })
                      }
                      style={[styles.stepBtn, webPointer]}
                    >
                      <Text style={styles.stepBtnText}>−</Text>
                    </Pressable>
                    <View style={styles.sliderTrack}>
                      <View
                        style={[
                          styles.sliderFill,
                          {
                            width: `${Math.min(100, Math.max(8, (settings.dailyScanLimit / 30) * 100))}%` as any,
                          },
                        ]}
                      />
                    </View>
                    <Pressable
                      onPress={() =>
                        updateSettingsDraft({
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
                  <Text style={styles.fieldLabel}>Thời gian phản hồi tối đa</Text>
                  <View style={styles.stepper}>
                    <Pressable
                      onPress={() =>
                        updateSettingsDraft({
                          apiTimeoutSec: Math.max(5, settings.apiTimeoutSec - 5),
                        })
                      }
                      style={[styles.stepBtn, webPointer]}
                    >
                      <Text style={styles.stepBtnText}>−</Text>
                    </Pressable>
                    <Text style={styles.stepValue}>
                      {settings.apiTimeoutSec} giây{settings.apiTimeoutSec === 15 ? ' (Khuyến nghị)' : ''}
                    </Text>
                    <Pressable
                      onPress={() =>
                        updateSettingsDraft({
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

              {/* 3 Operational Toggles (1:1 Figma Screen 05 Copy & Card Rows) */}
              <View style={styles.toggleCardList}>
                <View style={styles.toggleCardRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleTitle}>
                      Tự động tạo chu trình Sáng / Tối / Tuần sau khi scan
                    </Text>
                    <Text style={styles.toggleSub}>
                      Áp dụng trực tiếp vào chu trình chăm sóc hàng ngày của người dùng
                    </Text>
                  </View>
                  <AdminToggle
                    value={settings.autoGenerateRoutine}
                    onChange={val => updateSettingsDraft({ autoGenerateRoutine: val })}
                  />
                </View>

                <View style={styles.toggleCardRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleTitle}>
                      Bật bộ lọc an toàn hoạt chất cho nhóm Da nhạy cảm
                    </Text>
                    <Text style={styles.toggleSub}>
                      Hạn chế tự động gợi ý Retinol nồng độ cao hoặc BHA 2% khi độ nhạy cảm cao
                    </Text>
                  </View>
                  <AdminToggle
                    value={settings.sensitiveFilterEnabled}
                    onChange={val => updateSettingsDraft({ sensitiveFilterEnabled: val })}
                  />
                </View>

                <View style={styles.toggleCardRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.toggleTitle}>
                      Tự động lưu log chi tiết khi phiên AI gặp cảnh báo hoặc lỗi
                    </Text>
                    <Text style={styles.toggleSub}>
                      Ghi nhận payload và mã lỗi API để đội kỹ thuật xử lý nhanh
                    </Text>
                  </View>
                  <AdminToggle
                    value={settings.autoErrorLogging}
                    onChange={val => updateSettingsDraft({ autoErrorLogging: val })}
                  />
                </View>
              </View>
            </AdminCard>
          ) : null}

          {/* Dedicated Threshold Summary Card (Interactive 3 Tiles synced 100% with Figma 05) */}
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
                  <View style={styles.thresholdInlineRow}>
                    <View style={[styles.thresholdPill, { backgroundColor: adminColors.warningBg }]}>
                      <Text style={[styles.thresholdPillText, { color: adminColors.warningDark }]}>
                        &gt;= {settings.minImageConfidence}%
                      </Text>
                    </View>
                    <View style={styles.miniStepper}>
                      <Pressable
                        onPress={() =>
                          updateSettingsDraft({
                            minImageConfidence: Math.max(50, settings.minImageConfidence - 5),
                          })
                        }
                        style={[styles.miniStepBtn, webPointer]}
                      >
                        <Text style={styles.miniStepText}>−</Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          updateSettingsDraft({
                            minImageConfidence: Math.min(99, settings.minImageConfidence + 5),
                          })
                        }
                        style={[styles.miniStepBtn, webPointer]}
                      >
                        <Text style={styles.miniStepText}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                  <Text style={styles.thresholdTileHint}>Gắn cờ Cảnh báo nếu ảnh mờ</Text>
                </View>

                <View style={styles.thresholdTile}>
                  <Text style={styles.thresholdTileLabel}>Ngưỡng tỉ lệ lỗi API</Text>
                  <View style={styles.thresholdInlineRow}>
                    <View style={[styles.thresholdPill, { backgroundColor: adminColors.errorBg }]}>
                      <Text style={[styles.thresholdPillText, { color: adminColors.errorDark }]}>
                        &gt; {settings.errorRateThreshold}% / 15p
                      </Text>
                    </View>
                    <View style={styles.miniStepper}>
                      <Pressable
                        onPress={() =>
                          updateSettingsDraft({
                            errorRateThreshold: Math.max(
                              0.5,
                              Number((settings.errorRateThreshold - 0.5).toFixed(1))
                            ),
                          })
                        }
                        style={[styles.miniStepBtn, webPointer]}
                      >
                        <Text style={styles.miniStepText}>−</Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          updateSettingsDraft({
                            errorRateThreshold: Math.min(
                              10,
                              Number((settings.errorRateThreshold + 0.5).toFixed(1))
                            ),
                          })
                        }
                        style={[styles.miniStepBtn, webPointer]}
                      >
                        <Text style={styles.miniStepText}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                  <Text style={styles.thresholdTileHint}>Gửi cảnh báo vận hành</Text>
                </View>
              </View>
            </AdminCard>
          ) : null}
        </View>

        {/* RIGHT COLUMN: Live Connection Status (5 Services) + Operational Audit Logs (1:1 Figma 05) */}
        <View style={{ flex: 1, minWidth: 340, gap: 18 }}>
          <AdminCard style={{ gap: 14 }}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Trạng thái kết nối Supabase & API</Text>
              <View
                style={[
                  styles.healthPill,
                  {
                    backgroundColor: services.every(s => s.healthy)
                      ? adminColors.softMint
                      : adminColors.warningBg,
                  },
                ]}
              >
                <View
                  style={[
                    styles.statusDotSm,
                    {
                      backgroundColor: services.every(s => s.healthy)
                        ? adminColors.success
                        : adminColors.warning,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.healthPillText,
                    {
                      color: services.every(s => s.healthy)
                        ? adminColors.teal
                        : adminColors.warningDark,
                    },
                  ]}
                >
                  {services.filter(s => s.healthy).length}/{services.length}{' '}
                  {services.every(s => s.healthy) ? 'Ổn định' : 'Cảnh báo'}
                </Text>
              </View>
            </View>

            <View style={{ gap: 10 }}>
              {services.map(s => (
                <View key={s.id} style={styles.serviceCard}>
                  <View style={styles.serviceTop}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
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
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.cellBold} numberOfLines={1}>
                          {s.name}
                        </Text>
                        <Text style={styles.serviceDetail} numberOfLines={1}>
                          {s.detail}
                        </Text>
                      </View>
                    </View>
                    <Text
                      style={[
                        styles.serviceMetricText,
                        {
                          color: s.healthy ? adminColors.teal : adminColors.warningDark,
                        },
                      ]}
                    >
                      {s.metric}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            <AdminButton
              label="Kiểm tra lại toàn bộ kết nối"
              variant="mintOutline"
              size="md"
              loading={pinging}
              onPress={handlePing}
              leftIcon={<IconRefresh size={13} color={adminColors.teal} />}
              style={{ width: '100%' }}
            />
          </AdminCard>

          {/* Operational Audit Logs (Soft rounded cards matching Figma 05) */}
          <AdminCard style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <IconCheckCircle size={16} color={adminColors.teal} />
              <Text style={styles.sectionTitle}>Nhật ký thao tác vận hành</Text>
            </View>

            {auditLogs.length === 0 ? (
              <EmptyState
                title="Chưa có nhật ký thao tác"
                description="Mọi thay đổi của quản trị viên sẽ được lưu tự động vào bảng admin_audit_logs."
              />
            ) : (
              <View style={{ gap: 10 }}>
                {auditLogs.slice(0, 8).map(log => (
                  <View key={log.id} style={styles.auditCard}>
                    <Text style={styles.auditMetaTeal}>
                      {formatRelativeTimeVi(log.createdAt)} · {log.actorName}
                    </Text>
                    <Text style={styles.auditText}>{log.actionText}</Text>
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
  selectBox: {
    height: 40,
    borderRadius: adminRadius.input,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surfaceSubtle,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectBoxText: {
    flex: 1,
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '500',
    color: adminColors.textPrimary,
  },
  selectMenu: {
    position: 'absolute' as any,
    top: 68,
    left: 0,
    right: 0,
    backgroundColor: adminColors.surface,
    borderRadius: adminRadius.lg,
    borderWidth: 1,
    borderColor: adminColors.border,
    padding: 5,
    gap: 2,
    zIndex: 60,
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '0 10px 28px rgba(15, 23, 42, 0.12)' } as any)
      : {}),
  },
  selectItem: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: adminRadius.sm,
  },
  selectItemActive: {
    backgroundColor: adminColors.softMint,
  },
  selectItemText: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    color: adminColors.textSecondary,
  },
  limitHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  limitValueTeal: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '700',
    color: adminColors.teal,
  },
  sliderTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: adminColors.border,
    marginHorizontal: 10,
    overflow: 'hidden',
  },
  sliderFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: adminColors.primary,
  },
  toggleCardList: {
    gap: 10,
  },
  toggleCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: adminRadius.lg,
    borderWidth: 1,
    borderColor: adminColors.borderSubtle,
    backgroundColor: adminColors.surfaceSubtle,
  },
  thresholdInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  miniStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  miniStepBtn: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniStepText: {
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '700',
    color: adminColors.textSecondary,
  },
  healthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: adminRadius.full,
  },
  statusDotSm: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  healthPillText: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    fontWeight: '700',
  },
  serviceDetail: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    color: adminColors.textSubtle,
    marginTop: 2,
  },
  serviceMetricText: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '700',
  },
  auditCard: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: adminRadius.lg,
    borderWidth: 1,
    borderColor: adminColors.borderSubtle,
    backgroundColor: adminColors.surfaceSubtle,
    gap: 3,
  },
  auditMetaTeal: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    fontWeight: '700',
    color: adminColors.teal,
  },
  formField: {
    gap: 6,
  },
});
