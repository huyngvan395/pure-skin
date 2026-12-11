import React from 'react';
import { ActivityIndicator, View, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { Ionicons } from '@expo/vector-icons';
import { AppProvider, useApp } from './store/AppContext';
import { colors } from './theme/colors';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { QuizScreen } from './screens/QuizScreen';
import { LoginScreen } from './screens/LoginScreen';
import { ForgotPasswordModal } from './screens/ForgotPasswordModal';
import { MainScreen } from './screens/MainScreen';
import { CameraScanModal } from './screens/CameraScanModal';
import { ScanResultModal } from './screens/ScanResultModal';
import { HeatmapModal } from './screens/HeatmapModal';
import { CompareScansModal } from './screens/CompareScansModal';
import { HistoryListModal } from './screens/HistoryListModal';
import { ChatScreenModal } from './screens/ChatScreenModal';
import { ArticleDetailModal } from './screens/ArticleDetailModal';

const RootNavigator: React.FC = () => {
  const { currentScreen, selectedArticle, isAuthenticated } = useApp();

  const renderScreen = () => {
    // Public onboarding & auth screens
    if (currentScreen === 'welcome') return <WelcomeScreen />;
    if (currentScreen === 'quiz') return <QuizScreen />;
    if (currentScreen === 'login' || currentScreen === 'register') return <LoginScreen />;
    if (currentScreen === 'forgot_password') return <ForgotPasswordModal />;

    // Enforce authentication before accessing any main app screen
    if (!isAuthenticated) {
      return <LoginScreen />;
    }

    switch (currentScreen) {
      case 'camera_scan':
        return <CameraScanModal />;
      case 'scan_result':
        return <ScanResultModal />;
      case 'heatmap':
        return <HeatmapModal />;
      case 'compare_scans':
        return <CompareScansModal />;
      case 'history_list':
        return <HistoryListModal />;
      case 'chat':
        return <ChatScreenModal />;
      case 'main':
      default:
        return <MainScreen />;
    }
  };

  return (
    <View style={styles.container}>
      <ExpoStatusBar style={currentScreen === 'camera_scan' ? 'light' : 'dark'} />
      {renderScreen()}
      {selectedArticle && <ArticleDetailModal />}
    </View>
  );
};

export default function MobileAppRoot() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded && !fontError) {
    return (
      <View style={styles.splashWrap}>
        <View style={styles.splashLogo}>
          <Ionicons name="leaf" size={30} color={colors.text.white} />
        </View>
        <Text style={styles.splashBrand}>PureSkin</Text>
        <ActivityIndicator size="small" color={colors.teal} style={{ marginTop: 14 }} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background.white,
  },
  splashWrap: {
    flex: 1,
    backgroundColor: colors.background.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashLogo: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  splashBrand: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text.primary,
    letterSpacing: -0.3,
  },
});

