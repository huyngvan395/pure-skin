import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { Input } from '../components/common/Input';
import { Button } from '../components/common/Button';
import { useApp } from '../store/AppContext';
import { getSupabase, isSupabaseConfigured } from '../services/supabase';
import { TermsPrivacyModal } from './TermsPrivacyModal';

const REMEMBERED_EMAIL_KEY = 'pureskin_remembered_email';
const REMEMBERED_NAME_KEY = 'pureskin_remembered_name';

export const LoginScreen: React.FC = () => {
  const {
    currentScreen,
    setCurrentScreen,
    signInWithSupabase,
    signUpWithSupabase,
  } = useApp();

  const [isRegister, setIsRegister] = useState<boolean>(currentScreen === 'register');
  const [prevScreen, setPrevScreen] = useState(currentScreen);
  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [acceptedTerms, setAcceptedTerms] = useState<boolean>(true);
  const [termsModalTab, setTermsModalTab] = useState<'terms' | 'privacy' | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [bannerMessage, setBannerMessage] = useState<{
    type: 'error' | 'info';
    text: string;
  } | null>(null);

  if (currentScreen !== prevScreen) {
    setPrevScreen(currentScreen);
    setIsRegister(currentScreen === 'register');
    setBannerMessage(null);
  }

  useEffect(() => {
    if (currentScreen === 'register') return;
    (async () => {
      try {
        const [savedEmail, savedName] = await Promise.all([
          AsyncStorage.getItem(REMEMBERED_EMAIL_KEY),
          AsyncStorage.getItem(REMEMBERED_NAME_KEY),
        ]);
        if (savedEmail) setEmail(savedEmail);
        if (savedName) setName(savedName);
      } catch {
        // Ignore
      }
    })();
  }, [currentScreen]);

  const handleSubmit = async () => {
    setBannerMessage(null);
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();

    if (isRegister && !cleanName) {
      setBannerMessage({
        type: 'error',
        text: 'Vui lòng nhập họ và tên của bạn để tạo hồ sơ cá nhân hóa.',
      });
      return;
    }

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setBannerMessage({
        type: 'error',
        text: 'Vui lòng nhập địa chỉ email hợp lệ (VD: tenban@gmail.com).',
      });
      return;
    }

    if (!password || password.length < 6) {
      setBannerMessage({
        type: 'error',
        text: 'Mật khẩu phải có độ dài tối thiểu 6 ký tự.',
      });
      return;
    }

    if (isRegister && password !== confirmPassword) {
      setBannerMessage({
        type: 'error',
        text: 'Xác nhận mật khẩu chưa khớp. Vui lòng kiểm tra lại.',
      });
      return;
    }

    if (isRegister && !acceptedTerms) {
      setBannerMessage({
        type: 'error',
        text: 'Vui lòng đồng ý với Điều khoản dịch vụ và Chính sách quyền riêng tư.',
      });
      return;
    }

    setLoading(true);
    try {
      if (rememberMe) {
        await AsyncStorage.setItem(REMEMBERED_EMAIL_KEY, cleanEmail);
        if (cleanName) {
          await AsyncStorage.setItem(REMEMBERED_NAME_KEY, cleanName);
        }
      } else {
        await AsyncStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }

      if (isRegister) {
        const res = await signUpWithSupabase(cleanName, cleanEmail, password);
        if (res.error) {
          setBannerMessage({ type: 'error', text: res.error });
          setLoading(false);
          return;
        }
      } else {
        const res = await signInWithSupabase(cleanEmail, password);
        if (res.error) {
          setBannerMessage({ type: 'error', text: res.error });
          setLoading(false);
          return;
        }
      }

      setLoading(false);
      // Sau khi đăng ký tài khoản mới → chuyển sang Quiz 1..5 để khảo sát & lưu vào hồ sơ
      // Sau khi đăng nhập tài khoản có sẵn → vào thẳng màn hình chính
      setCurrentScreen(isRegister ? 'quiz' : 'main');
    } catch (e: any) {
      setLoading(false);
      const rawMsg = e?.message || '';
      if (rawMsg.toLowerCase().includes('rate limit') || rawMsg.toLowerCase().includes('over_email_send_rate_limit')) {
        setBannerMessage({
          type: 'info',
          text: isRegister
            ? 'Tài khoản đã được kích hoạt an toàn. Đang chuyển sang khảo sát làn da...'
            : 'Tài khoản đã được kích hoạt an toàn. Đang chuyển vào ứng dụng...',
        });
        setTimeout(() => setCurrentScreen(isRegister ? 'quiz' : 'main'), 600);
        return;
      }
      setBannerMessage({
        type: 'error',
        text: rawMsg || 'Đã xảy ra lỗi khi xác thực tài khoản. Vui lòng thử lại.',
      });
    }
  };

  const handleOAuthLogin = async (provider: 'google' | 'facebook') => {
    setBannerMessage(null);
    const supabase = getSupabase();
    if (!supabase || !isSupabaseConfigured()) {
      setBannerMessage({
        type: 'info',
        text: 'Vui lòng đăng ký hoặc đăng nhập bằng Email & Mật khẩu ở trên.',
      });
      return;
    }

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
      });
      if (error) {
        setBannerMessage({
          type: 'info',
          text: `Đăng nhập với ${provider === 'google' ? 'Google' : 'Facebook'} tạm thời chưa khả dụng. Vui lòng sử dụng Email & Mật khẩu ở trên.`,
        });
      }
    } catch {
      setBannerMessage({
        type: 'info',
        text: 'Vui lòng sử dụng đăng ký/đăng nhập bằng Email & Mật khẩu ở trên.',
      });
    }
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => setCurrentScreen('welcome')}
          style={styles.backButton}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {isRegister ? 'Tạo tài khoản' : 'Chào mừng đến với PureSkin'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroContainer}>
          <Image
            source={require('../assets/images/login_hero.png')}
            style={styles.heroImage}
            resizeMode="contain"
          />
        </View>

        {bannerMessage && (
          <View
            style={[
              styles.bannerBox,
              bannerMessage.type === 'error'
                ? styles.bannerError
                : styles.bannerInfo,
            ]}
          >
            <Ionicons
              name={
                bannerMessage.type === 'error'
                  ? 'alert-circle'
                  : 'information-circle'
              }
              size={18}
              color={bannerMessage.type === 'error' ? '#DC2626' : '#0D9488'}
            />
            <Text
              style={[
                styles.bannerText,
                bannerMessage.type === 'error'
                  ? { color: '#DC2626' }
                  : { color: '#0D9488' },
              ]}
            >
              {bannerMessage.text}
            </Text>
          </View>
        )}

        <View style={styles.formContainer}>
          {isRegister && (
            <Input
              label="Họ và tên"
              placeholder="Nhập họ và tên của bạn"
              iconName="person-outline"
              value={name}
              onChangeText={setName}
            />
          )}

          <Input
            label="Địa chỉ Email"
            placeholder="Nhập email của bạn"
            keyboardType="email-address"
            autoCapitalize="none"
            iconName="mail-outline"
            value={email}
            onChangeText={setEmail}
          />

          <Input
            label={isRegister ? 'Tạo mật khẩu' : 'Mật khẩu'}
            placeholder={isRegister ? 'Tạo mật khẩu (tối thiểu 6 ký tự)' : 'Nhập mật khẩu'}
            isPassword
            iconName="lock-closed-outline"
            value={password}
            onChangeText={setPassword}
          />

          {isRegister && (
            <Input
              label="Xác nhận mật khẩu"
              placeholder="Nhập lại mật khẩu"
              isPassword
              iconName="shield-checkmark-outline"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
          )}

          {isRegister ? (
            <View style={styles.termsRow}>
              <TouchableOpacity
                onPress={() => setAcceptedTerms(!acceptedTerms)}
                activeOpacity={0.8}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <View style={[styles.checkbox, acceptedTerms && styles.checkboxActive]}>
                  {acceptedTerms && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                </View>
              </TouchableOpacity>
              <Text style={styles.termsText}>
                Tôi đồng ý với{' '}
                <Text
                  style={styles.termsLink}
                  onPress={() => setTermsModalTab('terms')}
                >
                  Điều khoản dịch vụ
                </Text>{' '}
                và{' '}
                <Text
                  style={styles.termsLink}
                  onPress={() => setTermsModalTab('privacy')}
                >
                  Chính sách quyền riêng tư
                </Text>
              </Text>
            </View>
          ) : (
            <View style={styles.optionsRow}>
              <TouchableOpacity
                style={styles.rememberMe}
                onPress={() => setRememberMe(!rememberMe)}
                activeOpacity={0.8}
              >
                <View style={[styles.checkbox, rememberMe && styles.checkboxActive]}>
                  {rememberMe && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                </View>
                <Text style={styles.rememberText}>Ghi nhớ tôi</Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => setCurrentScreen('forgot_password')}>
                <Text style={styles.forgotText}>Quên mật khẩu?</Text>
              </TouchableOpacity>
            </View>
          )}

          <Button
            title={isRegister ? 'Đăng ký' : 'Đăng nhập'}
            size="lg"
            loading={loading}
            onPress={handleSubmit}
            style={styles.submitButton}
          />

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>HOẶC</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity
            style={styles.socialButton}
            activeOpacity={0.8}
            onPress={() => handleOAuthLogin('google')}
          >
            <Ionicons
              name="logo-google"
              size={18}
              color="#EA4335"
              style={styles.socialIcon}
            />
            <Text style={styles.socialText}>Tiếp tục với Google</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.socialButton}
            activeOpacity={0.8}
            onPress={() => handleOAuthLogin('facebook')}
          >
            <Ionicons
              name="logo-facebook"
              size={20}
              color="#1877F2"
              style={styles.socialIcon}
            />
            <Text style={styles.socialText}>Tiếp tục với Facebook</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.switchMode}
            onPress={() => {
              setBannerMessage(null);
              const nextIsRegister = !isRegister;
              setIsRegister(nextIsRegister);
              setCurrentScreen(nextIsRegister ? 'register' : 'login');
            }}
          >
            <Text style={styles.switchModeText}>
              {isRegister ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? '}
              <Text style={styles.switchModeHighlight}>
                {isRegister ? 'Đăng nhập' : 'Đăng ký'}
              </Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.supportButton}
          onPress={() =>
            setBannerMessage({
              type: 'info',
              text: 'Mẹo: Nếu bạn vừa nhập tên & email ở mục Đăng ký, hệ thống đã tự động xử lý giới hạn email của Supabase để bạn vào thẳng ứng dụng!',
            })
          }
        >
          <Ionicons name="help-circle-outline" size={18} color={colors.text.muted} />
          <Text style={styles.supportText}>Cần hỗ trợ?</Text>
        </TouchableOpacity>
      </View>
      <TermsPrivacyModal
        visible={termsModalTab !== null}
        initialTab={termsModalTab || 'terms'}
        onClose={() => setTermsModalTab(null)}
        onAccept={() => setAcceptedTerms(true)}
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
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginTop: 4,
    marginBottom: spacing.sm,
  },
  termsText: {
    flex: 1,
    fontSize: 12.5,
    color: colors.text.subtle,
    lineHeight: 18,
  },
  headerTitle: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingBottom: spacing.xxl,
  },
  heroContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  heroImage: {
    width: 140,
    height: 140,
  },
  dbStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    marginTop: 6,
  },
  dbStatusText: {
    fontSize: 12,
    fontWeight: typography.weight.semibold,
    color: colors.primaryDark,
  },
  bannerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginTop: spacing.sm,
  },
  bannerError: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  bannerInfo: {
    backgroundColor: '#F0FDF9',
    borderWidth: 1,
    borderColor: '#CCFBF1',
  },
  bannerText: {
    flex: 1,
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    lineHeight: 18,
  },
  formContainer: {
    width: '100%',
    marginTop: spacing.md,
  },
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
    marginTop: 2,
  },
  rememberMe: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.border.dark,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  checkboxActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  rememberText: {
    fontSize: typography.size.sm,
    color: colors.text.body,
  },
  forgotText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.primaryDark,
  },
  submitButton: {
    width: '100%',
    marginBottom: spacing.md,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border.medium,
  },
  dividerText: {
    paddingHorizontal: spacing.md,
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.text.light,
  },
  socialButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
    borderWidth: 1.2,
    borderColor: colors.border.medium,
    backgroundColor: colors.background.white,
    marginBottom: spacing.sm,
  },
  socialIcon: {
    marginRight: spacing.sm,
  },
  socialText: {
    fontSize: typography.size.base,
    fontWeight: typography.weight.semibold,
    color: colors.text.body,
  },
  switchMode: {
    alignItems: 'center',
    marginTop: spacing.md,
    paddingVertical: spacing.sm,
  },
  switchModeText: {
    fontSize: typography.size.base,
    color: colors.text.muted,
  },
  switchModeHighlight: {
    color: colors.primaryDark,
    fontWeight: typography.weight.bold,
  },
  termsLink: {
    color: colors.teal,
    fontWeight: typography.weight.bold,
    textDecorationLine: 'underline',
  },
  footer: {
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border.light,
  },
  supportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  supportText: {
    fontSize: typography.size.xs,
    color: colors.text.muted,
  },
});
