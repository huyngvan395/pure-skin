import React, { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AdminApp } from './admin/AdminApp';
import MobileAppRoot from './MobileAppRoot';
import { colors } from './theme/colors';

type WebEntryMode = 'app' | 'admin';

const getInitialWebMode = (): WebEntryMode => {
  if (typeof window === 'undefined') return 'app';
  const params = new URLSearchParams(window.location.search);
  const modeParam = (params.get('mode') || '').toLowerCase();
  const hash = (window.location.hash || '').toLowerCase();
  const pathname = (window.location.pathname || '').toLowerCase();
  if (modeParam === 'admin' || hash === '#admin' || pathname === '/admin' || pathname.startsWith('/admin/')) {
    return 'admin';
  }
  return 'app';
};

/**
 * Web Entry Point supporting both:
 *  - Mobile App Browser Preview (`/?mode=app`, default for fast testing without phone)
 *  - PureSkin Admin Console (`/?mode=admin`)
 */
export default function RootEntry() {
  const [mode, setMode] = useState<WebEntryMode>(getInitialWebMode);
  const { width, height } = useWindowDimensions();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('mode', mode);
    window.history.replaceState({}, '', url.toString());
  }, [mode]);

  if (mode === 'admin') {
    return (
      <View style={styles.adminShell}>
        <AdminApp />
        <Pressable
          style={styles.floatingSwitchBtn}
          onPress={() => setMode('app')}
        >
          <Ionicons name="phone-portrait-outline" size={16} color="#FFFFFF" />
          <Text style={styles.floatingSwitchText}>Mở Mobile App</Text>
        </Pressable>
      </View>
    );
  }

  const isDesktopViewport = width > 500;
  const frameHeight = Math.min(844, Math.max(640, height - 84));

  return (
    <View style={styles.webBackdrop}>
      {isDesktopViewport && (
        <View style={styles.topBar}>
          <View style={styles.brandRow}>
            <View style={styles.brandBadge}>
              <Ionicons name="leaf" size={14} color="#FFFFFF" />
            </View>
            <Text style={styles.brandText}>PureSkin · Chế độ xem trên trình duyệt</Text>
          </View>

          <View style={styles.modeToggle}>
            <Pressable
              style={[styles.modePill, styles.modePillActive]}
              onPress={() => setMode('app')}
            >
              <Ionicons name="phone-portrait-outline" size={14} color={colors.teal} />
              <Text style={[styles.modePillText, styles.modePillTextActive]}>Mobile App</Text>
            </Pressable>
            <Pressable
              style={styles.modePill}
              onPress={() => setMode('admin')}
            >
              <Ionicons name="grid-outline" size={14} color="#64748B" />
              <Text style={styles.modePillText}>Admin Web</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View
        style={[
          styles.phoneWrapper,
          isDesktopViewport
            ? [styles.phoneFrameDesktop, { height: frameHeight }]
            : styles.phoneFrameFull,
        ]}
      >
        <MobileAppRoot />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  adminShell: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  floatingSwitchBtn: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.teal,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
    zIndex: 999,
  },
  floatingSwitchText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  webBackdrop: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBar: {
    width: '100%',
    maxWidth: 920,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
  },
  modeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E2E8F0',
    padding: 3,
    borderRadius: 999,
    gap: 4,
  },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  modePillActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
  },
  modePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  modePillTextActive: {
    color: colors.teal,
  },
  phoneWrapper: {
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  phoneFrameDesktop: {
    width: 412,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.14,
    shadowRadius: 36,
    elevation: 10,
    marginBottom: 14,
  },
  phoneFrameFull: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
});
