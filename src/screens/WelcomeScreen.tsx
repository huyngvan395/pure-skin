import React from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Image, 
  TouchableOpacity 
} from 'react-native';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { useApp } from '../store/AppContext';

export const WelcomeScreen: React.FC = () => {
  const { setCurrentScreen, isAuthenticated } = useApp();

  React.useEffect(() => {
    if (isAuthenticated) {
      setCurrentScreen('main');
    }
  }, [isAuthenticated, setCurrentScreen]);

  return (
    <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
      {/* Top Bar with Login / Skip to Login */}
      <View style={styles.topBar}>
        <TouchableOpacity 
          onPress={() => setCurrentScreen('login')}
          style={styles.loginLink}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Text style={styles.loginLinkText}>Đăng nhập</Text>
        </TouchableOpacity>

        <TouchableOpacity 
          onPress={() => setCurrentScreen(isAuthenticated ? 'main' : 'login')}
          style={styles.skipButton}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Text style={styles.skipText}>Bỏ qua khảo sát →</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.mainContent}>
        {/* Figma 288x288 Center Illustration */}
        <View style={styles.imageFrame}>
          <Image 
            source={require('../assets/images/welcome.png')} 
            style={styles.heroImage}
            resizeMode="contain"
          />
        </View>

        {/* Text Container */}
        <View style={styles.textContainer}>
          <Text style={styles.title}>
            Chào mừng đến với PureSkin AI
          </Text>
          <Text style={styles.subtitle}>
            Khám phá làn da của bạn. Xây dựng chu trình hoàn hảo dựa trên khoa học da liễu.
          </Text>
        </View>

        {/* Action Button: Bắt đầu */}
        <View style={styles.actionContainer}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setCurrentScreen('quiz')}
            style={styles.startButton}
          >
            <Text style={styles.startButtonText}>Khảo sát da & Bắt đầu</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setCurrentScreen('login')}
            style={styles.secondaryLoginButton}
          >
            <Text style={styles.secondaryLoginText}>Đã có tài khoản? Đăng nhập ngay</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  topBar: {
    height: 48,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.screenPadding,
  },
  loginLink: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  loginLinkText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  skipButton: {
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  skipText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
  },
  mainContent: {
    flex: 1,
    paddingHorizontal: spacing.screenPadding,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 40,
    paddingTop: 20,
  },
  imageFrame: {
    width: 288,
    height: 288,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  textContainer: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  title: {
    fontSize: 26,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 34,
    marginBottom: spacing.sm,
  },
  subtitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 22,
  },
  actionContainer: {
    width: '100%',
    paddingTop: spacing.lg,
  },
  startButton: {
    width: '100%',
    height: 52,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
  },
  secondaryLoginButton: {
    width: '100%',
    height: 46,
    marginTop: 10,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.subtle,
  },
  secondaryLoginText: {
    color: colors.primaryDark,
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
  },
});
