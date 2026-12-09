import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { Input } from '../components/common/Input';
import { Button } from '../components/common/Button';
import { useApp } from '../store/AppContext';

export const ForgotPasswordModal: React.FC = () => {
  const { setCurrentScreen } = useApp();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [email, setEmail] = useState<string>('quangchung@email.com');
  const [otpDigits, setOtpDigits] = useState<string[]>(['4', '8', '1', '9', '2', '6']);
  const [resendSeconds, setResendSeconds] = useState<number>(45);
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const otpRefs = useRef<Array<React.ComponentRef<typeof TextInput> | null>>([]);

  useEffect(() => {
    if (step !== 2 || resendSeconds <= 0) return;
    const timer = setInterval(() => {
      setResendSeconds(prev => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step, resendSeconds]);

  const handleOtpChange = (index: number, value: string) => {
    const clean = value.replace(/[^0-9]/g, '');
    const next = [...otpDigits];
    if (clean.length > 1) {
      // Handle paste of 6 digits
      const chars = clean.slice(0, 6).split('');
      for (let i = 0; i < 6; i++) {
        next[i] = chars[i] || '';
      }
      setOtpDigits(next);
      otpRefs.current[Math.min(chars.length, 5)]?.focus();
      return;
    }
    next[index] = clean;
    setOtpDigits(next);
    if (clean && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (index: number, key: string) => {
    if (key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleSendCode = () => {
    setErrorMsg(null);
    if (!email.trim()) {
      setErrorMsg('Vui lòng nhập địa chỉ email đã đăng ký.');
      return;
    }
    setResendSeconds(45);
    setStep(2);
  };

  const handleVerifyOtp = () => {
    setErrorMsg(null);
    const code = otpDigits.join('');
    if (code.length < 6) {
      setErrorMsg('Vui lòng nhập đầy đủ mã xác nhận gồm 6 chữ số.');
      return;
    }
    setStep(3);
  };

  const handleSavePassword = () => {
    setErrorMsg(null);
    if (newPassword.length < 8) {
      setErrorMsg('Mật khẩu mới phải có độ dài ít nhất 8 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Xác nhận mật khẩu không trùng khớp.');
      return;
    }
    setStep(4);
  };

  const formatTimer = (sec: number) => `0:${sec < 10 ? `0${sec}` : sec}`;

  return (
    <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() =>
            step > 1 && step < 4
              ? setStep((step - 1) as 1 | 2 | 3)
              : setCurrentScreen('login')
          }
        >
          <Ionicons name="chevron-back" size={20} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {step === 1 && 'Quên mật khẩu'}
          {step === 2 && 'Nhập mã xác nhận'}
          {step === 3 && 'Tạo mật khẩu mới'}
          {step === 4 && 'Hoàn tất'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={styles.content}>
        {errorMsg && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={18} color="#DC2626" />
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        )}

        {step === 1 && (
          <View style={styles.stepSection}>
            <Text style={styles.instructionText}>
              Nhập email đã đăng ký, chúng tôi sẽ gửi mã xác nhận để đặt lại mật khẩu.
            </Text>
            <Input
              label="Email"
              placeholder="Nhập email của bạn"
              keyboardType="email-address"
              autoCapitalize="none"
              iconName="mail-outline"
              value={email}
              onChangeText={setEmail}
            />
            <Button
              title="Gửi mã xác nhận"
              size="lg"
              onPress={handleSendCode}
              style={{ marginTop: spacing.md }}
            />
          </View>
        )}

        {step === 2 && (
          <View style={styles.stepSection}>
            <Text style={styles.instructionText}>
              Mã gồm 6 số đã được gửi tới email{' '}
              <Text style={styles.emailHighlight}>{email}</Text>
            </Text>

            {/* 6 Separate OTP Boxes (Synced with Figma 615:2502) */}
            <View style={styles.otpRow}>
              {otpDigits.map((digit, idx) => (
                <TextInput
                  key={`otp-${idx}`}
                  ref={el => {
                    otpRefs.current[idx] = el;
                  }}
                  style={[styles.otpBox, digit ? styles.otpBoxFilled : null]}
                  value={digit}
                  onChangeText={val => handleOtpChange(idx, val)}
                  onKeyPress={({ nativeEvent }) => handleOtpKeyPress(idx, nativeEvent.key)}
                  keyboardType="number-pad"
                  maxLength={6}
                  textAlign="center"
                  selectTextOnFocus
                />
              ))}
            </View>

            <View style={styles.resendRow}>
              {resendSeconds > 0 ? (
                <Text style={styles.resendTimerText}>
                  Gửi lại mã sau {formatTimer(resendSeconds)}
                </Text>
              ) : (
                <TouchableOpacity
                  onPress={() => setResendSeconds(45)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.resendActiveText}>Gửi lại mã ngay</Text>
                </TouchableOpacity>
              )}
            </View>

            <Button
              title="Xác nhận"
              size="lg"
              onPress={handleVerifyOtp}
              style={{ marginTop: spacing.sm }}
            />
          </View>
        )}

        {step === 3 && (
          <View style={styles.stepSection}>
            <Text style={styles.instructionText}>
              Tạo mật khẩu mới có ít nhất 8 ký tự để bảo vệ tài khoản của bạn.
            </Text>
            <Input
              label="Mật khẩu mới"
              placeholder="Ít nhất 8 ký tự"
              isPassword
              iconName="lock-closed-outline"
              value={newPassword}
              onChangeText={setNewPassword}
            />
            <Input
              label="Xác nhận mật khẩu"
              placeholder="Nhập lại mật khẩu"
              isPassword
              iconName="shield-checkmark-outline"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
            <Button
              title="Lưu mật khẩu mới"
              size="lg"
              onPress={handleSavePassword}
              style={{ marginTop: spacing.md }}
            />
          </View>
        )}

        {step === 4 && (
          <View style={styles.successBox}>
            <View style={styles.successIconCircle}>
              <Ionicons name="checkmark-circle" size={48} color={colors.primary} />
            </View>
            <Text style={styles.successTitle}>Đổi mật khẩu thành công!</Text>
            <Text style={styles.instructionText}>
              Mật khẩu cho tài khoản {email} đã được cập nhật an toàn.
            </Text>
            <Button
              title="Quay lại Đăng nhập"
              size="lg"
              onPress={() => setCurrentScreen('login')}
              style={{ width: '100%', marginTop: spacing.md }}
            />
          </View>
        )}
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screenPadding,
    paddingVertical: spacing.md,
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
  headerTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  content: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.xxl,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  errorText: {
    flex: 1,
    fontSize: typography.size.sm,
    color: '#DC2626',
  },
  stepSection: {
    gap: spacing.md,
  },
  instructionText: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.muted,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  emailHighlight: {
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.text.primary,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginVertical: spacing.sm,
  },
  otpBox: {
    flex: 1,
    height: 54,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    fontSize: 20,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  otpBoxFilled: {
    borderColor: colors.primary,
    backgroundColor: '#EFFCF8',
  },
  resendRow: {
    alignItems: 'center',
    marginVertical: 4,
  },
  resendTimerText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
  resendActiveText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: colors.teal,
  },
  successBox: {
    alignItems: 'center',
    paddingTop: spacing.xl,
  },
  successIconCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  successTitle: {
    fontSize: typography.size.xl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    marginBottom: spacing.xs,
  },
});
