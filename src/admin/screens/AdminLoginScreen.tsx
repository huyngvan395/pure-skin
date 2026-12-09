import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { isSupabaseConfigured } from '../../services/supabase';
import {
  IconActivity,
  IconDatabase,
  IconEye,
  IconEyeOff,
  IconLock,
  IconShield,
  IconSparkles,
} from '../components/AdminIcons';
import { AdminButton, ErrorBanner } from '../components/AdminUI';
import { signInAdmin } from '../services/adminService';
import { adminColors, adminFont, adminRadius } from '../theme/adminTheme';
import { AdminSessionUser } from '../types';

const webPointer: ViewStyle = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};

export interface AdminLoginScreenProps {
  onAuthenticated: (user: AdminSessionUser) => void;
}

const SHOWCASE_CARDS = [
  {
    id: 'ai-engine',
    title: 'AI Engine Hoạt động',
    desc: 'Giám sát thời gian thực độ trễ API, tỉ lệ xử lý và nhật ký phiên phân tích ảnh da.',
    metric: '99.4% ổn định',
    icon: <IconActivity size={18} color={adminColors.softMint} />,
  },
  {
    id: 'ops-sync',
    title: 'Quản trị Dữ liệu & Danh mục',
    desc: 'Điều phối bộ câu hỏi Quiz, danh mục sản phẩm chuẩn EWG và hạn mức hệ thống tập trung.',
    metric: 'Supabase Live',
    icon: <IconDatabase size={18} color={adminColors.softMint} />,
  },
  {
    id: 'rbac-guard',
    title: 'Phân tách Quyền Vận hành',
    desc: 'Tài khoản Quản trị viên tách biệt hoàn toàn khỏi dữ liệu người dùng ứng dụng di động.',
    metric: 'RLS Protected',
    icon: <IconShield size={18} color={adminColors.softMint} />,
  },
];

