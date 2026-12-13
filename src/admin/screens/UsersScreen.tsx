import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';
import {
  IconChevronDown,
  IconDrop,
  IconEye,
  IconMoon,
  IconSearch,
} from '../components/AdminIcons';
import {
  AccountStatusBadge,
  AdminButton,
  AdminCard,
  AiStatusBadge,
  DetailDrawer,
  EmptyState,
  ErrorBanner,
  SkeletonBlock,
  SkinTypeTag,
} from '../components/AdminUI';
import {
  fetchUserDetail,
  fetchUsers,
  sendUserSystemNotification,
  updateUserAccountStatus,
} from '../services/adminService';
import {
  adminColors,
  adminFont,
  adminRadius,
  getAvatarPalette,
  getInitials,
} from '../theme/adminTheme';
import {
  AccountStatus,
  AdminSessionUser,
  AdminUserDetailPayload,
  AdminUserRecord,
} from '../types';
import { exportToCsv, formatDateVi, formatRelativeTimeVi } from '../utils/csvExport';

const webPointer: ViewStyle = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};

const SKIN_FILTERS = ['Tất cả', 'Da dầu', 'Da hỗn hợp', 'Da khô', 'Da nhạy cảm', 'Da thường'];
const SENSITIVITY_FILTERS = [
  'Tất cả',
  'Rất nhạy cảm',
  'Hơi nhạy cảm',
  'Da thường',
  'Không chắc',
  'Ít nhạy cảm',
  'Thỉnh thoảng',
];
const STATUS_FILTERS: ('Tất cả' | AccountStatus)[] = [
  'Tất cả',
  'Hoạt động',
  'Tạm khóa',
  'Chưa kích hoạt',
];
const PAGE_SIZE = 8;

