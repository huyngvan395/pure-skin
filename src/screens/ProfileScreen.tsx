import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { useApp } from '../store/AppContext';
import { resolveImageSource } from '../utils/imageSource';
import { SettingsModal } from './SettingsModal';
import { SavedContentModal } from './SavedContentModal';

const DEFAULT_AVATAR = require('../assets/images/avatar_user.png');

const SKIN_TYPES = ['Da dầu', 'Da khô', 'Da hỗn hợp', 'Da nhạy cảm', 'Da thường'];
const CONCERN_OPTIONS = ['Mụn', 'Nếp nhăn', 'Mẩn đỏ', 'Thâm nám', 'Khô da', 'Lỗ chân lông to'];
const GENDER_OPTIONS = ['Nam', 'Nữ', 'Khác'];
const SENSITIVITY_OPTIONS: ('Thấp' | 'Trung bình' | 'Cao')[] = ['Thấp', 'Trung bình', 'Cao'];

export const ProfileScreen: React.FC = () => {
  const { user, updateUser, setCurrentScreen, bookmarkedArticleIds, bookmarkedIngredientIds } = useApp();

  const [showSettings, setShowSettings] = useState(false);
  const [showSavedContent, setShowSavedContent] = useState(false);
  const [showEditPersonal, setShowEditPersonal] = useState(false);
  const [showEditSkin, setShowEditSkin] = useState(false);
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  // Edit Personal Info (Figma 37:4172)
  const [editName, setEditName] = useState(user.name);
  const [editGender, setEditGender] = useState(user.gender || 'Nam');
  const [editBirthYear, setEditBirthYear] = useState(user.birthYear || '2002');
  const [editLocation, setEditLocation] = useState(user.location);

  // Edit Skin Profile (Figma 45:1761)
  const [editSkinType, setEditSkinType] = useState(user.skinType);
  const [editConcerns, setEditConcerns] = useState<string[]>(user.concerns);
  const [editSensitivity, setEditSensitivity] = useState<'Thấp' | 'Trung bình' | 'Cao'>(
    user.sensitivity || 'Trung bình'
  );
  const [editGoals, setEditGoals] = useState(user.goals);

  const showToast = (msg: string) => {
    setToastBanner(msg);
    setTimeout(() => setToastBanner(null), 2800);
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
        const safeAvatar = resolveImageSource(result.assets[0]?.uri);
        if (safeAvatar) {
          updateUser({ avatar: safeAvatar });
          showToast('Đã cập nhật ảnh đại diện thành công!');
        }
      }
    } catch {
      showToast('Không thể mở thư viện ảnh trên thiết bị này.');
    }
  };

  const openEditPersonal = () => {
    setEditName(user.name);
    setEditGender(user.gender || 'Nam');
    setEditBirthYear(user.birthYear || '2002');
    setEditLocation(user.location);
    setShowEditPersonal(true);
  };

  const openEditSkin = () => {
    setEditSkinType(user.skinType);
    setEditConcerns(user.concerns);
    setEditSensitivity(user.sensitivity || 'Trung bình');
    setEditGoals(user.goals);
    setShowEditSkin(true);
  };

  const handleSavePersonal = () => {
    updateUser({
      name: editName.trim() || user.name,
      gender: editGender,
      birthYear: editBirthYear.trim() || '2002',
      location: editLocation.trim() || user.location,
    });
    setShowEditPersonal(false);
    showToast('Đã lưu thông tin cá nhân thành công!');
  };

  const handleSaveSkin = () => {
    updateUser({
      skinType: editSkinType,
      concerns: editConcerns.length > 0 ? editConcerns : ['Mụn'],
      sensitivity: editSensitivity,
      goals: editGoals.trim() || user.goals,
    });
    setShowEditSkin(false);
    showToast('Đã cập nhật hồ sơ làn da thành công!');
  };

  const toggleConcern = (item: string) => {
    setEditConcerns(prev =>
      prev.includes(item) ? prev.filter(c => c !== item) : [...prev, item]
    );
  };

  return (
    <ScreenContainer edges={['top']} backgroundColor={colors.background.white}>
      {/* Header synced 100% with Figma 37:4010: Centered 'Hồ sơ' + Settings Gear Icon */}
      <View style={styles.header}>
        <View style={{ width: 38 }} />
        <Text style={styles.headerTitle}>Hồ sơ</Text>
        <TouchableOpacity
          style={styles.gearBtn}
          onPress={() => setShowSettings(true)}
          activeOpacity={0.75}
          accessibilityLabel="Cài đặt"
        >
          <Ionicons name="settings-outline" size={21} color={colors.text.primary} />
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
        {/* User Avatar & Identity Hero (Figma 37:4010) */}
        <View style={styles.heroSection}>
          <View style={styles.avatarWrap}>
            <Image
              source={resolveImageSource(user.avatar, DEFAULT_AVATAR)}
              style={styles.avatarImage}
            />
            <TouchableOpacity
              style={styles.cameraBadge}
              onPress={handlePickAvatar}
              activeOpacity={0.85}
            >
              <Ionicons name="camera" size={14} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <Text style={styles.userName}>{user.name}</Text>
          <Text style={styles.userEmail}>{user.email || 'user@pureskin.vn'}</Text>
        </View>

        {/* Card 1: Hồ sơ da (Synced with Figma 37:4010) */}
        <Card style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>Hồ sơ da</Text>
            <TouchableOpacity onPress={() => setCurrentScreen('quiz')}>
              <Text style={styles.retakeLink}>Làm lại Quiz da →</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.infoRow}>
            <View style={[styles.rowIconBox, { backgroundColor: '#FFF5F5' }]}>
              <Ionicons name="sunny-outline" size={18} color="#EA580C" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Loại da</Text>
              <Text style={styles.rowValue}>{user.skinType}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={[styles.rowIconBox, { backgroundColor: '#E6FDF8' }]}>
              <Ionicons name="alert-circle-outline" size={18} color={colors.teal} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Vấn đề chính</Text>
              <Text style={styles.rowValue}>
                {user.concerns.length > 0 ? user.concerns.join(', ') : 'Chưa chọn'}
              </Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={[styles.rowIconBox, { backgroundColor: '#EFF6FF' }]}>
              <Ionicons name="shield-outline" size={18} color="#2563EB" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Mức độ nhạy cảm</Text>
              <Text style={styles.rowValue}>{user.sensitivity || 'Trung bình'}</Text>
            </View>
          </View>

          <View style={[styles.infoRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
            <View style={[styles.rowIconBox, { backgroundColor: '#FDF2F8' }]}>
              <Ionicons name="disc-outline" size={18} color="#DB2777" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Mục tiêu</Text>
              <Text style={styles.rowValue}>{user.goals}</Text>
            </View>
          </View>
        </Card>

        {/* Card 2: Thông tin tài khoản (Synced with Figma 37:4010) */}
        <Card style={styles.sectionCard}>
          <Text style={[styles.cardTitle, { marginBottom: 12 }]}>Thông tin tài khoản</Text>

          <View style={styles.kvRow}>
            <View style={styles.kvLeft}>
              <Ionicons name="calendar-outline" size={16} color={colors.text.subtle} />
              <Text style={styles.kvLabel}>Thành viên từ</Text>
            </View>
            <Text style={styles.kvValue}>{user.joinedDate}</Text>
          </View>

          <View style={styles.kvRow}>
            <View style={styles.kvLeft}>
              <Ionicons name="person-outline" size={16} color={colors.text.subtle} />
              <Text style={styles.kvLabel}>Giới tính · Năm sinh</Text>
            </View>
            <Text style={styles.kvValue}>
              {user.gender || 'Nam'} · {user.birthYear || '2002'}
            </Text>
          </View>

          <View style={[styles.kvRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
            <View style={styles.kvLeft}>
              <Ionicons name="location-outline" size={16} color={colors.text.subtle} />
              <Text style={styles.kvLabel}>Khu vực</Text>
            </View>
            <Text style={styles.kvValue}>{user.location}</Text>
          </View>
        </Card>

        {/* Card 3: Nội dung đã lưu (Bookmarks Shortcut) */}
        <Card style={styles.savedShortcutCard}>
          <TouchableOpacity
            style={styles.savedShortcutRow}
            onPress={() => setShowSavedContent(true)}
            activeOpacity={0.78}
          >
            <View style={[styles.rowIconBox, { backgroundColor: '#E6FDF8' }]}>
              <Ionicons name="bookmark-outline" size={18} color={colors.teal} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.savedShortcutTitle}>Nội dung đã lưu</Text>
              <Text style={styles.savedShortcutSub}>
                {bookmarkedArticleIds.length} bài viết · {bookmarkedIngredientIds.length} hoạt chất
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.text.light} />
          </TouchableOpacity>
        </Card>

        {/* 2 Primary Bottom Buttons (Synced 100% with Figma 37:4010) */}
        <View style={styles.bottomCtaGroup}>
          <TouchableOpacity
            style={styles.mintSolidBtn}
            onPress={openEditPersonal}
            activeOpacity={0.85}
          >
            <Ionicons name="create-outline" size={18} color="#FFFFFF" />
            <Text style={styles.mintSolidBtnText}>Chỉnh sửa hồ sơ</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.mintOutlineBtn}
            onPress={openEditSkin}
            activeOpacity={0.85}
          >
            <Ionicons name="water-outline" size={18} color={colors.primary} />
            <Text style={styles.mintOutlineBtnText}>Chỉnh sửa hồ sơ da</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Full Screen 1: Edit Personal Info (Figma 37:4172 — Circular < Back, NO X) */}
      <Modal
        visible={showEditPersonal}
        animationType="slide"
        onRequestClose={() => setShowEditPersonal(false)}
      >
        <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
          <Header
            title="Chỉnh sửa thông tin cá nhân"
            onBack={() => setShowEditPersonal(false)}
          />
          <ScrollView contentContainerStyle={styles.formScroll} showsVerticalScrollIndicator={false}>
            <TouchableOpacity style={styles.editAvatarWrap} onPress={handlePickAvatar} activeOpacity={0.8}>
              <Image
                source={resolveImageSource(user.avatar, DEFAULT_AVATAR)}
                style={styles.avatarImage}
              />
              <Text style={styles.changePhotoText}>Chạm để đổi ảnh</Text>
            </TouchableOpacity>

            <Text style={styles.fieldLabel}>Họ và tên</Text>
            <TextInput
              style={styles.textInput}
              value={editName}
              onChangeText={setEditName}
              placeholder="Nhập họ và tên"
            />

            <Text style={styles.fieldLabel}>Giới tính</Text>
            <View style={styles.segmentRow}>
              {GENDER_OPTIONS.map(g => {
                const active = editGender === g;
                return (
                  <TouchableOpacity
                    key={g}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                    onPress={() => setEditGender(g)}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{g}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Năm sinh</Text>
            <TextInput
              style={styles.textInput}
              value={editBirthYear}
              onChangeText={setEditBirthYear}
              keyboardType="number-pad"
              maxLength={4}
              placeholder="VD: 2002"
            />

            <Text style={styles.fieldLabel}>Khu vực</Text>
            <TextInput
              style={styles.textInput}
              value={editLocation}
              onChangeText={setEditLocation}
              placeholder="TP. Hồ Chí Minh / Hà Nội / Đà Nẵng"
            />

            <View style={styles.privacyBox}>
              <Ionicons name="shield-checkmark-outline" size={18} color={colors.teal} />
              <Text style={styles.privacyText}>
                Thông tin cá nhân của bạn được lưu trữ an toàn và chỉ dùng để cá nhân hóa trải nghiệm chăm sóc da.
              </Text>
            </View>

            <Button title="Lưu thay đổi" size="lg" onPress={handleSavePersonal} />
          </ScrollView>
        </ScreenContainer>
      </Modal>

      {/* Full Screen 2: Edit Skin Profile (Figma 45:1761 — Circular < Back, NO X) */}
      <Modal
        visible={showEditSkin}
        animationType="slide"
        onRequestClose={() => setShowEditSkin(false)}
      >
        <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
          <Header
            title="Chỉnh sửa hồ sơ da"
            onBack={() => setShowEditSkin(false)}
          />
          <ScrollView contentContainerStyle={styles.formScroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.fieldLabel}>Loại da</Text>
            <View style={styles.chipWrap}>
              {SKIN_TYPES.map(st => {
                const active = editSkinType === st;
                return (
                  <TouchableOpacity
                    key={st}
                    style={[styles.choiceChip, active && styles.choiceChipActive]}
                    onPress={() => setEditSkinType(st)}
                  >
                    <Text style={[styles.choiceChipText, active && styles.choiceChipTextActive]}>
                      {st}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Vấn đề về da</Text>
            <View style={styles.chipWrap}>
              {CONCERN_OPTIONS.map(c => {
                const active = editConcerns.includes(c);
                return (
                  <TouchableOpacity
                    key={c}
                    style={[styles.choiceChip, active && styles.choiceChipActive]}
                    onPress={() => toggleConcern(c)}
                  >
                    <Text style={[styles.choiceChipText, active && styles.choiceChipTextActive]}>
                      {c}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Mức độ nhạy cảm</Text>
            <View style={styles.segmentRow}>
              {SENSITIVITY_OPTIONS.map(lvl => {
                const active = editSensitivity === lvl;
                return (
                  <TouchableOpacity
                    key={lvl}
                    style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                    onPress={() => setEditSensitivity(lvl)}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {lvl}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Mục tiêu chăm sóc da</Text>
            <TextInput
              style={styles.textInput}
              value={editGoals}
              onChangeText={setEditGoals}
              placeholder="VD: Da sạch mụn, đều màu"
            />

            <Button
              title="Lưu thay đổi"
              size="lg"
              onPress={handleSaveSkin}
              style={{ marginTop: 12 }}
            />
          </ScrollView>
        </ScreenContainer>
      </Modal>

      {/* Full Screen 3: Settings Hub (Figma 37:4259, 37:4312, 37:4385) */}
      <SettingsModal visible={showSettings} onClose={() => setShowSettings(false)} />

      {/* Full Screen 4: Saved Bookmarks (Articles & Ingredients) */}
      <SavedContentModal
        visible={showSavedContent}
        onClose={() => setShowSavedContent(false)}
      />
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
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  gearBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.teal,
    marginHorizontal: spacing.screenPadding,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 20,
    paddingBottom: 36,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: 12,
  },
  avatarImage: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#F3F4F6',
  },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: {
    fontSize: 22,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  userEmail: {
    fontSize: 13.5,
    color: colors.text.subtle,
    marginTop: 3,
  },
  sectionCard: {
    padding: 16,
    marginBottom: 14,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  retakeLink: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.semibold,
    color: colors.teal,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  rowIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    fontSize: 12,
    color: colors.text.subtle,
  },
  rowValue: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.primary,
    marginTop: 2,
  },
  kvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 11,
    marginBottom: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  kvLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kvLabel: {
    fontSize: 13.5,
    color: colors.text.subtle,
  },
  kvValue: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.primary,
  },
  bottomCtaGroup: {
    gap: 10,
    marginTop: 6,
  },
  savedShortcutCard: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 14,
  },
  savedShortcutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  savedShortcutTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  savedShortcutSub: {
    fontSize: 12.5,
    color: colors.text.subtle,
    marginTop: 2,
  },
  mintSolidBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  mintSolidBtnText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#FFFFFF',
  },
  mintOutlineBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  mintOutlineBtnText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  formScroll: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 18,
    paddingBottom: 36,
  },
  editAvatarWrap: {
    alignItems: 'center',
    marginBottom: 18,
  },
  changePhotoText: {
    marginTop: 8,
    fontSize: 13,
    fontFamily: typography.fontFamily.semibold,
    color: colors.teal,
  },
  fieldLabel: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.primary,
    marginBottom: 8,
    marginTop: 12,
  },
  textInput: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 14,
    fontSize: 14.5,
    color: colors.text.primary,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentBtnActive: {
    borderColor: colors.primary,
    backgroundColor: '#EFFCF8',
  },
  segmentText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
  segmentTextActive: {
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.teal,
  },
  privacyBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#EFFCF8',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CCFBF1',
    padding: 12,
    marginTop: 18,
    marginBottom: 20,
  },
  privacyText: {
    flex: 1,
    fontSize: 12.5,
    color: colors.text.muted,
    lineHeight: 18,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choiceChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
  },
  choiceChipActive: {
    borderColor: colors.primary,
    backgroundColor: '#EFFCF8',
  },
  choiceChipText: {
    fontSize: 13,
    color: colors.text.subtle,
    fontFamily: typography.fontFamily.medium,
  },
  choiceChipTextActive: {
    color: colors.teal,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
  },
});
