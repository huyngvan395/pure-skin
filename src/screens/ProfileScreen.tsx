import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  Switch,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { useApp } from '../store/AppContext';
import {
  loadStoredCredentials,
  saveRuntimeCredentials,
} from '../services/supabase';

const SKIN_TYPES = [
  'Da dầu',
  'Da khô',
  'Da hỗn hợp',
  'Da nhạy cảm',
  'Da thường',
];

const CONCERN_OPTIONS = [
  'Độ ẩm',
  'Mụn & Thâm',
  'Lỗ chân lông',
  'Lão hóa sớm',
  'Mẩn đỏ',
  'Không đều màu',
];

export const ProfileScreen: React.FC = () => {
  const {
    user,
    updateUser,
    signOutUser,
    isSupabaseReady,
    isGeminiReady,
    refreshConnectionStatus,
    setCurrentScreen,
  } = useApp();

  // Active sub-modal state
  const [activeModal, setActiveModal] = useState<
    null | 'edit_profile' | 'cloud_config' | 'notifications' | 'security' | 'help' | 'logout'
  >(null);

  // Edit profile form state
  const [editName, setEditName] = useState(user.name);
  const [editEmail, setEditEmail] = useState(user.email);
  const [editLocation, setEditLocation] = useState(user.location);
  const [editSkinType, setEditSkinType] = useState(user.skinType);
  const [editConcerns, setEditConcerns] = useState<string[]>(user.concerns);
  const [editGoals, setEditGoals] = useState(user.goals);

  // Cloud config state
  const [supabaseUrlInput, setSupabaseUrlInput] = useState('');
  const [supabaseKeyInput, setSupabaseKeyInput] = useState('');
  const [geminiKeyInput, setGeminiKeyInput] = useState('');

  // Settings toggles
  const [morningNotify, setMorningNotify] = useState(true);
  const [nightNotify, setNightNotify] = useState(true);
  const [uvAlertNotify, setUvAlertNotify] = useState(true);
  const [biometricEnabled, setBiometricEnabled] = useState(true);
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const cfg = await loadStoredCredentials();
      setSupabaseUrlInput(cfg.supabaseUrl || '');
      setSupabaseKeyInput(cfg.supabaseAnonKey || '');
      setGeminiKeyInput(cfg.geminiApiKey || '');
    })();
  }, [activeModal]);

  const showToast = (msg: string) => {
    setToastBanner(msg);
    setTimeout(() => setToastBanner(null), 3000);
  };

  const handlePickAvatar = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        updateUser({ avatar: { uri: result.assets[0].uri } });
        showToast('Đã cập nhật ảnh đại diện thành công!');
      }
    } catch {
      showToast('Không thể mở thư viện ảnh trên thiết bị này.');
    }
  };

  const toggleConcernSelection = (item: string) => {
    setEditConcerns(prev =>
      prev.includes(item) ? prev.filter(c => c !== item) : [...prev, item]
    );
  };

  const handleSaveProfile = () => {
    updateUser({
      name: editName.trim() || user.name,
      email: editEmail.trim() || user.email,
      location: editLocation.trim() || user.location,
      skinType: editSkinType,
      concerns: editConcerns.length > 0 ? editConcerns : ['Độ ẩm'],
      goals: editGoals.trim() || user.goals,
    });
    setActiveModal(null);
    showToast('Đã lưu thông tin hồ sơ & đặc điểm làn da!');
  };

  const handleSaveCloudConfig = async () => {
    await saveRuntimeCredentials(
      supabaseUrlInput.trim(),
      supabaseKeyInput.trim(),
      geminiKeyInput.trim()
    );
    await refreshConnectionStatus();
    setActiveModal(null);
    showToast('Đã lưu cấu hình kết nối Supabase & Gemini AI!');
  };

  return (
    <ScreenContainer edges={['top']} backgroundColor={colors.background.white}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Hồ sơ cá nhân</Text>
        <TouchableOpacity
          style={styles.editProfileHeaderBtn}
          onPress={() => {
            setEditName(user.name);
            setEditEmail(user.email);
            setEditLocation(user.location);
            setEditSkinType(user.skinType);
            setEditConcerns(user.concerns);
            setEditGoals(user.goals);
            setActiveModal('edit_profile');
          }}
        >
          <Ionicons name="create-outline" size={16} color={colors.primaryDark} />
          <Text style={styles.editProfileHeaderText}>Chỉnh sửa</Text>
        </TouchableOpacity>
      </View>

      {toastBanner && (
        <View style={styles.toastBanner}>
          <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
          <Text style={styles.toastText}>{toastBanner}</Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* User Hero */}
        <View style={styles.userHeroSection}>
          <View style={styles.avatarWrapper}>
            <Image
              source={
                typeof user.avatar === 'string'
                  ? { uri: user.avatar }
                  : user.avatar?.uri
                  ? user.avatar
                  : user.avatar || require('../assets/images/avatar_user.png')
              }
              style={styles.avatarImage}
            />
            <TouchableOpacity
              style={styles.editAvatarBtn}
              activeOpacity={0.8}
              onPress={handlePickAvatar}
            >
              <Ionicons name="camera" size={14} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <Text style={styles.userName}>{user.name}</Text>
          <Text style={styles.userEmail}>{user.email}</Text>

          <View style={styles.badgeRow}>
            <View style={styles.skinTypeBadge}>
              <Ionicons
                name="sparkles"
                size={12}
                color={colors.primaryDark}
                style={{ marginRight: 4 }}
              />
              <Text style={styles.skinTypeText}>{user.skinType}</Text>
            </View>
            <View style={styles.locationBadge}>
              <Ionicons
                name="location-outline"
                size={12}
                color={colors.text.light}
                style={{ marginRight: 4 }}
              />
              <Text style={styles.locationText}>{user.location}</Text>
            </View>
          </View>
        </View>

        {/* Skin Characteristics Card */}
        <Card style={styles.infoCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.cardSectionTitle}>Đặc điểm làn da</Text>
            <TouchableOpacity onPress={() => setCurrentScreen('quiz')}>
              <Text style={styles.retakeQuizLink}>Làm lại Quiz da →</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Loại da</Text>
            <Text style={styles.detailValue}>{user.skinType}</Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Mối quan tâm</Text>
            <View style={styles.concernsContainer}>
              {user.concerns.map((c, i) => (
                <View key={i} style={styles.concernTag}>
                  <Text style={styles.concernTagText}>{c}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Mục tiêu</Text>
            <Text style={styles.detailValue}>{user.goals}</Text>
          </View>

          <View style={[styles.detailRow, { borderBottomWidth: 0 }]}>
            <Text style={styles.detailLabel}>Tham gia</Text>
            <Text style={styles.detailValue}>{user.joinedDate}</Text>
          </View>
        </Card>

        {/* App Settings Menu */}
        <Card style={styles.settingsCard}>
          <Text style={styles.cardSectionTitle}>Cài đặt ứng dụng</Text>


          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => setActiveModal('notifications')}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIconBox, { backgroundColor: '#EFF6FF' }]}>
                <Ionicons name="notifications-outline" size={18} color="#3B82F6" />
              </View>
              <Text style={styles.menuItemTitle}>Cài đặt thông báo & Nhắc lịch</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.text.light} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            activeOpacity={0.7}
            onPress={() => setActiveModal('security')}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIconBox, { backgroundColor: '#F0FDF4' }]}>
                <Ionicons name="finger-print-outline" size={18} color="#22C55E" />
              </View>
              <Text style={styles.menuItemTitle}>Bảo mật sinh trắc học & Quyền riêng tư</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.text.light} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuItem, { borderBottomWidth: 0 }]}
            activeOpacity={0.7}
            onPress={() => setActiveModal('help')}
          >
            <View style={styles.menuItemLeft}>
              <View style={[styles.menuIconBox, { backgroundColor: '#FFFBEB' }]}>
                <Ionicons name="help-circle-outline" size={18} color="#F59E0B" />
              </View>
              <Text style={styles.menuItemTitle}>Trợ giúp & Đóng góp ý kiến</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.text.light} />
          </TouchableOpacity>
        </Card>

        {/* Logout Button */}
        <TouchableOpacity
          style={styles.logoutButton}
          activeOpacity={0.8}
          onPress={() => setActiveModal('logout')}
        >
          <Ionicons
            name="log-out-outline"
            size={18}
            color="#EF4444"
            style={{ marginRight: 8 }}
          />
          <Text style={styles.logoutText}>Đăng xuất</Text>
        </TouchableOpacity>

        <Text style={styles.versionText}>Phiên bản 1.0.0 (PureSkin AI 2026)</Text>
      </ScrollView>

      {/* 1. Edit Profile & Skin Modal */}
      <Modal
        visible={activeModal === 'edit_profile'}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chỉnh sửa hồ sơ & Làn da</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <Ionicons name="close" size={24} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Họ và tên</Text>
              <TextInput
                style={styles.textInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="Nhập họ tên"
              />

              <Text style={styles.inputLabel}>Email</Text>
              <TextInput
                style={styles.textInput}
                value={editEmail}
                onChangeText={setEditEmail}
                placeholder="Nhập email"
                autoCapitalize="none"
              />

              <Text style={styles.inputLabel}>Khu vực</Text>
              <TextInput
                style={styles.textInput}
                value={editLocation}
                onChangeText={setEditLocation}
                placeholder="VD: Hà Nội, Việt Nam"
              />

              <Text style={styles.inputLabel}>Loại da hiện tại</Text>
              <View style={styles.chipsWrap}>
                {SKIN_TYPES.map(st => {
                  const selected = editSkinType === st;
                  return (
                    <TouchableOpacity
                      key={st}
                      style={[styles.chipBtn, selected && styles.chipBtnActive]}
                      onPress={() => setEditSkinType(st)}
                    >
                      <Text
                        style={[styles.chipBtnText, selected && styles.chipBtnTextActive]}
                      >
                        {st}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.inputLabel}>Mối quan tâm chính</Text>
              <View style={styles.chipsWrap}>
                {CONCERN_OPTIONS.map(c => {
                  const selected = editConcerns.includes(c);
                  return (
                    <TouchableOpacity
                      key={c}
                      style={[styles.chipBtn, selected && styles.chipBtnActive]}
                      onPress={() => toggleConcernSelection(c)}
                    >
                      <Text
                        style={[styles.chipBtnText, selected && styles.chipBtnTextActive]}
                      >
                        {c}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.inputLabel}>Mục tiêu chăm sóc da</Text>
              <TextInput
                style={styles.textInput}
                value={editGoals}
                onChangeText={setEditGoals}
                placeholder="VD: Cấp ẩm sâu & Sáng mịn"
              />

              <Button
                title="Lưu thay đổi"
                size="lg"
                onPress={handleSaveProfile}
                style={{ marginTop: spacing.lg }}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 2. Supabase & Gemini AI Configuration Modal */}
      <Modal
        visible={activeModal === 'cloud_config'}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Cấu hình Supabase & Gemini AI</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <Ionicons name="close" size={24} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.infoNoticeBox}>
                <Ionicons name="information-circle" size={18} color="#0D9488" />
                <Text style={styles.infoNoticeText}>
                  Bạn có thể cấu hình qua file .env hoặc nhập trực tiếp tại đây. File SQL khởi tạo bảng & RLS nằm tại: supabase/schema.sql
                </Text>
              </View>

              <Text style={styles.inputLabel}>Supabase Project URL</Text>
              <TextInput
                style={styles.textInput}
                value={supabaseUrlInput}
                onChangeText={setSupabaseUrlInput}
                placeholder="https://xyzcompany.supabase.co"
                autoCapitalize="none"
              />

              <Text style={styles.inputLabel}>Supabase Anon Public Key</Text>
              <TextInput
                style={styles.textInput}
                value={supabaseKeyInput}
                onChangeText={setSupabaseKeyInput}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                autoCapitalize="none"
              />

              <Text style={styles.inputLabel}>Google Gemini API Key (Phân tích ảnh & Chat AI)</Text>
              <TextInput
                style={styles.textInput}
                value={geminiKeyInput}
                onChangeText={setGeminiKeyInput}
                placeholder="AIzaSy..."
                autoCapitalize="none"
              />

              <Button
                title="Lưu & Kết nối ngay"
                size="lg"
                onPress={handleSaveCloudConfig}
                style={{ marginTop: spacing.lg }}
              />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 3. Notifications Modal */}
      <Modal
        visible={activeModal === 'notifications'}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Cài đặt thông báo</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <Ionicons name="close" size={24} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>Nhắc chu trình buổi sáng (07:30)</Text>
                <Text style={styles.switchSub}>Nhắc làm sạch, Vitamin C & Kem chống nắng</Text>
              </View>
              <Switch
                value={morningNotify}
                onValueChange={setMorningNotify}
                trackColor={{ false: '#E2E8F0', true: colors.primary }}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>Nhắc chu trình buổi tối (21:30)</Text>
                <Text style={styles.switchSub}>Nhắc tẩy trang, BHA/Retinol & Phục hồi</Text>
              </View>
              <Switch
                value={nightNotify}
                onValueChange={setNightNotify}
                trackColor={{ false: '#E2E8F0', true: colors.primary }}
              />
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>Cảnh báo tia UV cao trong ngày</Text>
                <Text style={styles.switchSub}>Thông báo khi chỉ số UV vượt ngưỡng 7+</Text>
              </View>
              <Switch
                value={uvAlertNotify}
                onValueChange={setUvAlertNotify}
                trackColor={{ false: '#E2E8F0', true: colors.primary }}
              />
            </View>

            <Button
              title="Hoàn tất"
              size="lg"
              onPress={() => {
                setActiveModal(null);
                showToast('Đã lưu cài đặt nhắc nhở thông báo!');
              }}
              style={{ marginTop: spacing.lg }}
            />
          </View>
        </View>
      </Modal>

      {/* 4. Security Modal */}
      <Modal
        visible={activeModal === 'security'}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Bảo mật & Quyền riêng tư</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <Ionicons name="close" size={24} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchTitle}>Mở khóa bằng FaceID / Vân tay</Text>
                <Text style={styles.switchSub}>Bảo vệ hình ảnh quét da cá nhân của bạn</Text>
              </View>
              <Switch
                value={biometricEnabled}
                onValueChange={setBiometricEnabled}
                trackColor={{ false: '#E2E8F0', true: colors.primary }}
              />
            </View>

            <View style={styles.infoNoticeBox}>
              <Ionicons name="shield-checkmark" size={18} color="#0D9488" />
              <Text style={styles.infoNoticeText}>
                Dữ liệu hình ảnh quét khuôn mặt được bảo vệ bởi chính sách Row Level Security (RLS) trên Supabase. Chỉ tài khoản của bạn mới có quyền truy cập.
              </Text>
            </View>

            <Button
              title="Đóng"
              size="lg"
              onPress={() => setActiveModal(null)}
              style={{ marginTop: spacing.md }}
            />
          </View>
        </View>
      </Modal>

      {/* 5. Help Modal */}
      <Modal
        visible={activeModal === 'help'}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Trợ giúp & Hỗ trợ</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <Ionicons name="close" size={24} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.helpParagraph}>
              • <Text style={{ fontWeight: '700' }}>Hotline Tư vấn Da liễu:</Text> 1900 8888 (08:00 - 22:00)
            </Text>
            <Text style={styles.helpParagraph}>
              • <Text style={{ fontWeight: '700' }}>Email hỗ trợ kỹ thuật:</Text> support@pureskin.ai
            </Text>
            <Text style={styles.helpParagraph}>
              • <Text style={{ fontWeight: '700' }}>Trợ lý AI 24/7:</Text> Nhấn vào biểu tượng khung chat ở góc phải màn hình Phân tích để hỏi đáp tức thì.
            </Text>

            <Button
              title="Mở Trợ lý Chăm sóc Da AI"
              size="lg"
              onPress={() => {
                setActiveModal(null);
                setCurrentScreen('chat');
              }}
              style={{ marginTop: spacing.lg }}
            />
          </View>
        </View>
      </Modal>

      {/* 6. Logout Confirmation Modal */}
      <Modal
        visible={activeModal === 'logout'}
        transparent
        animationType="fade"
        onRequestClose={() => setActiveModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Xác nhận đăng xuất</Text>
              <TouchableOpacity onPress={() => setActiveModal(null)}>
                <Ionicons name="close" size={24} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.helpParagraph}>
              Bạn có chắc chắn muốn đăng xuất khỏi tài khoản {user.email}? Dữ liệu chu trình và lịch sử quét của bạn vẫn được lưu trữ an toàn.
            </Text>

            <View style={styles.logoutActionsRow}>
              <TouchableOpacity
                style={styles.cancelModalBtn}
                onPress={() => setActiveModal(null)}
              >
                <Text style={styles.cancelModalText}>Hủy bỏ</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmLogoutBtn}
                onPress={async () => {
                  setActiveModal(null);
                  await signOutUser();
                }}
              >
                <Text style={styles.confirmLogoutText}>Đăng xuất ngay</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screenPadding,
    backgroundColor: colors.background.white,
  },
  headerTitle: {
    fontSize: typography.size.xl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  editProfileHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
  },
  editProfileHeaderText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.primaryDark,
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.primaryDark,
    marginHorizontal: spacing.screenPadding,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
  },
  toastText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.medium,
    color: '#FFFFFF',
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 40,
  },
  userHeroSection: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  avatarWrapper: {
    position: 'relative',
    marginBottom: spacing.md,
  },
  avatarImage: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 3,
    borderColor: colors.primarySoft,
  },
  editAvatarBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: colors.primary,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background.white,
  },
  userName: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  userEmail: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginBottom: spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  skinTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  skinTypeText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    fontWeight: typography.weight.semibold,
    color: colors.primaryDark,
  },
  locationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.subtle,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  locationText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
  },
  cloudCard: {
    padding: spacing.md,
    marginBottom: spacing.lg,
    backgroundColor: '#F0FDF9',
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  cloudHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  cloudTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cloudCardTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  configPillBtn: {
    backgroundColor: colors.background.white,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: '#0D9488',
  },
  configPillText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  cloudStatusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 6,
  },
  cloudStatusItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.background.white,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  cloudStatusLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.secondary,
  },
  infoCard: {
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  cardSectionTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  retakeQuizLink: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.primaryDark,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
    gap: 12,
  },
  detailLabel: {
    width: 90,
    flexShrink: 0,
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    paddingTop: 2,
  },
  detailValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.medium,
    fontWeight: typography.weight.medium,
    color: colors.text.secondary,
    lineHeight: 20,
  },
  concernsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'flex-end',
    maxWidth: '65%',
  },
  concernTag: {
    backgroundColor: colors.background.subtle,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  concernTagText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.secondary,
  },
  settingsCard: {
    padding: spacing.md,
    marginBottom: spacing.xl,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuIconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  menuItemTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.secondary,
  },
  logoutButton: {
    flexDirection: 'row',
    backgroundColor: '#FEF2F2',
    height: 48,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  logoutText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#EF4444',
  },
  versionText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.light,
    textAlign: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.background.white,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.xl,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  modalTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.primary,
  },
  inputLabel: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: 6,
    marginTop: spacing.sm,
  },
  textInput: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    height: 44,
    fontSize: typography.size.sm,
    color: colors.text.primary,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginVertical: 4,
  },
  chipBtn: {
    backgroundColor: colors.background.subtle,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border.light,
  },
  chipBtnActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  chipBtnText: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
  },
  chipBtnTextActive: {
    color: colors.primaryDark,
    fontFamily: typography.fontFamily.bold,
  },
  infoNoticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF9',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginVertical: spacing.sm,
  },
  infoNoticeText: {
    flex: 1,
    fontSize: typography.size.xs,
    color: '#0D9488',
    lineHeight: 18,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  switchTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  switchSub: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
    marginTop: 2,
  },
  helpParagraph: {
    fontSize: typography.size.sm,
    color: colors.text.body,
    lineHeight: 22,
    marginBottom: spacing.sm,
  },
  logoutActionsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
  },
  cancelModalBtn: {
    flex: 1,
    height: 46,
    borderRadius: borderRadius.md,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelModalText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  confirmLogoutBtn: {
    flex: 1,
    height: 46,
    borderRadius: borderRadius.md,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmLogoutText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
});