export interface UsersScreenProps {
  sessionUser: AdminSessionUser;
  globalSearch: string;
  syncVersion?: number;
  onRegisterExporter: (fn: () => void) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const UsersScreen: React.FC<UsersScreenProps> = ({
  sessionUser,
  globalSearch,
  syncVersion = 0,
  onRegisterExporter,
  onToast,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);

  const [localSearch, setLocalSearch] = useState('');
  const [skinFilter, setSkinFilter] = useState('Tất cả');
  const [sensitivityFilter, setSensitivityFilter] = useState('Tất cả');
  const [statusFilter, setStatusFilter] = useState<'Tất cả' | AccountStatus>('Tất cả');
  const [openDropdown, setOpenDropdown] = useState<'skin' | 'sensitivity' | 'status' | null>(null);
  const [page, setPage] = useState(1);

  // Detail Drawer state
  const [selectedUser, setSelectedUser] = useState<AdminUserRecord | null>(null);
  const selectedUserRef = useRef<AdminUserRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<AdminUserDetailPayload | null>(null);
  const [drawerTab, setDrawerTab] = useState<'profile' | 'scans' | 'journals'>('profile');
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [notifyText, setNotifyText] = useState('');
  const [notifySending, setNotifySending] = useState(false);

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchUsers();
    setUsers(res.users);
    setError(res.error);
    setLoading(false);
  }, []);

  const [weekAgoMs] = useState(() => Date.now() - 7 * 86400000);

  useEffect(() => {
    let cancelled = false;
    fetchUsers().then(res => {
      if (cancelled) return;
      setUsers(res.users);
      setError(res.error);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (syncVersion <= 0) return;
    let cancelled = false;
    fetchUsers().then(async res => {
      if (cancelled) return;
      setUsers(res.users);
      setError(res.error);
      setLoading(false);
      const openUser = selectedUserRef.current;
      if (openUser) {
        const fresh = res.users.find(u => u.id === openUser.id);
        if (fresh) {
          setSelectedUser(fresh);
          const detailRes = await fetchUserDetail(fresh);
          if (!cancelled && selectedUserRef.current?.id === fresh.id) {
            setDetailData(detailRes.detail);
          }
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [syncVersion]);

  const combinedSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      if (skinFilter !== 'Tất cả' && !u.skinType.toLowerCase().includes(skinFilter.toLowerCase())) {
        return false;
      }
      if (
        sensitivityFilter !== 'Tất cả' &&
        !u.sensitivity.toLowerCase().includes(sensitivityFilter.toLowerCase())
      ) {
        return false;
      }
      if (statusFilter !== 'Tất cả' && u.accountStatus !== statusFilter) {
        return false;
      }
      if (combinedSearch) {
        const hay = `${u.fullName} ${u.email} ${u.skinType} ${u.sensitivity} ${u.location} ${u.concerns.join(' ')}`.toLowerCase();
        if (!hay.includes(combinedSearch)) return false;
      }
      return true;
    });
  }, [users, skinFilter, sensitivityFilter, statusFilter, combinedSearch]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedUsers = filteredUsers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    onRegisterExporter(() => {
      const rows = filteredUsers.map(u => [
        u.fullName,
        u.email,
        u.skinType,
        u.sensitivity,
        u.scanCount,
        u.journalCount,
        u.joinedDate || formatDateVi(u.createdAt),
        u.accountStatus,
      ]);
      exportToCsv(
        `pureskin-ho-so-nguoi-dung-${new Date().toISOString().slice(0, 10)}.csv`,
        [
          'Người dùng',
          'Email',
          'Loại da',
          'Độ nhạy cảm',
          'Số scan',
          'Nhật ký',
          'Tham gia',
          'Trạng thái',
        ],
        rows
      );
      onToast('success', `Đã xuất ${filteredUsers.length} hồ sơ người dùng (CSV UTF-8).`);
    });
  }, [filteredUsers, onRegisterExporter, onToast]);

  const openDrawer = async (user: AdminUserRecord) => {
    setSelectedUser(user);
    setDrawerTab('profile');
    setDetailData(null);
    setNotifyText('');
    setDetailLoading(true);
    const res = await fetchUserDetail(user);
    setDetailData(res.detail);
    setDetailLoading(false);
    if (res.error) onToast('error', res.error);
  };

  const handleToggleLock = async () => {
    if (!selectedUser) return;
    const nextStatus: AccountStatus =
      selectedUser.accountStatus === 'Tạm khóa' ? 'Hoạt động' : 'Tạm khóa';
    setStatusUpdating(true);
    const res = await updateUserAccountStatus(
      selectedUser.id,
      selectedUser.fullName,
      nextStatus,
      sessionUser.name
    );
    setStatusUpdating(false);

    if (!res.success) {
      onToast('error', res.error || 'Không thể cập nhật trạng thái tài khoản.');
      return;
    }

    const updated = { ...selectedUser, accountStatus: nextStatus };
    setSelectedUser(updated);
    setUsers(prev => prev.map(u => (u.id === updated.id ? updated : u)));
    onToast(
      'success',
      `Đã chuyển tài khoản ${updated.fullName} sang trạng thái "${nextStatus}".`
    );
  };

  const handleSendNotification = async () => {
    if (!selectedUser) return;
    const msg =
      notifyText.trim() ||
      'Hệ thống PureSkin nhắc bạn cập nhật nhật ký chăm sóc da và kiểm tra chu trình hôm nay.';
    setNotifySending(true);
    const res = await sendUserSystemNotification(
      selectedUser.id,
      selectedUser.fullName,
      msg,
      sessionUser.name
    );
    setNotifySending(false);
    if (!res.success) {
      onToast('error', res.error || 'Không thể gửi thông báo hệ thống.');
      return;
    }
    setNotifyText('');
    onToast('success', `Đã gửi thông báo hệ thống đến ${selectedUser.fullName}.`);
  };

  const summaryStats = useMemo(() => {
    const total = users.length;
    const withScans = users.filter(u => u.scanCount > 0).length;
    const totalJournals = users.reduce((acc, u) => acc + u.journalCount, 0);
    const locked = users.filter(u => u.accountStatus === 'Tạm khóa').length;
    const scannedPct = total > 0 ? Math.round((withScans / total) * 100) : 0;
    const lockedPct = total > 0 ? ((locked / total) * 100).toFixed(1) : '0.0';
    const joinedThisWeek = users.filter(u => {
      const t = Date.parse(u.createdAt);
      return !Number.isNaN(t) && t >= weekAgoMs;
    }).length;
    const avgJournalsPerUser = total > 0 ? (totalJournals / total).toFixed(1) : '0.0';
    return {
      total,
      withScans,
      scannedPct,
      totalJournals,
      locked,
      lockedPct,
      joinedThisWeek,
      avgJournalsPerUser,
    };
  }, [users, weekAgoMs]);

  const latestScan = detailData?.scans?.[0] || null;
  const resetFilters = () => {
    setLocalSearch('');
    setSkinFilter('Tất cả');
    setSensitivityFilter('Tất cả');
    setStatusFilter('Tất cả');
    setOpenDropdown(null);
    setPage(1);
  };

  return (
    <View style={styles.page}>
      {/* 4 Summary Counter Cards (1:1 Figma Screen 02) */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Tổng hồ sơ người dùng</Text>
          <View style={styles.summaryBottom}>
            <Text style={styles.summaryVal}>{summaryStats.total.toLocaleString('vi-VN')}</Text>
            <View style={[styles.summaryBadge, { backgroundColor: adminColors.softMint }]}>
              <Text style={[styles.summaryBadgeText, { color: adminColors.teal }]}>
                {summaryStats.joinedThisWeek > 0
                  ? `+${summaryStats.joinedThisWeek} tuần này`
                  : 'App PureSkin'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Đã quét khuôn mặt AI</Text>
          <View style={styles.summaryBottom}>
            <Text style={styles.summaryVal}>{summaryStats.withScans.toLocaleString('vi-VN')}</Text>
            <View style={[styles.summaryBadge, { backgroundColor: adminColors.infoBg }]}>
              <Text style={[styles.summaryBadgeText, { color: adminColors.infoDark }]}>
                {summaryStats.scannedPct}% người dùng
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Nhật ký hoạt động (7 ngày)</Text>
          <View style={styles.summaryBottom}>
            <Text style={styles.summaryVal}>
              {summaryStats.totalJournals.toLocaleString('vi-VN')}
            </Text>
            <View style={[styles.summaryBadge, { backgroundColor: adminColors.purpleBg }]}>
              <Text style={[styles.summaryBadgeText, { color: adminColors.purpleDark }]}>
                TB {summaryStats.avgJournalsPerUser} bài/user
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Tài khoản tạm khóa</Text>
          <View style={styles.summaryBottom}>
            <Text style={styles.summaryVal}>{summaryStats.locked}</Text>
            <View style={[styles.summaryBadge, { backgroundColor: adminColors.errorSoft }]}>
              <Text style={[styles.summaryBadgeText, { color: adminColors.errorDark }]}>
                {summaryStats.lockedPct}% hệ thống
              </Text>
            </View>
          </View>
        </View>
      </View>

      {error ? <ErrorBanner message={error} onRetry={loadUsers} /> : null}

      {/* Filter Bar (1:1 Figma Screen 02 — Search + 3 Compact Dropdowns) */}
      <AdminCard style={[styles.filterCard, { zIndex: 25 }]}>
        <View style={styles.filterTop}>
          <View style={styles.searchWrap}>
            <IconSearch size={15} color={adminColors.textLight} />
            <TextInput
              value={localSearch}
              onChangeText={t => {
                setLocalSearch(t);
                setPage(1);
              }}
              placeholder="Tìm theo họ tên, email, khu vực..."
              placeholderTextColor={adminColors.textLight}
              style={styles.searchInput}
            />
          </View>

          {/* Dropdown 1: Loại da */}
          <View style={styles.dropdownWrap}>
            <Pressable
              onPress={() => setOpenDropdown(prev => (prev === 'skin' ? null : 'skin'))}
              style={[
                styles.dropdownTrigger,
                skinFilter !== 'Tất cả' && styles.filterPillActive,
                webPointer,
              ]}
            >
              <Text
                style={[
                  styles.filterPillText,
                  skinFilter !== 'Tất cả' && styles.filterPillTextActive,
                ]}
              >
                Loại da: {skinFilter}
              </Text>
              <IconChevronDown
                size={14}
                color={skinFilter !== 'Tất cả' ? adminColors.teal : adminColors.textSubtle}
              />
            </Pressable>
            {openDropdown === 'skin' ? (
              <View style={styles.dropdownMenu}>
                {SKIN_FILTERS.map(f => {
                  const active = skinFilter === f;
                  return (
                    <Pressable
                      key={f}
                      onPress={() => {
                        setSkinFilter(f);
                        setOpenDropdown(null);
                        setPage(1);
                      }}
                      style={[styles.dropdownOption, active && styles.dropdownOptionActive, webPointer]}
                    >
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          active && styles.dropdownOptionTextActive,
                        ]}
                      >
                        {f}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>

          {/* Dropdown 2: Độ nhạy cảm */}
          <View style={styles.dropdownWrap}>
            <Pressable
              onPress={() =>
                setOpenDropdown(prev => (prev === 'sensitivity' ? null : 'sensitivity'))
              }
              style={[
                styles.dropdownTrigger,
                sensitivityFilter !== 'Tất cả' && styles.filterPillActive,
                webPointer,
              ]}
            >
              <Text
                style={[
                  styles.filterPillText,
                  sensitivityFilter !== 'Tất cả' && styles.filterPillTextActive,
                ]}
              >
                Độ nhạy cảm: {sensitivityFilter}
              </Text>
              <IconChevronDown
                size={14}
                color={sensitivityFilter !== 'Tất cả' ? adminColors.teal : adminColors.textSubtle}
              />
            </Pressable>
            {openDropdown === 'sensitivity' ? (
              <View style={styles.dropdownMenu}>
                {SENSITIVITY_FILTERS.map(sf => {
                  const active = sensitivityFilter === sf;
                  return (
                    <Pressable
                      key={sf}
                      onPress={() => {
                        setSensitivityFilter(sf);
                        setOpenDropdown(null);
                        setPage(1);
                      }}
                      style={[styles.dropdownOption, active && styles.dropdownOptionActive, webPointer]}
                    >
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          active && styles.dropdownOptionTextActive,
                        ]}
                      >
                        {sf}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>

          {/* Dropdown 3: Trạng thái */}
          <View style={styles.dropdownWrap}>
            <Pressable
              onPress={() => setOpenDropdown(prev => (prev === 'status' ? null : 'status'))}
              style={[
                styles.dropdownTrigger,
                statusFilter !== 'Tất cả' && styles.filterPillActive,
                webPointer,
              ]}
            >
              <Text
                style={[
                  styles.filterPillText,
                  statusFilter !== 'Tất cả' && styles.filterPillTextActive,
                ]}
              >
                Trạng thái: {statusFilter}
              </Text>
              <IconChevronDown
                size={14}
                color={statusFilter !== 'Tất cả' ? adminColors.teal : adminColors.textSubtle}
              />
            </Pressable>
            {openDropdown === 'status' ? (
              <View style={styles.dropdownMenu}>
                {STATUS_FILTERS.map(st => {
                  const active = statusFilter === st;
                  return (
                    <Pressable
                      key={st}
                      onPress={() => {
                        setStatusFilter(st);
                        setOpenDropdown(null);
                        setPage(1);
                      }}
                      style={[styles.dropdownOption, active && styles.dropdownOptionActive, webPointer]}
                    >
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          active && styles.dropdownOptionTextActive,
                        ]}
                      >
                        {st}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>

          <Pressable onPress={resetFilters} style={[styles.resetWrap, webPointer]}>
            <Text style={styles.resetLink}>Đặt lại bộ lọc</Text>
          </Pressable>
        </View>
      </AdminCard>

      {/* 8-Column Users Table (1:1 Figma Screen 02) */}
      <AdminCard style={{ padding: 0, overflow: 'hidden' }}>
        <View style={styles.tableHeader}>
          <Text style={[styles.th, { flex: 1.7 }]}>NGƯỜI DÙNG</Text>
          <Text style={[styles.th, { flex: 1 }]}>LOẠI DA</Text>
          <Text style={[styles.th, { flex: 0.95 }]}>ĐỘ NHẠY CẢM</Text>
          <Text style={[styles.th, { width: 88 }]}>SỐ SCAN</Text>
          <Text style={[styles.th, { width: 88 }]}>NHẬT KÝ</Text>
          <Text style={[styles.th, { width: 96 }]}>THAM GIA</Text>
          <Text style={[styles.th, { width: 132 }]}>TRẠNG THÁI</Text>
          <Text style={[styles.th, { width: 126, textAlign: 'right' }]}>HÀNH ĐỘNG</Text>
        </View>

        {loading ? (
          <View style={{ padding: 20, gap: 12 }}>
            {[0, 1, 2, 3, 4].map(i => (
              <SkeletonBlock key={i} height={42} />
            ))}
          </View>
        ) : pagedUsers.length === 0 ? (
          <EmptyState
            title="Không tìm thấy người dùng phù hợp"
            description="Thử thay đổi bộ lọc loại da, trạng thái hoặc từ khóa tìm kiếm."
          />
        ) : (
          pagedUsers.map(u => {
            const pal = getAvatarPalette(u.id);
            const isSelected = selectedUser?.id === u.id;
            const highSens = u.sensitivity.toLowerCase().includes('rất');
            return (
              <Pressable
                key={u.id}
                onPress={() => openDrawer(u)}
                style={[styles.tr, isSelected && styles.trSelected, webPointer]}
              >
                <View style={[styles.userCell, { flex: 1.7 }]}>
                  <View
                    style={[
                      styles.avatar,
                      { backgroundColor: isSelected ? adminColors.teal : pal.bg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.avatarText,
                        { color: isSelected ? adminColors.textWhite : pal.fg },
                      ]}
                    >
                      {getInitials(u.fullName)}
                    </Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.cellBold} numberOfLines={1}>
                      {u.fullName}
                    </Text>
                    <Text style={styles.cellSub} numberOfLines={1}>
                      {u.email || 'Chưa cập nhật email'}
                    </Text>
                  </View>
                </View>

                <View style={{ flex: 1 }}>
                  <SkinTypeTag label={u.skinType} />
                </View>

                <Text
                  style={[
                    styles.cellRegular,
                    { flex: 0.95 },
                    highSens && { color: adminColors.errorDark, fontWeight: '600' },
                  ]}
                  numberOfLines={1}
                >
                  {u.sensitivity}
                </Text>

                <Text style={[styles.cellBold, { width: 88 }]}>{u.scanCount} lượt</Text>

                <Text style={[styles.cellRegular, { width: 88 }]}>{u.journalCount} bài</Text>

                <Text style={[styles.cellSub, { width: 96 }]}>
                  {u.joinedDate || formatDateVi(u.createdAt)}
                </Text>

                <View style={{ width: 132 }}>
                  <AccountStatusBadge status={u.accountStatus} />
                </View>

                <View style={{ width: 126, alignItems: 'flex-end' }}>
                  <AdminButton
                    label={isSelected ? 'Đang xem' : 'Xem hồ sơ'}
                    variant={isSelected ? 'primary' : 'secondary'}
                    size="xs"
                    onPress={() => openDrawer(u)}
                    leftIcon={
                      <IconEye
                        size={13}
                        color={isSelected ? adminColors.textWhite : adminColors.textSecondary}
                      />
                    }
                  />
                </View>
              </Pressable>
            );
          })
        )}

        {/* Pagination Footer */}
        <View style={styles.paginationBar}>
          <Text style={styles.cellSub}>
            Hiển thị {pagedUsers.length} trên tổng số {filteredUsers.length} người dùng
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <AdminButton
              label="← Trước"
              variant="secondary"
              size="xs"
              disabled={safePage <= 1}
              onPress={() => setPage(p => Math.max(1, p - 1))}
            />
            <View style={styles.activePagePill}>
              <Text style={styles.activePageText}>{safePage}</Text>
            </View>
            <Text style={styles.cellSub}>/ {totalPages}</Text>
            <AdminButton
              label="Sau →"
              variant="secondary"
              size="xs"
              disabled={safePage >= totalPages}
              onPress={() => setPage(p => Math.min(totalPages, p + 1))}
            />
          </View>
        </View>
      </AdminCard>

      {/* Right User Detail Drawer (02b — 1:1 Figma) */}
      <DetailDrawer
        visible={Boolean(selectedUser)}
        title="Hồ sơ chi tiết người dùng"
        subtitle={
          selectedUser ? `Mã hồ sơ: #USR-${selectedUser.id.slice(0, 6).toUpperCase()}` : ''
        }
        onClose={() => setSelectedUser(null)}
        footer={
          selectedUser ? (
            <>
              <AdminButton
                label="Gửi thông báo hệ thống"
                variant="primary"
                loading={notifySending}
                onPress={handleSendNotification}
                style={{ flex: 1, height: 42 }}
              />
              <AdminButton
                label={selectedUser.accountStatus === 'Tạm khóa' ? 'Mở khóa' : 'Tạm khóa'}
                variant={selectedUser.accountStatus === 'Tạm khóa' ? 'secondary' : 'destructive'}
                loading={statusUpdating}
                onPress={handleToggleLock}
                style={{ height: 42 }}
              />
            </>
          ) : null
        }
      >
        {selectedUser ? (
          <>
            {/* Mint-tinted User Hero Box (1:1 Figma 02b) */}
            <View style={styles.drawerHero}>
              <View style={styles.drawerHeroAvatar}>
                <Text style={styles.drawerHeroInitials}>
                  {getInitials(selectedUser.fullName)}
                </Text>
              </View>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={styles.drawerHeroName}>{selectedUser.fullName}</Text>
                <Text style={styles.cellSub}>
                  {selectedUser.email} · {selectedUser.location}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <SkinTypeTag label={selectedUser.skinType} />
                  {selectedUser.latestScore !== null ? (
                    <View style={styles.scorePillMint}>
                      <Text style={styles.scorePillMintText}>
                        Điểm da: {selectedUser.latestScore}/100
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>

            {/* Segmented Pill Tabs */}
            <View style={styles.drawerSegTrack}>
              {(
                [
                  { key: 'profile', label: 'Hồ sơ & Quiz' },
                  { key: 'scans', label: `Lịch sử Scan (${selectedUser.scanCount})` },
                  { key: 'journals', label: `Nhật ký (${selectedUser.journalCount})` },
                ] as const
              ).map(t => {
                const active = drawerTab === t.key;
                return (
                  <Pressable
                    key={t.key}
                    onPress={() => setDrawerTab(t.key)}
                    style={[
                      styles.drawerSegBtn,
                      active && styles.drawerSegBtnActive,
                      webPointer,
                    ]}
                  >
                    <Text
                      style={[styles.drawerSegText, active && styles.drawerSegTextActive]}
                      numberOfLines={1}
                    >
                      {t.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {detailLoading ? (
              <View style={{ gap: 10 }}>
                <SkeletonBlock height={90} />
                <SkeletonBlock height={110} />
              </View>
            ) : drawerTab === 'profile' ? (
              <View style={{ gap: 14 }}>
                {/* Kết quả khảo sát da */}
                <View style={styles.drawerCard}>
                  <Text style={styles.drawerSectionTitle}>Kết quả khảo sát da</Text>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoKey}>Loại da</Text>
                    <Text style={styles.infoVal}>{selectedUser.skinType}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoKey}>Mối quan tâm</Text>
                    <Text style={styles.infoVal}>
                      {selectedUser.concerns.join(', ') || 'Chưa khai báo'}
                    </Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoKey}>Độ nhạy cảm</Text>
                    <Text style={styles.infoVal}>{selectedUser.sensitivity}</Text>
                  </View>
                  <View style={styles.infoRow}>
                    <Text style={styles.infoKey}>Lối sống</Text>
                    <Text style={styles.infoVal}>
                      {selectedUser.lifestyle.length > 0
                        ? selectedUser.lifestyle.join(' · ')
                        : 'Chưa khai báo'}
                    </Text>
                  </View>
                  <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
                    <Text style={styles.infoKey}>Mục tiêu</Text>
                    <Text style={styles.infoVal}>
                      {selectedUser.goals || 'Cải thiện sức khỏe làn da'}
                    </Text>
                  </View>
                </View>

                {/* 7 chỉ số Scan gần nhất */}
                {latestScan ? (
                  <View style={styles.drawerCard}>
                    <View style={styles.historyTop}>
                      <Text style={styles.drawerSectionTitle}>
                        7 chỉ số Scan gần nhất ({latestScan.shortCode})
                      </Text>
                      <Text style={styles.mintDate}>{formatDateVi(latestScan.createdAt)}</Text>
                    </View>
                    {[
                      { l: 'Độ ẩm', v: latestScan.metrics.hydration, c: adminColors.primary },
                      { l: 'Độ đàn hồi', v: latestScan.metrics.elasticity, c: adminColors.info },
                      { l: 'Sắc tố', v: latestScan.metrics.pigmentation, c: adminColors.purple },
                      { l: 'Lỗ chân lông', v: latestScan.metrics.pores, c: adminColors.warning },
                      { l: 'Mẩn đỏ', v: latestScan.metrics.redness, c: adminColors.rose },
                    ].map(m => (
                      <View key={m.l} style={{ gap: 4 }}>
                        <View style={styles.historyTop}>
                          <Text style={styles.cellSub}>{m.l}</Text>
                          <Text style={styles.cellBold}>{m.v}%</Text>
                        </View>
                        <View style={styles.metricTrack}>
                          <View
                            style={[
                              styles.metricFill,
                              { width: `${Math.max(6, m.v)}%` as any, backgroundColor: m.c },
                            ]}
                          />
                        </View>
                      </View>
                    ))}
                  </View>
                ) : null}

                {/* Nhật ký làn da gần đây preview (1:1 Figma 02b) */}
                {(detailData?.journals || []).length > 0 ? (
                  <View style={{ gap: 10 }}>
                    <Text style={styles.drawerSectionTitle}>Nhật ký làn da gần đây</Text>
                    {(detailData?.journals || []).slice(0, 2).map(j => (
                      <View key={j.id} style={styles.journalCard}>
                        <View style={styles.historyTop}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Text style={styles.cellBold}>
                              {j.entryDate || formatDateVi(j.createdAt)}
                            </Text>
                            <View style={styles.condBadge}>
                              <Text style={styles.condBadgeText}>{j.skinCondition}</Text>
                            </View>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                              <IconDrop size={12} color={adminColors.teal} />
                              <Text style={styles.cellSub}>{j.waterIntake}L</Text>
                            </View>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                              <IconMoon size={12} color={adminColors.purpleDark} />
                              <Text style={styles.cellSub}>{j.sleepHours}h</Text>
                            </View>
                          </View>
                        </View>
                        <Text style={styles.cellRegular} numberOfLines={2}>
                          {j.note || 'Không có ghi chú.'}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {/* System Notification Composer */}
                <View style={{ gap: 6 }}>
                  <Text style={styles.drawerSectionTitle}>Nội dung thông báo hệ thống</Text>
                  <TextInput
                    value={notifyText}
                    onChangeText={setNotifyText}
                    multiline
                    placeholder="Nhập nội dung thông báo gửi tới người dùng (hoặc để trống dùng mẫu nhắc lịch)..."
                    placeholderTextColor={adminColors.textLight}
                    style={styles.notifyInput}
                  />
                </View>
              </View>
            ) : drawerTab === 'scans' ? (
              <View style={{ gap: 10 }}>
                {(detailData?.scans || []).length === 0 ? (
                  <EmptyState
                    title="Chưa có lịch sử scan"
                    description="Người dùng này chưa thực hiện phiên quét da AI nào."
                  />
                ) : (
                  (detailData?.scans || []).map(sc => (
                    <View key={sc.id} style={styles.historyCard}>
                      <View style={styles.historyTop}>
                        <Text style={styles.codeCell}>{sc.shortCode}</Text>
                        <AiStatusBadge status={sc.aiStatus} />
                      </View>
                      <Text style={styles.cellBold}>
                        Điểm tổng thể: {sc.overallScore}/100 · {sc.detectedSkinType}
                      </Text>
                      <Text style={styles.cellSub}>
                        {sc.aiModel} · {(sc.aiLatencyMs / 1000).toFixed(2)}s ·{' '}
                        {formatRelativeTimeVi(sc.createdAt)}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {(detailData?.journals || []).length === 0 ? (
                  <EmptyState
                    title="Chưa có nhật ký chăm sóc da"
                    description="Người dùng này chưa ghi nhận bản ghi nhật ký nào."
                  />
                ) : (
                  (detailData?.journals || []).map(j => (
                    <View key={j.id} style={styles.journalCard}>
                      <View style={styles.historyTop}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text style={styles.cellBold}>
                            {j.entryDate || formatDateVi(j.createdAt)}
                          </Text>
                          <View style={styles.condBadge}>
                            <Text style={styles.condBadgeText}>{j.skinCondition}</Text>
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                            <IconDrop size={12} color={adminColors.teal} />
                            <Text style={styles.cellSub}>{j.waterIntake}L</Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                            <IconMoon size={12} color={adminColors.purpleDark} />
                            <Text style={styles.cellSub}>{j.sleepHours}h</Text>
                          </View>
                        </View>
                      </View>
                      <Text style={styles.cellRegular}>{j.note || 'Không có ghi chú.'}</Text>
                    </View>
                  ))
                )}
              </View>
            )}
          </>
        ) : null}
      </DetailDrawer>
    </View>
  );
};

const styles = StyleSheet.create({
  page: {
    gap: 16,
    paddingBottom: 32,
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  summaryCard: {
    flex: 1,
    minWidth: 200,
    backgroundColor: adminColors.surface,
    borderWidth: 1,
    borderColor: adminColors.border,
    borderRadius: adminRadius.card,
    padding: 18,
    gap: 10,
  },
  summaryLabel: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '500',
    color: adminColors.textSubtle,
  },
  summaryBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryVal: {
    fontFamily: adminFont.family,
    fontSize: 25,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  summaryBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: adminRadius.full,
  },
  summaryBadgeText: {
    fontFamily: adminFont.family,
    fontSize: 11,
    fontWeight: '600',
  },
  filterCard: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  filterTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
  },
  searchWrap: {
    width: 260,
    height: 36,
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
    fontSize: 12.5,
    color: adminColors.textPrimary,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  dropdownWrap: {
    position: 'relative' as any,
    zIndex: 30,
  },
  dropdownTrigger: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: adminRadius.md,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dropdownMenu: {
    position: 'absolute' as any,
    top: 40,
    left: 0,
    minWidth: 184,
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
  dropdownOption: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: adminRadius.sm,
  },
  dropdownOptionActive: {
    backgroundColor: adminColors.softMint,
  },
  dropdownOptionText: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '500',
    color: adminColors.textSecondary,
  },
  dropdownOptionTextActive: {
    color: adminColors.teal,
    fontWeight: '600',
  },
  filterPillActive: {
    backgroundColor: adminColors.softMint,
    borderColor: adminColors.mintBorder,
  },
  filterPillText: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '500',
    color: adminColors.textSecondary,
  },
  filterPillTextActive: {
    color: adminColors.teal,
    fontWeight: '600',
  },
  resetWrap: {
    marginLeft: 'auto' as any,
  },
  resetLink: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '600',
    color: adminColors.teal,
  },
  tableHeader: {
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
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
    gap: 12,
  },
  trSelected: {
    backgroundColor: adminColors.mintTint,
    borderBottomColor: adminColors.mintBorderSoft,
  },
  userCell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '700',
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
  codeCell: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '700',
    color: adminColors.teal,
  },
  paginationBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: adminColors.surface,
  },
  activePagePill: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: adminColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activePageText: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '700',
    color: adminColors.textWhite,
  },
  drawerHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 14,
    backgroundColor: adminColors.mintTint,
    borderWidth: 1,
    borderColor: adminColors.mintBorderLight,
  },
  drawerHeroAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: adminColors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerHeroInitials: {
    fontFamily: adminFont.family,
    fontSize: 16,
    fontWeight: '700',
    color: adminColors.textWhite,
  },
  drawerHeroName: {
    fontFamily: adminFont.family,
    fontSize: 16,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  scorePillMint: {
    backgroundColor: adminColors.primary,
    borderRadius: adminRadius.full,
    paddingHorizontal: 10,
    paddingVertical: 3.5,
  },
  scorePillMintText: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    fontWeight: '700',
    color: adminColors.textWhite,
  },
  drawerSegTrack: {
    flexDirection: 'row',
    backgroundColor: adminColors.surfaceMuted,
    borderRadius: 10,
    padding: 4,
    gap: 4,
  },
  drawerSegBtn: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  drawerSegBtnActive: {
    backgroundColor: adminColors.surface,
  },
  drawerSegText: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '500',
    color: adminColors.textSubtle,
  },
  drawerSegTextActive: {
    color: adminColors.teal,
    fontWeight: '700',
  },
  drawerCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: adminColors.border,
    padding: 16,
    gap: 10,
    backgroundColor: adminColors.surface,
  },
  drawerSectionTitle: {
    fontFamily: adminFont.family,
    fontSize: 13.5,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
    gap: 12,
  },
  infoKey: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    color: adminColors.textSubtle,
  },
  infoVal: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '600',
    color: adminColors.textPrimary,
    textAlign: 'right',
    flex: 1,
  },
  mintDate: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '600',
    color: adminColors.teal,
  },
  metricTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: adminColors.surfaceMuted,
    overflow: 'hidden',
  },
  metricFill: {
    height: '100%',
    borderRadius: 3,
  },
  notifyInput: {
    minHeight: 72,
    borderRadius: adminRadius.input,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surfaceSubtle,
    padding: 12,
    fontFamily: adminFont.family,
    fontSize: 12.5,
    color: adminColors.textPrimary,
    textAlignVertical: 'top',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  historyCard: {
    borderRadius: adminRadius.lg,
    borderWidth: 1,
    borderColor: adminColors.border,
    padding: 14,
    gap: 6,
    backgroundColor: adminColors.surface,
  },
  journalCard: {
    borderRadius: adminRadius.lg,
    borderWidth: 1,
    borderColor: adminColors.border,
    padding: 14,
    gap: 8,
    backgroundColor: adminColors.surfaceSubtle,
  },
  condBadge: {
    backgroundColor: adminColors.softMint,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: adminRadius.full,
  },
  condBadgeText: {
    fontFamily: adminFont.family,
    fontSize: 11,
    fontWeight: '600',
    color: adminColors.teal,
  },
  historyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
