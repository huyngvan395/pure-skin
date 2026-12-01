import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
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
  const [otp, setOtp] = useState<string>('8888');
  const [newPassword, setNewPassword] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSendCode = () => {
    setErrorMsg(null);
    if (!email.trim()) {
      setErrorMsg('Vui lòng nhập địa chỉ email đã đăng ký.');
      return;
    }
    setStep(2);
  };

  const handleVerifyOtp = () => {
    setErrorMsg(null);
    if (otp.trim().length < 4) {
      setErrorMsg('Vui lòng nhập mã xác nhận 4 chữ số.');
      return;
    }
    setStep(3);
  };

  const handleSavePassword = () => {
    setErrorMsg(null);
    if (newPassword.length < 6) {
      setErrorMsg('Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    setStep(4);
  };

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
          <Ionicons name="arrow-back" size={24} color={colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {step === 1 && 'Quên mật khẩu'}
          {step === 2 && 'Nhập mã xác nhận'}
          {step === 3 && 'Tạo mật khẩu mới'}
          {step === 4 && 'Hoàn tất'}
        </Text>
        <View style={{ width: 32 }} />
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
              Nhập email đã đăng ký của bạn. Chúng tôi sẽ gửi mã OTP xác nhận để đặt lại mật khẩu.
            </Text>
            <Input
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
              Mã xác nhận 4 chữ số đã được gửi tới email {email}. Vui lòng kiểm tra hộp thư.
            </Text>
            <Input
              placeholder="Nhập mã 4 chữ số (VD: 8888)"
              keyboardType="number-pad"
              maxLength={4}
              iconName="key-outline"
              value={otp}
              onChangeText={setOtp}
            />
            <Button
              title="Xác nhận mã"
              size="lg"
              onPress={handleVerifyOtp}
              style={{ marginTop: spacing.md }}
            />
          </View>
        )}

        {step === 3 && (
          <View style={styles.stepSection}>
            <Text style={styles.instructionText}>
              Nhập mật khẩu mới của bạn. Mật khẩu phải có độ dài tối thiểu 6 ký tự.
            </Text>
            <Input
              placeholder="Nhập mật khẩu mới"
              isPassword
              iconName="lock-closed-outline"
              value={newPassword}
              onChangeText={setNewPassword}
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
    padding: spacing.xs,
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
    padding: spacing.md,
    borderRadius: borderRadius.md,
    marginBottom: spacing.md,
  },
  errorText: {
    flex: 1,
    fontSize: typography.size.xs,
    color: '#DC2626',
  },
  stepSection: {
    width: '100%',
  },
  instructionText: {
    fontSize: typography.size.base,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.muted,
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  successBox: {
    alignItems: 'center',
    paddingTop: spacing.xl,
  },
  successIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  successTitle: {
    fontSize: typography.size.xl,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
});
