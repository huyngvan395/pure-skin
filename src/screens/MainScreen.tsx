import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useApp } from '../store/AppContext';
import { BottomTabBar } from '../components/layout/BottomTabBar';
import { AnalysisHubScreen } from './AnalysisHubScreen';
import { RoutineScreen } from './RoutineScreen';
import { ExploreScreen } from './ExploreScreen';
import { ProgressScreen } from './ProgressScreen';
import { ProfileScreen } from './ProfileScreen';

export const MainScreen: React.FC = () => {
  const { activeTab, setActiveTab } = useApp();

  const renderActiveTab = () => {
    switch (activeTab) {
      case 'analysis':
        return <AnalysisHubScreen />;
      case 'routine':
        return <RoutineScreen />;
      case 'explore':
        return <ExploreScreen />;
      case 'progress':
        return <ProgressScreen />;
      case 'profile':
        return <ProfileScreen />;
      default:
        return <AnalysisHubScreen />;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.tabContent}>
        {renderActiveTab()}
      </View>
      <BottomTabBar 
        activeTab={activeTab} 
        onTabChange={setActiveTab} 
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  tabContent: {
    flex: 1,
  },
});

