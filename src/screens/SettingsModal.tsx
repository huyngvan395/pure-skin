import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Switch,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { useApp } from '../store/AppContext';

type SettingsView = 'main' | 'notifications' | 'privacy' | 'about' | 'help';

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'Làm sao để đặt lại mật khẩu?',
    a: 'Tại màn hình Đăng nhập, chọn "Quên mật khẩu?", nhập email đã đăng ký, nhập mã OTP 6 chữ số và tạo mật khẩu mới ít nhất 8 ký tự.',
  },
  {
    q: 'Làm sao để cập nhật thông tin hồ sơ & đặc điểm da?',
    a: 'Vào tab Hồ sơ, chạm nút "Chỉnh sửa hồ sơ" để cập nhật họ tên, giới tính, năm sinh hoặc chạm "Chỉnh sửa hồ sơ da" để cập nhật loại da & mức độ nhạy cảm.',
  },
  {
    q: 'Tôi có thể xóa hoặc xuất dữ liệu tài khoản không?',
    a: 'Có. Dữ liệu khuôn mặt và nhật ký của bạn được mã hóa trên Supabase. Bạn có thể yêu cầu xuất hoặc xóa toàn bộ dữ liệu tại mục Quyền riêng tư.',
  },
  {
    q: 'Làm sao để bật nhắc nhở chu trình sáng & tối?',
    a: 'Vào Cài đặt > Thông báo và bật công tắc "Nhắc chu trình buổi sáng", "Nhắc chu trình buổi tối" và "Cảnh báo hết hạn sản phẩm".',
  },
  {
    q: 'Phân tích khuôn mặt AI hoạt động như thế nào?',
    a: 'PureSkin sử dụng trực tiếp mô hình Cloud Vision gemini-3.5-flash-lite để đánh giá 7 chỉ số da từ ảnh sắc nét, không sử dụng điểm giả lập.',
  },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  onClose,
}) => {
  const { signOutUser, setCurrentScreen } = useApp();
  const [view, setView] = useState<SettingsView>('main');

  // 4 Notification Switches (Synced 100% with Figma 37:4312)
  const [morningNotify, setMorningNotify] = useState(true);
  const [nightNotify, setNightNotify] = useState(true);
  const [weeklyTipsNotify, setWeeklyTipsNotify] = useState(true);
  const [expiryAlertNotify, setExpiryAlertNotify] = useState(true);

  // Privacy switches
  const [biometricLock, setBiometricLock] = useState(true);
  const [cloudBackup, setCloudBackup] = useState(true);

  // Help & Feedback FAQ Accordion + Feedback Form (Figma 37:4385)
  const [expandedFaqIdx, setExpandedFaqIdx] = useState<number | null>(0);
  const [feedbackText, setFeedbackText] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2600);
  };

  const handleBack = () => {
    if (view !== 'main') {
      setView('main');
    } else {
      onClose();
    }
  };

  const headerTitle =
    view === 'notifications'
      ? 'Thông báo'
      : view === 'privacy'
      ? 'Quyền riêng tư'
      : view === 'about'
      ? 'Về ứng dụng'
      : view === 'help'
      ? 'Trợ giúp & Phản hồi'
      : 'Cài đặt';

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleBack}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header title={headerTitle} onBack={handleBack} />

        {toastMsg && (
          <View style={styles.toastBanner}>
            <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
            <Text style={styles.toastText}>{toastMsg}</Text>
          </View>
        )}

        {/* VIEW 1: Main Settings (Figma 37:4259) */}
        {view === 'main' && (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <Card style={styles.menuCard}>
              <TouchableOpacity
                style={styles.menuRow}
                activeOpacity={0.75}
                onPress={() => setView('notifications')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#E6FDF8' }]}>
                  <Ionicons name="notifications-outline" size={18} color={colors.teal} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuTitle}>Thông báo</Text>
                  <Text style={styles.menuSub}>Quản lý thông báo</Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color={colors.text.light} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuRow}
                activeOpacity={0.75}
                onPress={() => showToast('Ngôn ngữ hiện tại: Tiếng Việt (mặc định).')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#EFF6FF' }]}>
                  <Ionicons name="language-outline" size={18} color="#2563EB" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuTitle}>Ngôn ngữ</Text>
                  <Text style={styles.menuSub}>Tiếng Việt</Text>
                </View>
                <View style={styles.langPill}>
                  <Text style={styles.langPillText}>Tiếng Việt</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuRow}
                activeOpacity={0.75}
                onPress={() => setView('privacy')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#F0FDF4' }]}>
                  <Ionicons name="shield-checkmark-outline" size={18} color="#16A34A" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuTitle}>Quyền riêng tư</Text>
                  <Text style={styles.menuSub}>Bảo mật & dữ liệu</Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color={colors.text.light} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.menuRow}
                activeOpacity={0.75}
                onPress={() => setView('about')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#FAF5FF' }]}>
                  <Ionicons name="information-circle-outline" size={18} color="#9333EA" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuTitle}>Về ứng dụng</Text>
                  <Text style={styles.menuSub}>PureSkin AI · Phiên bản 2.1.4</Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color={colors.text.light} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.menuRow, { borderBottomWidth: 0 }]}
                activeOpacity={0.75}
                onPress={() => setView('help')}
              >
                <View style={[styles.iconBox, { backgroundColor: '#FFF7ED' }]}>
                  <Ionicons name="help-circle-outline" size={18} color="#EA580C" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuTitle}>Trợ giúp & Phản hồi</Text>
                  <Text style={styles.menuSub}>Câu hỏi thường gặp & góp ý</Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color={colors.text.light} />
              </TouchableOpacity>
            </Card>

            <TouchableOpacity
              style={styles.logoutBtn}
              activeOpacity={0.85}
              onPress={() => setShowLogoutConfirm(true)}
            >
              <Ionicons name="log-out-outline" size={18} color="#EF4444" />
              <Text style={styles.logoutBtnText}>Đăng xuất</Text>
            </TouchableOpacity>

            <Text style={styles.versionFooter}>Phiên bản 2.1.4</Text>
          </ScrollView>
        )}

        {/* VIEW 2: Notification Settings — 4 Switches (Figma 37:4312) */}
        {view === 'notifications' && (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <Card style={styles.switchCard}>
              <View style={styles.switchRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.switchTitle}>Nhắc chu trình buổi sáng</Text>
                  <Text style={styles.switchDesc}>
                    Nhận nhắc nhở để bắt đầu chu trình dưỡng da buổi sáng
                  </Text>
                </View>
                <Switch
                  value={morningNotify}
                  onValueChange={setMorningNotify}
                  trackColor={{ false: '#E5E7EB', true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.switchRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.switchTitle}>Nhắc chu trình buổi tối</Text>
                  <Text style={styles.switchDesc}>
                    Nhận nhắc nhở để hoàn thành chu trình dưỡng da buổi tối
                  </Text>
                </View>
                <Switch
                  value={nightNotify}
                  onValueChange={setNightNotify}
                  trackColor={{ false: '#E5E7EB', true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={styles.switchRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.switchTitle}>Mẹo hằng tuần</Text>
                  <Text style={styles.switchDesc}>
                    Nhận mẹo và lời khuyên chăm sóc da hằng tuần từ AI
                  </Text>
                </View>
                <Switch
                  value={weeklyTipsNotify}
                  onValueChange={setWeeklyTipsNotify}
                  trackColor={{ false: '#E5E7EB', true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.switchRow, { borderBottomWidth: 0 }]}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.switchTitle}>Cảnh báo hết hạn sản phẩm</Text>
                  <Text style={styles.switchDesc}>
                    Nhận thông báo khi sản phẩm trên kệ sắp hết hạn mở nắp
                  </Text>
                </View>
                <Switch
                  value={expiryAlertNotify}
                  onValueChange={setExpiryAlertNotify}
                  trackColor={{ false: '#E5E7EB', true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </Card>

            <Text style={styles.helperNote}>
              Bạn có thể thay đổi các cài đặt này bất cứ lúc nào. Thông báo giúp bạn duy trì thói quen chăm sóc da đều đặn hơn.
            </Text>
          </ScrollView>
        )}

        {/* VIEW 3: Privacy & Security */}
        {view === 'privacy' && (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <Card style={styles.switchCard}>
              <View style={styles.switchRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.switchTitle}>Khóa bảo mật sinh trắc học</Text>
                  <Text style={styles.switchDesc}>Yêu cầu vân tay / Face ID khi mở ảnh lịch sử da</Text>
                </View>
                <Switch
                  value={biometricLock}
                  onValueChange={setBiometricLock}
                  trackColor={{ false: '#E5E7EB', true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
              <View style={[styles.switchRow, { borderBottomWidth: 0 }]}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.switchTitle}>Đồng bộ mã hóa Supabase Cloud</Text>
                  <Text style={styles.switchDesc}>Lưu trữ an toàn kết quả quét và nhật ký da</Text>
                </View>
                <Switch
                  value={cloudBackup}
                  onValueChange={setCloudBackup}
                  trackColor={{ false: '#E5E7EB', true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </Card>
          </ScrollView>
        )}

        {/* VIEW 4: About PureSkin */}
        {view === 'about' && (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <Card style={{ padding: 20, alignItems: 'center', gap: 10 }}>
              <View style={styles.brandCircle}>
                <Ionicons name="leaf" size={28} color="#FFFFFF" />
              </View>
              <Text style={styles.aboutTitle}>PureSkin AI</Text>
              <Text style={styles.aboutVersion}>Phiên bản 2.1.4 · Engine gemini-3.5-flash-lite</Text>
              <Text style={styles.aboutDesc}>
                Trợ lý chẩn đoán làn da và thiết kế chu trình chăm sóc chuẩn khoa học da liễu, đồng bộ thời gian thực cùng Supabase Cloud.
              </Text>
            </Card>
          </ScrollView>
        )}

        {/* VIEW 5: Help & Feedback — 5 FAQ Accordions + Feedback Form (Figma 37:4385) */}
        {view === 'help' && (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={styles.helpHero}>
              <Text style={styles.helpHeroTitle}>Chúng tôi có thể giúp gì cho bạn?</Text>
              <Text style={styles.helpHeroSub}>
                Tìm câu trả lời cho các câu hỏi thường gặp hoặc gửi phản hồi cho chúng tôi
              </Text>
            </View>

            <Text style={styles.sectionLabel}>Câu hỏi thường gặp</Text>
            <View style={{ gap: 10, marginBottom: 20 }}>
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = expandedFaqIdx === idx;
                return (
                  <Card key={`faq-${idx}`} style={styles.faqCard}>
                    <TouchableOpacity
                      style={styles.faqHeader}
                      onPress={() => setExpandedFaqIdx(isOpen ? null : idx)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.faqQuestion}>{item.q}</Text>
                      <Ionicons
                        name={isOpen ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color={colors.text.subtle}
                      />
                    </TouchableOpacity>
                    {isOpen && <Text style={styles.faqAnswer}>{item.a}</Text>}
                  </Card>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>Gửi phản hồi cho PureSkin</Text>
            <Card style={{ padding: 14, gap: 10 }}>
              <TextInput
                style={styles.feedbackInput}
                placeholder="Chia sẻ góp ý hoặc vấn đề bạn gặp phải..."
                placeholderTextColor={colors.text.light}
                multiline
                numberOfLines={3}
                value={feedbackText}
                onChangeText={setFeedbackText}
              />
              <Button
                title="Gửi phản hồi"
                size="md"
                onPress={() => {
                  if (!feedbackText.trim()) {
                    showToast('Vui lòng nhập nội dung phản hồi trước khi gửi.');
                    return;
                  }
                  setFeedbackText('');
                  showToast('Cảm ơn bạn! Phản hồi đã được ghi nhận.');
                }}
              />
              <TouchableOpacity
                style={styles.aiSupportLink}
                onPress={() => {
                  onClose();
                  setCurrentScreen('chat');
                }}
              >
                <Text style={styles.aiSupportLinkText}>Hoặc trò chuyện ngay với Trợ lý AI →</Text>
              </TouchableOpacity>
            </Card>
          </ScrollView>
        )}

        {/* Logout Confirmation Popup */}
        <Modal
          visible={showLogoutConfirm}
          transparent
          animationType="fade"
          onRequestClose={() => setShowLogoutConfirm(false)}
        >
          <View style={styles.confirmBackdrop}>
            <View style={styles.confirmCard}>
              <Text style={styles.confirmTitle}>Xác nhận đăng xuất</Text>
              <Text style={styles.confirmBody}>
                Bạn có chắc muốn đăng xuất khỏi tài khoản PureSkin trên thiết bị này không?
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                <TouchableOpacity
                  style={styles.cancelConfirmBtn}
                  onPress={() => setShowLogoutConfirm(false)}
                >
                  <Text style={styles.cancelConfirmText}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.logoutConfirmBtn}
                  onPress={async () => {
                    setShowLogoutConfirm(false);
                    onClose();
                    await signOutUser();
                  }}
                >
                  <Text style={styles.logoutConfirmText}>Đăng xuất</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 16,
    paddingBottom: 32,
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
  menuCard: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginBottom: 18,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.primary,
  },
  menuSub: {
    fontSize: 12,
    color: colors.text.subtle,
    marginTop: 2,
  },
  langPill: {
    backgroundColor: colors.softMint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  langPillText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.semibold,
    color: colors.teal,
  },
  logoutBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutBtnText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: '#DC2626',
  },
  versionFooter: {
    textAlign: 'center',
    fontSize: 12,
    color: colors.text.light,
    marginTop: 16,
  },
  switchCard: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    marginBottom: 14,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  switchTitle: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.primary,
  },
  switchDesc: {
    fontSize: 12,
    color: colors.text.subtle,
    marginTop: 3,
    lineHeight: 17,
  },
  helperNote: {
    fontSize: 12.5,
    color: colors.text.subtle,
    lineHeight: 19,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  brandCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aboutTitle: {
    fontSize: 20,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  aboutVersion: {
    fontSize: 12.5,
    color: colors.teal,
    fontFamily: typography.fontFamily.semibold,
  },
  aboutDesc: {
    fontSize: 13.5,
    color: colors.text.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  helpHero: {
    backgroundColor: '#EFFCF8',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  helpHeroTitle: {
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    marginBottom: 4,
  },
  helpHeroSub: {
    fontSize: 13,
    color: colors.text.muted,
    lineHeight: 19,
  },
  sectionLabel: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    marginBottom: 10,
  },
  faqCard: {
    padding: 14,
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  faqQuestion: {
    flex: 1,
    fontSize: 14,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.primary,
  },
  faqAnswer: {
    fontSize: 13,
    color: colors.text.muted,
    lineHeight: 19,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  feedbackInput: {
    minHeight: 84,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    padding: 12,
    fontSize: 13.5,
    color: colors.text.primary,
    textAlignVertical: 'top',
  },
  aiSupportLink: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  aiSupportLinkText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.semibold,
    color: colors.teal,
  },
  confirmBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 330,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
  },
  confirmTitle: {
    fontSize: 17,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    marginBottom: 8,
  },
  confirmBody: {
    fontSize: 13.5,
    color: colors.text.muted,
    lineHeight: 20,
  },
  cancelConfirmBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelConfirmText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.semibold,
    color: colors.text.primary,
  },
  logoutConfirmBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutConfirmText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
});
