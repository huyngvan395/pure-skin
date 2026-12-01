import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import { AppProvider, useApp } from './src/store/AppContext';
import { WelcomeScreen } from './src/screens/WelcomeScreen';
import { QuizScreen } from './src/screens/QuizScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { ForgotPasswordModal } from './src/screens/ForgotPasswordModal';
import { MainScreen } from './src/screens/MainScreen';
import { CameraScanModal } from './src/screens/CameraScanModal';
import { ScanResultModal } from './src/screens/ScanResultModal';
import { CompareScansModal } from './src/screens/CompareScansModal';
import { HistoryListModal } from './src/screens/HistoryListModal';
import { ChatScreenModal } from './src/screens/ChatScreenModal';
import { ArticleDetailModal } from './src/screens/ArticleDetailModal';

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

export default function App() {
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
    backgroundColor: '#FFFFFF',
  },
});
