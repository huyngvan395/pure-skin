import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  getSupabase,
  isSupabaseConfigured,
  loadStoredCredentials,
} from '../services/supabase';
import { ToastContainer } from './components/AdminUI';
import { Sidebar } from './components/Sidebar';
import { TopHeader } from './components/TopHeader';
import { AdminLoginScreen } from './screens/AdminLoginScreen';
import { AiMonitoringScreen } from './screens/AiMonitoringScreen';
import { ContentCatalogScreen } from './screens/ContentCatalogScreen';
import { OverviewScreen } from './screens/OverviewScreen';
import { SystemSettingsScreen } from './screens/SystemSettingsScreen';
import { UsersScreen } from './screens/UsersScreen';
import {
  fetchAiMonitoring,
  getAdminSession,
  pingSystemServices,
  signOutAdmin,
} from './services/adminService';
import { adminColors, adminFont } from './theme/adminTheme';
import { AdminRoute, AdminSessionUser, ToastMessage } from './types';
import { formatRelativeTimeVi } from './utils/csvExport';

export const AdminApp: React.FC = () => {
  const [booting, setBooting] = useState(true);
  const [sessionUser, setSessionUser] = useState<AdminSessionUser | null>(null);
  const [activeRoute, setActiveRoute] = useState<AdminRoute>('overview');
  const [globalSearch, setGlobalSearch] = useState('');
  const [aiHealthy, setAiHealthy] = useState(true);
  const [alertItems, setAlertItems] = useState<
    {
      id: string;
      title: string;
      subtitle?: string;
      time: string;
      tone?: 'warning' | 'error' | 'success';
    }[]
  >([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [syncVersion, setSyncVersion] = useState(0);

  const exporterRef = useRef<(() => void) | null>(null);
  const settingsActionsRef = useRef<{ reset: () => void; save: () => void } | null>(null);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const lastSyncAtRef = useRef(0);
  const syncDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sessionSyncingRef = useRef(false);

  const triggerSilentSync = useCallback((force = false) => {
    const now = Date.now();
    if (!force && now - lastSyncAtRef.current < 9000) return;
    lastSyncAtRef.current = now;
    setSyncVersion(v => v + 1);

    if (sessionSyncingRef.current) return;
    sessionSyncingRef.current = true;
    getAdminSession()
      .then(freshUser => {
        if (!freshUser) {
          setSessionUser(null);
          return;
        }
        setSessionUser(prev => {
          if (
            prev &&
            prev.id === freshUser.id &&
            prev.name === freshUser.name &&
            prev.email === freshUser.email &&
            prev.role === freshUser.role &&
            prev.initials === freshUser.initials
          ) {
            return prev;
          }
          return freshUser;
        });
      })
      .catch(() => {
        // Ignore transient background refresh failures
      })
      .finally(() => {
        sessionSyncingRef.current = false;
      });
  }, []);

  const registerSettingsActions = useCallback(
    (actions: { reset: () => void; save: () => void }) => {
      settingsActionsRef.current = actions;
    },
    []
  );

  const pushToast = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts(prev => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const registerExporter = useCallback((fn: () => void) => {
    exporterRef.current = fn;
  }, []);

  // Inject Inter font & desktop scroll polish on Web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.title = 'PureSkin · Admin Console';

    if (!document.getElementById('pureskin-admin-inter-font')) {
      const link = document.createElement('link');
      link.id = 'pureskin-admin-inter-font';
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap';
      document.head.appendChild(link);
    }

    if (!document.getElementById('pureskin-admin-base-css')) {
      const style = document.createElement('style');
      style.id = 'pureskin-admin-base-css';
      style.textContent = `
        html, body, #root { height: 100%; margin: 0; padding: 0; background: #F8FAFC; font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
        * { box-sizing: border-box; }
      `;
      document.head.appendChild(style);
    }
  }, []);

  // Boot Supabase credentials + active admin session
  useEffect(() => {
    let mounted = true;
    (async () => {
      await loadStoredCredentials();
      const user = await getAdminSession();
      if (!mounted) return;
      setSessionUser(user);
      setBooting(false);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Load lightweight system health + recent AI alerts when signed in
  useEffect(() => {
    if (!sessionUser) return;
    let mounted = true;
    (async () => {
      const [services, aiRes] = await Promise.all([
        pingSystemServices(),
        fetchAiMonitoring(),
      ]);
      if (!mounted) return;
      setAiHealthy(services.every(s => s.healthy));
      const alerts = (aiRes.data.scans || [])
        .filter(s => s.aiStatus === 'Lỗi AI' || s.aiStatus === 'Cảnh báo')
        .slice(0, 4)
        .map(s => ({
          id: s.id,
          title:
            s.aiStatus === 'Lỗi AI'
              ? `${s.shortCode} · ${s.aiErrorMessage || 'Lỗi kết nối Model'}`
              : `${s.shortCode} · Cảnh báo ảnh thiếu sáng (${s.aiConfidence}%)`,
          subtitle: s.userName,
          time: formatRelativeTimeVi(s.createdAt),
          tone: (s.aiStatus === 'Lỗi AI' ? 'error' : 'warning') as 'error' | 'warning',
        }));
      setAlertItems(alerts);
    })();
    return () => {
      mounted = false;
    };
  }, [sessionUser, activeRoute, syncVersion]);

  // Live auto-sync from Supabase: Realtime (postgres_changes) + Window Focus / Visibility + Active-tab polling fallback
  const sessionUserId = sessionUser?.id ?? null;
  useEffect(() => {
    if (!sessionUserId) return;

    const scheduleRealtimeSync = () => {
      if (syncDebounceRef.current) clearTimeout(syncDebounceRef.current);
      syncDebounceRef.current = setTimeout(() => {
        triggerSilentSync(true);
      }, 300);
    };

    let channel: any = null;
    if (isSupabaseConfigured()) {
      try {
        const supabase = getSupabase();
        if (supabase) {
          channel = supabase
            .channel('pureskin-admin-live-sync')
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'profiles' },
              scheduleRealtimeSync
            )
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'skin_scans' },
              scheduleRealtimeSync
            )
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'journal_entries' },
              scheduleRealtimeSync
            )
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'admin_users' },
              scheduleRealtimeSync
            )
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'admin_quiz_options' },
              scheduleRealtimeSync
            )
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'admin_catalog_products' },
              scheduleRealtimeSync
            )
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'admin_system_settings' },
              scheduleRealtimeSync
            )
            .on(
              'postgres_changes',
              { event: '*', schema: 'public', table: 'admin_audit_logs' },
              scheduleRealtimeSync
            )
            .subscribe();
        }
      } catch (e) {
        console.warn('[AdminApp] Realtime channel setup skipped:', e);
      }
    }

    const handleWindowFocus = () => {
      triggerSilentSync(true);
    };
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && !document.hidden) {
        triggerSilentSync(true);
      }
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
      window.addEventListener('focus', handleWindowFocus);
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    const pollInterval = setInterval(() => {
      if (Platform.OS === 'web' && typeof document !== 'undefined' && document.hidden) return;
      triggerSilentSync(false);
    }, 12000);

    return () => {
      if (syncDebounceRef.current) {
        clearTimeout(syncDebounceRef.current);
        syncDebounceRef.current = null;
      }
      clearInterval(pollInterval);
      if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
        window.removeEventListener('focus', handleWindowFocus);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      if (channel && isSupabaseConfigured()) {
        try {
          const supabase = getSupabase();
          if (supabase) {
            void supabase.removeChannel(channel);
          }
        } catch {}
      }
    };
  }, [sessionUserId, triggerSilentSync]);

  const handleSignOut = async () => {
    await signOutAdmin();
    setSessionUser(null);
    setActiveRoute('overview');
    pushToast('info', 'Đã đăng xuất khỏi Admin Console.');
  };

  const handleExportCsv = () => {
    if (exporterRef.current) {
      exporterRef.current();
    } else {
      pushToast('info', 'Màn hình hiện tại chưa có dữ liệu để xuất CSV.');
    }
  };

  if (booting) {
    return (
      <View style={styles.bootWrap}>
        <ActivityIndicator size="large" color={adminColors.teal} />
        <Text style={styles.bootText}>Đang khởi tạo PureSkin Admin Console...</Text>
      </View>
    );
  }

  if (!sessionUser) {
    return (
      <View style={styles.fullRoot}>
        <AdminLoginScreen
          onAuthenticated={user => {
            setSessionUser(user);
            pushToast('success', `Chào mừng ${user.name} quay lại Admin Console.`);
          }}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </View>
    );
  }

  return (
    <View style={styles.shell}>
      <Sidebar
        activeRoute={activeRoute}
        onSelectRoute={route => {
          setActiveRoute(route);
          setGlobalSearch('');
        }}
        sessionUser={sessionUser}
        aiHealthy={aiHealthy}
        onSignOut={handleSignOut}
      />

      <View style={styles.mainColumn}>
        <TopHeader
          activeRoute={activeRoute}
          globalSearch={globalSearch}
          onGlobalSearchChange={setGlobalSearch}
          onExportCsv={handleExportCsv}
          onSettingsReset={() => settingsActionsRef.current?.reset()}
          onSettingsSave={() => settingsActionsRef.current?.save()}
          settingsSaving={settingsSaving}
          alertCount={alertItems.length}
          alertItems={alertItems}
        />

        <ScrollView
          style={styles.contentScroll}
          contentContainerStyle={styles.contentInner}
        >
          {activeRoute === 'overview' ? (
            <OverviewScreen
              sessionUser={sessionUser}
              globalSearch={globalSearch}
              syncVersion={syncVersion}
              onNavigate={setActiveRoute}
              onRegisterExporter={registerExporter}
              onToast={pushToast}
            />
          ) : null}

          {activeRoute === 'users' ? (
            <UsersScreen
              sessionUser={sessionUser}
              globalSearch={globalSearch}
              syncVersion={syncVersion}
              onRegisterExporter={registerExporter}
              onToast={pushToast}
            />
          ) : null}

          {activeRoute === 'ai_monitoring' ? (
            <AiMonitoringScreen
              sessionUser={sessionUser}
              globalSearch={globalSearch}
              syncVersion={syncVersion}
              onRegisterExporter={registerExporter}
              onToast={pushToast}
            />
          ) : null}

          {activeRoute === 'content' ? (
            <ContentCatalogScreen
              sessionUser={sessionUser}
              globalSearch={globalSearch}
              syncVersion={syncVersion}
              onRegisterExporter={registerExporter}
              onToast={pushToast}
            />
          ) : null}

          {activeRoute === 'settings' ? (
            <SystemSettingsScreen
              sessionUser={sessionUser}
              syncVersion={syncVersion}
              onRegisterExporter={registerExporter}
              onRegisterSettingsActions={registerSettingsActions}
              onSavingChange={setSettingsSaving}
              onToast={pushToast}
            />
          ) : null}
        </ScrollView>
      </View>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </View>
  );
};

export default AdminApp;

const styles = StyleSheet.create({
  fullRoot: {
    flex: 1,
    backgroundColor: adminColors.canvas,
  },
  bootWrap: {
    flex: 1,
    backgroundColor: adminColors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  bootText: {
    fontFamily: adminFont.family,
    fontSize: 13.5,
    fontWeight: '500',
    color: adminColors.textSubtle,
  },
  shell: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: adminColors.canvas,
    minHeight: '100%' as any,
  },
  mainColumn: {
    flex: 1,
    minWidth: 0,
    backgroundColor: adminColors.canvas,
  },
  contentScroll: {
    flex: 1,
  },
  contentInner: {
    padding: 28,
    maxWidth: 1440,
    width: '100%',
    alignSelf: 'center',
  },
});
