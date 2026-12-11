import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';

interface TermsPrivacyModalProps {
  visible: boolean;
  initialTab?: 'terms' | 'privacy';
  onClose: () => void;
  onAccept?: () => void;
}

const TERMS_SECTIONS = [
  {
    icon: 'medkit-outline' as const,
    bg: '#E6FDF8',
    color: '#0D9488',
    title: '1. Phạm vi tư vấn chăm sóc da AI',
    body: 'PureSkin AI phân tích hình ảnh làn da và đề xuất chu trình dựa trên kiến thức khoa học da liễu tham khảo. Kết quả không thay thế chẩn đoán y khoa hoặc đơn thuốc từ bác sĩ chuyên khoa da liễu.',
  },
  {
    icon: 'person-circle-outline' as const,
    bg: '#EFF6FF',
    color: '#2563EB',
    title: '2. Trách nhiệm tài khoản người dùng',
    body: 'Bạn chịu trách nhiệm bảo mật email, mật khẩu và tính chính xác của ảnh chụp khuôn mặt cũng như danh sách sản phẩm nhập lên kệ để hệ thống cảnh báo xung đột hoạt chất chuẩn xác nhất.',
  },
  {
    icon: 'refresh-circle-outline' as const,
    bg: '#FFF7ED',
    color: '#EA580C',
    title: '3. Quyền dừng sử dụng bất cứ lúc nào',
    body: 'Bạn có toàn quyền ngưng sử dụng dịch vụ, xuất toàn bộ dữ liệu hoặc xóa vĩnh viễn tài khoản ngay trong mục Cài đặt > Quyền riêng tư.',
  },
];

const PRIVACY_SECTIONS = [
  {
    icon: 'shield-checkmark-outline' as const,
    bg: '#E6FDF8',
    color: '#0D9488',
    title: '1. Bảo mật ảnh khuôn mặt & dữ liệu da',
    body: 'Ảnh chụp khuôn mặt chỉ được dùng trực tiếp cho phiên phân tích AI và lưu riêng trong tài khoản của bạn với cơ chế phân quyền hàng (Supabase RLS). PureSkin cam kết không chia sẻ hay bán dữ liệu cho bên thứ ba.',
  },
  {
    icon: 'lock-closed-outline' as const,
    bg: '#F0FDF4',
    color: '#16A34A',
    title: '2. Truyền tải mã hóa an toàn',
    body: 'Mọi yêu cầu phân tích khuôn mặt, nhật ký làn da và lịch tuân thủ đều được mã hóa đường truyền HTTPS/TLS giữa thiết bị của bạn và hệ thống máy chủ.',
  },
  {
    icon: 'download-outline' as const,
    bg: '#FAF5FF',
    color: '#9333EA',
    title: '3. Quyền xuất & xóa toàn bộ dữ liệu',
    body: 'Theo chuẩn bảo vệ dữ liệu cá nhân, bạn có thể tải xuống bản sao dữ liệu dạng JSON hoặc yêu cầu xóa sạch toàn bộ lịch sử quét và tài khoản bất kỳ lúc nào.',
  },
];

export const TermsPrivacyModal: React.FC<TermsPrivacyModalProps> = ({
  visible,
  initialTab = 'terms',
  onClose,
  onAccept,
}) => {
  const [activeTab, setActiveTab] = useState<'terms' | 'privacy'>(initialTab);
  const [prevVisible, setPrevVisible] = useState<boolean>(visible);

  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setActiveTab(initialTab);
    }
  }

  const sections = activeTab === 'terms' ? TERMS_SECTIONS : PRIVACY_SECTIONS;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title="Điều khoản & Bảo mật"
          subtitle="Cập nhật gần nhất: 12/2026"
          onBack={onClose}
        />

        <View style={styles.tabRow}>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'terms' && styles.tabBtnActive]}
            onPress={() => setActiveTab('terms')}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabText, activeTab === 'terms' && styles.tabTextActive]}>
              Điều khoản dịch vụ
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabBtn, activeTab === 'privacy' && styles.tabBtnActive]}
            onPress={() => setActiveTab('privacy')}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabText, activeTab === 'privacy' && styles.tabTextActive]}>
              Chính sách bảo mật
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroBanner}>
            <View style={styles.heroIconWrap}>
              <Ionicons
                name={activeTab === 'terms' ? 'document-text-outline' : 'shield-checkmark-outline'}
                size={22}
                color={colors.teal}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroTitle}>
                {activeTab === 'terms'
                  ? 'Điều khoản sử dụng PureSkin AI'
                  : 'Cam kết quyền riêng tư PureSkin AI'}
              </Text>
              <Text style={styles.heroSub}>
                Minh bạch, an toàn và đặt quyền kiểm soát dữ liệu làn da trong tay bạn.
              </Text>
            </View>
          </View>

          <View style={styles.cardsList}>
            {sections.map(sec => (
              <Card key={sec.title} style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                  <View style={[styles.iconBox, { backgroundColor: sec.bg }]}>
                    <Ionicons name={sec.icon} size={18} color={sec.color} />
                  </View>
                  <Text style={styles.sectionTitle}>{sec.title}</Text>
                </View>
                <Text style={styles.sectionBody}>{sec.body}</Text>
              </Card>
            ))}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          {onAccept ? (
            <Button
              title="Tôi đã đọc và đồng ý"
              size="lg"
              onPress={() => {
                onAccept();
                onClose();
              }}
            />
          ) : (
            <Button title="Đã hiểu" size="lg" onPress={onClose} />
          )}
        </View>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 12,
    paddingBottom: 8,
  },
  tabBtn: {
    flex: 1,
    height: 40,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBtnActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.semibold,
    color: colors.text.secondary,
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.bold,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 10,
    paddingBottom: 24,
  },
  heroBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#EFFCF8',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
  },
  heroIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  heroSub: {
    fontSize: 12.5,
    color: colors.text.muted,
    marginTop: 2,
    lineHeight: 18,
  },
  cardsList: {
    gap: 12,
  },
  sectionCard: {
    padding: 15,
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    flex: 1,
    fontSize: 14.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  sectionBody: {
    fontSize: 13,
    color: colors.text.muted,
    lineHeight: 20,
  },
  footer: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
  },
});

