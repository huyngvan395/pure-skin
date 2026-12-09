import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { createPortal } from 'react-dom';
import {
  ACCOUNT_STATUS_STYLE,
  AI_STATUS_STYLE,
  adminColors,
  adminFont,
  adminRadius,
  getSkinTypeStyle,
} from '../theme/adminTheme';
import { AccountStatus, AiLogStatus, ToastMessage } from '../types';
import { IconAlertTriangle, IconCheckCircle, IconClose } from './AdminIcons';

const webPointer: ViewStyle = Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : {};

// ============================================================================
// BUTTON (Synced 100% with Figma "02 · Buttons")
// - primary: Mint #55DBBA fill + white bold label
// - teal: Teal #0D9488 fill + white bold label (Login & Admin RBAC CTA)
// - mintOutline: Soft Mint #E6FDF8 fill + #55DBBA border + #0D9488 text
// - secondary: White fill + #E5E7EB border + #374151 text
// - ghost: Transparent + #0D9488 text
// - destructive: Soft Error #FEF2F2 + #FECACA border + #DC2626 text
// ============================================================================
export interface AdminButtonProps {
  label: string;
  variant?: 'primary' | 'teal' | 'mintOutline' | 'secondary' | 'ghost' | 'destructive';
  size?: 'xs' | 'sm' | 'md';
  onPress?: () => void;
  disabled?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const AdminButton: React.FC<AdminButtonProps> = ({
  label,
  variant = 'primary',
  size = 'md',
  onPress,
  disabled = false,
  loading = false,
  leftIcon,
  style,
}) => {
  const [hovered, setHovered] = useState(false);

  const palette = {
    primary: {
      bg: hovered ? adminColors.primaryHover : adminColors.primary,
      border: hovered ? adminColors.primaryHover : adminColors.primary,
      fg: adminColors.textWhite,
    },
    teal: {
      bg: hovered ? adminColors.tealDark : adminColors.teal,
      border: hovered ? adminColors.tealDark : adminColors.teal,
      fg: adminColors.textWhite,
    },
    mintOutline: {
      bg: hovered ? adminColors.softMintHover : adminColors.softMint,
      border: adminColors.mintBorder,
      fg: adminColors.teal,
    },
    secondary: {
      bg: hovered ? adminColors.surfaceSubtle : adminColors.surface,
      border: hovered ? adminColors.borderInput : adminColors.border,
      fg: adminColors.textSecondary,
    },
    ghost: {
      bg: hovered ? adminColors.softMint : 'transparent',
      border: 'transparent',
      fg: adminColors.teal,
    },
    destructive: {
      bg: hovered ? adminColors.errorBg : adminColors.errorSoft,
      border: adminColors.errorBorder,
      fg: adminColors.errorDark,
    },
  }[variant];

  const sizeStyle = size === 'xs' ? styles.btnXs : size === 'sm' ? styles.btnSm : styles.btnMd;
  const labelStyle =
    size === 'xs' ? styles.btnLabelXs : size === 'sm' ? styles.btnLabelSm : styles.btnLabelMd;

  return (
    <Pressable
      onPress={disabled || loading ? undefined : onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[
        styles.btnBase,
        sizeStyle,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: disabled ? 0.52 : 1,
        },
        webPointer,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : (
        <>
          {leftIcon}
          <Text style={[styles.btnLabel, labelStyle, { color: palette.fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
};

// ============================================================================
// STATUS BADGES (Figma "03 · Badges & Tags")
// ============================================================================
export const AccountStatusBadge: React.FC<{ status: AccountStatus }> = ({ status }) => {
  const s = ACCOUNT_STATUS_STYLE[status] || ACCOUNT_STATUS_STYLE['Hoạt động'];
  return (
    <View style={[styles.badge, { backgroundColor: s.bg }]}>
      <View style={[styles.badgeDot, { backgroundColor: s.dot }]} />
      <Text style={[styles.badgeText, { color: s.fg }]}>{status}</Text>
    </View>
  );
};

export const AiStatusBadge: React.FC<{ status: AiLogStatus }> = ({ status }) => {
  const s = AI_STATUS_STYLE[status] || AI_STATUS_STYLE['Thành công'];
  return (
    <View style={[styles.badge, { backgroundColor: s.bg }]}>
      <View style={[styles.badgeDot, { backgroundColor: s.dot }]} />
      <Text style={[styles.badgeText, { color: s.fg }]}>{status}</Text>
    </View>
  );
};

export const SkinTypeTag: React.FC<{ label: string }> = ({ label }) => {
  const s = getSkinTypeStyle(label);
  return (
    <View style={[styles.skinTag, { backgroundColor: s.bg }]}>
      <Text style={[styles.skinTagText, { color: s.fg }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
};

// ============================================================================
// KPI CARD (Synced 100% with Figma 01 & 03: Icon Top-Left, Delta Top-Right)
// ============================================================================
export interface KpiCardProps {
  title: string;
  value: string;
  badgeText?: string;
  badgeTone?: 'success' | 'warning' | 'error' | 'info' | 'mint';
  subtitle: string;
  icon?: React.ReactNode;
  iconBg?: string;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  badgeText,
  badgeTone = 'mint',
  subtitle,
  icon,
  iconBg = adminColors.softMint,
}) => {
  const badgeStyle = {
    mint: { bg: adminColors.softMint, fg: adminColors.teal },
    success: { bg: adminColors.successBg, fg: adminColors.successDark },
    warning: { bg: adminColors.warningBg, fg: adminColors.warningDark },
    error: { bg: adminColors.errorBg, fg: adminColors.errorDark },
    info: { bg: adminColors.infoBg, fg: adminColors.infoDark },
  }[badgeTone];

  return (
    <View style={styles.kpiCard}>
      <View style={styles.kpiTopRow}>
        {icon ? (
          <View style={[styles.kpiIconBox, { backgroundColor: iconBg }]}>{icon}</View>
        ) : (
          <View style={{ width: 1 }} />
        )}
        {badgeText ? (
          <View style={[styles.kpiDeltaPill, { backgroundColor: badgeStyle.bg }]}>
            <Text style={[styles.kpiDeltaText, { color: badgeStyle.fg }]}>{badgeText}</Text>
          </View>
        ) : null}
      </View>

      <View style={{ gap: 3 }}>
        <Text style={styles.kpiTitle}>{title}</Text>
        <Text style={styles.kpiValue}>{value}</Text>
        <Text style={styles.kpiSub}>{subtitle}</Text>
      </View>
    </View>
  );
};

// ============================================================================
// SURFACE CARD
// ============================================================================
export const AdminCard: React.FC<{
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}> = ({ children, style }) => <View style={[styles.card, style]}>{children}</View>;

// ============================================================================
// TOGGLE SWITCH (Figma Screen 05 — Mint #55DBBA active track)
// ============================================================================
export const AdminToggle: React.FC<{
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}> = ({ value, onChange, disabled }) => (
  <Pressable
    onPress={disabled ? undefined : () => onChange(!value)}
    style={[
      styles.toggleTrack,
      {
        backgroundColor: value ? adminColors.primary : adminColors.borderInput,
        opacity: disabled ? 0.5 : 1,
      },
      webPointer,
    ]}
  >
    <View style={[styles.toggleThumb, { transform: [{ translateX: value ? 18 : 2 }] }]} />
  </Pressable>
);

// ============================================================================
// RIGHT DETAIL DRAWER (Full-viewport Portal on Web — covers Sidebar & Header)
// ============================================================================
export const DetailDrawer: React.FC<{
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ visible, title, subtitle, onClose, footer, children }) => {
  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [visible, onClose]);

  if (!visible) return null;

  const content = (
    <View style={[styles.overlayRoot, Platform.OS === 'web' && (styles.webFixedRoot as any)]}>
      <Pressable style={styles.overlayBackdrop} onPress={onClose} />
      <View style={[styles.drawerPanel, Platform.OS === 'web' && (styles.webDrawerPanel as any)]}>
        <View style={styles.drawerHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.drawerTitle}>{title}</Text>
            {subtitle ? <Text style={styles.drawerSubtitle}>{subtitle}</Text> : null}
          </View>
          <Pressable onPress={onClose} style={[styles.iconCloseBtn, webPointer]}>
            <IconClose size={16} color={adminColors.textMuted} />
          </Pressable>
        </View>
        <ScrollView
          style={[styles.drawerBody, Platform.OS === 'web' && ({ overflowY: 'auto' } as any)]}
          contentContainerStyle={{ padding: 22, gap: 16 }}
        >
          {children}
        </ScrollView>
        {footer ? <View style={styles.drawerFooter}>{footer}</View> : null}
      </View>
    </View>
  );

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
};

// ============================================================================
// CENTER MODAL (Full-viewport Portal on Web — maxHeight 88vh, scrollable body)
// ============================================================================
export const AdminModal: React.FC<{
  visible: boolean;
  title: string;
  subtitle?: string;
  width?: number;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ visible, title, subtitle, width = 540, onClose, footer, children }) => {
  useEffect(() => {
    if (!visible || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [visible, onClose]);

  if (!visible) return null;

  const content = (
    <View style={[styles.modalRoot, Platform.OS === 'web' && (styles.webFixedRoot as any)]}>
      <Pressable style={styles.overlayBackdrop} onPress={onClose} />
      <View
        style={[
          styles.modalCard,
          { width: Math.min(width, 680) },
          Platform.OS === 'web' && (styles.webModalCard as any),
        ]}
      >
        <View style={styles.modalHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.drawerTitle}>{title}</Text>
            {subtitle ? <Text style={styles.drawerSubtitle}>{subtitle}</Text> : null}
          </View>
          <Pressable onPress={onClose} style={[styles.iconCloseBtn, webPointer]}>
            <IconClose size={16} color={adminColors.textMuted} />
          </Pressable>
        </View>
        <ScrollView
          style={[styles.modalBodyScroll, Platform.OS === 'web' && ({ overflowY: 'auto' } as any)]}
          contentContainerStyle={{ padding: 22, gap: 14 }}
        >
          {children}
        </ScrollView>
        {footer ? <View style={styles.modalFooter}>{footer}</View> : null}
      </View>
    </View>
  );

  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    return createPortal(content, document.body);
  }
  return content;
};

// ============================================================================
// LOADING, EMPTY, ERROR, TOAST
// ============================================================================
export const SkeletonBlock: React.FC<{ height?: number; width?: number | string; radius?: number }> =
  ({ height = 20, width = '100%', radius = 8 }) => (
    <View
      style={{
        height,
        width: width as any,
        borderRadius: radius,
        backgroundColor: adminColors.surfaceMuted,
      }}
    />
  );

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <View style={styles.emptyBox}>
    <Text style={styles.emptyTitle}>{title}</Text>
    <Text style={styles.emptyDesc}>{description}</Text>
    {action ? <View style={{ marginTop: 12 }}>{action}</View> : null}
  </View>
);

export const ErrorBanner: React.FC<{
  message: string;
  onRetry?: () => void;
  tone?: 'error' | 'warning';
}> = ({ message, onRetry, tone = 'error' }) => {
  const isWarn = tone === 'warning';
  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: isWarn ? adminColors.warningBg : adminColors.errorSoft,
          borderColor: isWarn ? adminColors.warningBorder : adminColors.errorBorder,
        },
      ]}
    >
      <IconAlertTriangle
        size={18}
        color={isWarn ? adminColors.warningDark : adminColors.errorDark}
      />
      <Text
        style={[
          styles.bannerText,
          { color: isWarn ? adminColors.warningDark : adminColors.errorDark },
        ]}
      >
        {message}
      </Text>
      {onRetry ? (
        <AdminButton label="Thử lại" variant="secondary" size="sm" onPress={onRetry} />
      ) : null}
    </View>
  );
};

export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <View style={styles.toastStack}>
      {toasts.map(t => {
        const isErr = t.type === 'error';
        const isInfo = t.type === 'info';
        const bg = isErr
          ? adminColors.toastErrorBg
          : isInfo
          ? adminColors.darkPill
          : adminColors.toastSuccessBg;
        const accent = isErr
          ? adminColors.error
          : isInfo
          ? adminColors.info
          : adminColors.primary;
        return (
          <View
            key={t.id}
            style={[styles.toastItem, { backgroundColor: bg, borderLeftColor: accent }]}
          >
            {isErr ? (
              <IconAlertTriangle size={16} color={accent} />
            ) : (
              <IconCheckCircle size={16} color={accent} />
            )}
            <Text style={styles.toastText}>{t.text}</Text>
            <Pressable onPress={() => onDismiss(t.id)} style={webPointer}>
              <IconClose size={14} color={adminColors.textLight} />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  btnBase: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: adminRadius.input,
  },
  btnMd: {
    height: 38,
    paddingHorizontal: 15,
  },
  btnSm: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: adminRadius.md,
  },
  btnXs: {
    height: 28,
    paddingHorizontal: 9,
    borderRadius: 7,
  },
  btnLabel: {
    fontFamily: adminFont.family,
    fontWeight: '600',
  },
  btnLabelMd: {
    fontSize: 13,
  },
  btnLabelSm: {
    fontSize: 12,
  },
  btnLabelXs: {
    fontSize: 11.5,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: adminRadius.full,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '600',
  },
  skinTag: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: adminRadius.sm,
  },
  skinTagText: {
    fontFamily: adminFont.family,
    fontSize: 12,
    fontWeight: '600',
  },
  kpiCard: {
    flex: 1,
    minWidth: 220,
    backgroundColor: adminColors.surface,
    borderWidth: 1,
    borderColor: adminColors.border,
    borderRadius: adminRadius.card,
    padding: 18,
    gap: 12,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  kpiIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiTitle: {
    fontFamily: adminFont.family,
    fontSize: 12.5,
    fontWeight: '500',
    color: adminColors.textSubtle,
  },
  kpiValue: {
    fontFamily: adminFont.family,
    fontSize: 27,
    fontWeight: '700',
    color: adminColors.textPrimary,
    letterSpacing: -0.5,
  },
  kpiDeltaPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: adminRadius.full,
  },
  kpiDeltaText: {
    fontFamily: adminFont.family,
    fontSize: 11.5,
    fontWeight: '600',
  },
  kpiSub: {
    fontFamily: adminFont.family,
    fontSize: 12,
    color: adminColors.textLight,
  },
  card: {
    backgroundColor: adminColors.surface,
    borderWidth: 1,
    borderColor: adminColors.border,
    borderRadius: adminRadius.card,
    padding: 20,
  },
  toggleTrack: {
    width: 42,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: adminColors.surface,
  },
  overlayRoot: {
    position: 'absolute' as any,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  webFixedRoot: {
    position: 'fixed' as any,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100vw' as any,
    height: '100vh' as any,
    zIndex: 1000,
  },
  overlayBackdrop: {
    position: 'absolute' as any,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  drawerPanel: {
    width: 460,
    maxWidth: '94%',
    height: '100%',
    backgroundColor: adminColors.surface,
    borderLeftWidth: 1,
    borderLeftColor: adminColors.border,
    zIndex: 1001,
  },
  webDrawerPanel: {
    height: '100vh' as any,
    boxShadow: '-12px 0 36px rgba(15, 23, 42, 0.16)' as any,
  },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
    gap: 12,
  },
  drawerTitle: {
    fontFamily: adminFont.family,
    fontSize: 17,
    fontWeight: '700',
    color: adminColors.textPrimary,
  },
  drawerSubtitle: {
    fontFamily: adminFont.family,
    fontSize: 12,
    color: adminColors.textSubtle,
    marginTop: 2,
  },
  drawerBody: {
    flex: 1,
  },
  drawerFooter: {
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: adminColors.borderSubtle,
    backgroundColor: adminColors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalRoot: {
    position: 'absolute' as any,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1000,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    maxWidth: '94%',
    maxHeight: '88%' as any,
    backgroundColor: adminColors.surface,
    borderRadius: adminRadius.card,
    borderWidth: 1,
    borderColor: adminColors.border,
    zIndex: 1001,
    overflow: 'hidden',
  },
  webModalCard: {
    maxHeight: '88vh' as any,
    display: 'flex' as any,
    flexDirection: 'column',
    boxShadow: '0 22px 54px rgba(15, 23, 42, 0.22)' as any,
  },
  modalBodyScroll: {
    flexShrink: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: adminColors.borderSubtle,
  },
  modalFooter: {
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: adminColors.borderSubtle,
    backgroundColor: adminColors.surfaceSubtle,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  iconCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: adminColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 24,
    gap: 6,
  },
  emptyTitle: {
    fontFamily: adminFont.family,
    fontSize: 15,
    fontWeight: '600',
    color: adminColors.textPrimary,
  },
  emptyDesc: {
    fontFamily: adminFont.family,
    fontSize: 13,
    color: adminColors.textSubtle,
    textAlign: 'center',
    maxWidth: 420,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: adminRadius.lg,
    borderWidth: 1,
  },
  bannerText: {
    flex: 1,
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 19,
  },
  toastStack: {
    position: (Platform.OS === 'web' ? 'fixed' : 'absolute') as any,
    bottom: 24,
    right: 24,
    zIndex: 1100,
    gap: 10,
    maxWidth: 380,
  },
  toastItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
  },
  toastText: {
    flex: 1,
    fontFamily: adminFont.family,
    fontSize: 13,
    fontWeight: '500',
    color: adminColors.textWhite,
  },
});