export const AdminLoginScreen: React.FC<AdminLoginScreenProps> = ({ onAuthenticated }) => {
  const { width } = useWindowDimensions();
  const isCompact = width < 960;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const supabaseReady = isSupabaseConfigured();

  const handleSubmit = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu quản trị.');
      return;
    }

    setLoading(true);
    try {
      const res = await signInAdmin(email, password);
      if (res.error) {
        setError(res.error);
      } else if (res.user) {
        onAuthenticated(res.user);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      style={styles.pageScroll}
      contentContainerStyle={[
        styles.splitRoot,
        isCompact && styles.splitRootCompact,
      ]}
    >
      {/* LEFT PANEL: BRAND & SYSTEM SHOWCASE (~48%) */}
      <View
        style={[
          styles.leftPanel,
          isCompact && styles.leftPanelCompact,
          Platform.OS === 'web'
            ? ({
                backgroundImage:
                  'linear-gradient(145deg, #0F766E 0%, #0D9488 52%, #55DBBA 100%)',
              } as any)
            : null,
        ]}
      >
        {/* Subtle Decorative Soft Mint Orbs */}
        <View style={styles.orbTopRight} />
        <View style={styles.orbBottomLeft} />

        <View style={styles.leftInner}>
          {/* Brand Header */}
          <View style={styles.brandRow}>
            <View style={styles.brandIconBox}>
              <IconSparkles size={22} color={adminColors.teal} />
            </View>
            <View>
              <View style={styles.brandTitleLine}>
                <Text style={styles.brandName}>PureSkin</Text>
                <View style={styles.adminBadge}>
                  <Text style={styles.adminBadgeText}>ADMIN</Text>
                </View>
              </View>
              <Text style={styles.brandSubtitle}>Admin Console</Text>
            </View>
          </View>

          {/* Hero Copy */}
          <View style={styles.heroBlock}>
            <View style={styles.liveChip}>
              <View style={styles.liveDot} />
              <Text style={styles.liveChipText}>AI Engine Hoạt động · Hệ thống nội bộ</Text>
            </View>
            <Text style={styles.heroTitle}>
              Nền tảng vận hành AI Skincare tập trung & minh bạch
            </Text>
            <Text style={styles.heroDesc}>
              Theo dõi hiệu năng mô hình phân tích da, quản trị người dùng ứng dụng, cập nhật bộ câu
              hỏi Quiz và danh mục sản phẩm PureSkin trên một giao diện duy nhất.
            </Text>
          </View>

          {/* Operational Showcase Preview Cards */}
          <View style={styles.showcaseList}>
            {SHOWCASE_CARDS.map(card => (
              <View key={card.id} style={styles.showcaseCard}>
                <View style={styles.showcaseIconWrap}>{card.icon}</View>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.showcaseTopRow}>
                    <Text style={styles.showcaseTitle}>{card.title}</Text>
                    <View style={styles.showcaseMetricPill}>
                      <Text style={styles.showcaseMetricText}>{card.metric}</Text>
                    </View>
                  </View>
                  <Text style={styles.showcaseDesc}>{card.desc}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* Footer Meta */}
          <Text style={styles.leftFooter}>
            © {new Date().getFullYear()} PureSkin Platform · Hệ thống quản trị vận hành
          </Text>
        </View>
      </View>

      {/* RIGHT PANEL: CLEAN LOGIN CARD (~52%) */}
      <View style={[styles.rightPanel, isCompact && styles.rightPanelCompact]}>
        <View style={styles.loginCard}>
          <View style={styles.loginHeader}>
            <View style={styles.lockPill}>
              <IconShield size={15} color={adminColors.teal} />
              <Text style={styles.lockPillText}>Truy cập nội bộ được xác thực</Text>
            </View>
            <Text style={styles.loginHeading}>Đăng nhập Admin Console</Text>
            <Text style={styles.loginSubheading}>
              Sử dụng tài khoản quản trị viên được cấp phép để truy cập hệ thống vận hành PureSkin.
            </Text>
          </View>

          {!supabaseReady ? (
            <ErrorBanner
              tone="warning"
              message="Chưa cấu hình biến môi trường EXPO_PUBLIC_SUPABASE_URL hoặc EXPO_PUBLIC_SUPABASE_ANON_KEY trong file .env."
            />
          ) : null}

          {error ? <ErrorBanner message={error} /> : null}

          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={styles.label}>Email quản trị</Text>
              <TextInput
                value={email}
                onChangeText={t => {
                  setEmail(t);
                  if (error) setError(null);
                }}
                placeholder="admin@pureskin.vn"
                placeholderTextColor={adminColors.textLight}
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Mật khẩu</Text>
              <View style={styles.passwordWrap}>
                <TextInput
                  value={password}
                  onChangeText={t => {
                    setPassword(t);
                    if (error) setError(null);
                  }}
                  placeholder="Nhập mật khẩu quản trị"
                  placeholderTextColor={adminColors.textLight}
                  secureTextEntry={!showPassword}
                  onSubmitEditing={handleSubmit}
                  style={styles.passwordInput}
                />
                <Pressable
                  onPress={() => setShowPassword(prev => !prev)}
                  accessibilityLabel={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  style={[styles.eyeBtn, webPointer]}
                >
                  {showPassword ? (
                    <IconEyeOff size={17} color={adminColors.textSubtle} />
                  ) : (
                    <IconEye size={17} color={adminColors.textSubtle} />
                  )}
                </Pressable>
              </View>
            </View>

            <AdminButton
              label="Đăng nhập"
              variant="teal"
              loading={loading}
              disabled={!supabaseReady}
              onPress={handleSubmit}
              leftIcon={<IconLock size={15} color={adminColors.textWhite} />}
              style={styles.submitBtn}
            />
          </View>

          <View style={styles.internalNote}>
            <IconLock size={14} color={adminColors.textSubtle} />
            <Text style={styles.internalNoteText}>
              Cổng quản trị dành riêng cho nhân sự vận hành PureSkin. Tài khoản mới chỉ được cấp
              bởi Admin hệ thống trong mục Cài đặt.
            </Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  pageScroll: {
    flex: 1,
    backgroundColor: adminColors.canvas,
  },
  splitRoot: {
    flexGrow: 1,
    minHeight: '100%' as any,
    flexDirection: 'row',
    backgroundColor: adminColors.canvas,
  },
  splitRootCompact: {
    flexDirection: 'column',
  },
  leftPanel: {
    width: '48%',
    minHeight: 760,
    backgroundColor: adminColors.teal,
    paddingHorizontal: 52,
    paddingVertical: 48,
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  leftPanelCompact: {
    width: '100%',
    minHeight: 0,
    paddingHorizontal: 28,
    paddingVertical: 36,
  },
  orbTopRight: {
    position: 'absolute',
    top: -110,
    right: -90,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(230, 253, 248, 0.14)',
  },
  orbBottomLeft: {
    position: 'absolute',
    bottom: -120,
    left: -100,
    width: 340,
    height: 340,
    borderRadius: 170,
    backgroundColor: 'rgba(15, 118, 110, 0.35)',
  },
  leftInner: {
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
    gap: 28,
    zIndex: 2,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  brandIconBox: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: adminColors.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandName: {
    fontFamily: adminFont.family,
    fontSize: 22,
    fontWeight: '700',
    color: adminColors.textWhite,
    letterSpacing: -0.4,
  },
  adminBadge: {
    backgroundColor: 'rgba(230, 253, 248, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(230, 253, 248, 0.45)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  adminBadgeText: {
    fontFamily: adminFont.family,
    fontSize: 10,
    fontWeight: '700',
    color: adminColors.softMint,
    letterSpacing: 0.6,
  },
  brandSubtitle: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '500',
    color: 'rgba(230, 253, 248, 0.85)',
    marginTop: 1,
  },
  heroBlock: {
    gap: 12,
  },
  liveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: adminRadius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(230, 253, 248, 0.28)',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#A7F3D0',
  },
  liveChipText: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '600',
    color: adminColors.softMint,
  },
  heroTitle: {
    fontFamily: adminFont.family,
    fontSize: 32,
    fontWeight: '700',
    color: adminColors.textWhite,
    lineHeight: 40,
    letterSpacing: -0.6,
  },
  heroDesc: {
    fontFamily: adminFont.family,
    fontSize: 14.5,
    color: 'rgba(240, 253, 249, 0.9)',
    lineHeight: 22,
  },
  showcaseList: {
    gap: 12,
  },
  showcaseCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 13,
    padding: 16,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(230, 253, 248, 0.22)',
  },
  showcaseIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 118, 110, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  showcaseTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  showcaseTitle: {
    fontFamily: adminFont.family,
    fontSize: 14,
    fontWeight: '600',
    color: adminColors.textWhite,
  },
  showcaseMetricPill: {
    backgroundColor: 'rgba(230, 253, 248, 0.2)',
    borderRadius: adminRadius.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  showcaseMetricText: {
    fontFamily: adminFont.family,
    fontSize: 11,
    fontWeight: '600',
    color: adminColors.softMint,
  },
  showcaseDesc: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    color: 'rgba(240, 253, 249, 0.84)',
    lineHeight: 18,
  },
  leftFooter: {
    fontFamily: adminFont.family,
    fontSize: 12,
    color: 'rgba(230, 253, 248, 0.72)',
  },
  rightPanel: {
    width: '52%',
    backgroundColor: adminColors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    paddingVertical: 48,
  },
  rightPanelCompact: {
    width: '100%',
    paddingHorizontal: 20,
    paddingVertical: 32,
  },
  loginCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: adminColors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: adminColors.border,
    padding: 36,
    gap: 22,
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '0 14px 36px rgba(15, 23, 42, 0.06)' } as any)
      : {}),
  },
  loginHeader: {
    gap: 8,
  },
  lockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: adminColors.softMint,
    borderWidth: 1,
    borderColor: adminColors.mintBorderLight,
    borderRadius: adminRadius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 4,
  },
  lockPillText: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    fontWeight: '600',
    color: adminColors.teal,
  },
  loginHeading: {
    fontFamily: adminFont.family,
    fontSize: 24,
    fontWeight: '700',
    color: adminColors.textPrimary,
    letterSpacing: -0.4,
  },
  loginSubheading: {
    fontFamily: adminFont.family,
    fontSize: 13.5,
    color: adminColors.textSubtle,
    lineHeight: 20,
  },
  form: {
    gap: 16,
  },
  field: {
    gap: 7,
  },
  label: {
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '600',
    color: adminColors.textSecondary,
  },
  input: {
    height: 44,
    borderRadius: adminRadius.input,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surfaceSubtle,
    paddingHorizontal: 14,
    fontFamily: adminFont.family,
    fontSize: 14,
    color: adminColors.textPrimary,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  passwordWrap: {
    height: 44,
    borderRadius: adminRadius.input,
    borderWidth: 1,
    borderColor: adminColors.border,
    backgroundColor: adminColors.surfaceSubtle,
    paddingLeft: 14,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    fontFamily: adminFont.family,
    fontSize: 14,
    color: adminColors.textPrimary,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : {}),
  },
  eyeBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtn: {
    height: 46,
    marginTop: 4,
    borderRadius: adminRadius.input,
  },
  internalNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: adminColors.borderSubtle,
  },
  internalNoteText: {
    flex: 1,
    fontFamily: adminFont.family,
    fontSize: 12,
    color: adminColors.textSubtle,
    lineHeight: 18,
  },
});
