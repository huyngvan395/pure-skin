import { colors as baseColors } from '../../theme/colors';
import { AccountStatus, AiLogStatus } from '../types';

export const adminColors = {
  // Brand tokens synced 100% with Figma "Admin Design System · 01 · Color Palette"
  primary: baseColors.primary, // #55DBBA (Mint Primary CTA)
  primaryHover: '#3ECCAA',
  teal: '#0D9488',
  tealDark: '#0F766E',
  softMint: '#E6FDF8',
  softMintHover: '#D1FAF0',
  mintTint: '#F0FDF9',
  mintBorder: '#55DBBA',
  mintBorderStrong: '#A7F3D0',
  mintBorderSoft: '#99F6E4',
  mintBorderLight: '#CCFBF1',
  blush: baseColors.secondaryPink, // #FFCECE

  // Neutrals & Surfaces
  canvas: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceSubtle: '#F9FAFB',
  surfaceMuted: '#F3F4F6',
  border: '#E5E7EB',
  borderSlate: '#E2E8F0',
  borderSubtle: '#F1F5F9',
  borderInput: '#D1D5DB',
  darkPill: '#111827',
  toastErrorBg: '#1F2937',
  toastSuccessBg: '#0F172A',

  // Text Hierarchy
  textPrimary: '#111827',
  textSecondary: '#374151',
  textMuted: '#4B5563',
  textSubtle: '#6B7280',
  textLight: '#9CA3AF',
  textWhite: '#FFFFFF',

  // Semantic Status
  success: '#10B981',
  successDark: '#059669',
  successDeep: '#047857',
  successBg: '#ECFDF5',
  warning: '#F59E0B',
  warningDark: '#B45309',
  warningBg: '#FEF3C7',
  warningBorder: '#FDE68A',
  error: '#EF4444',
  errorDark: '#DC2626',
  errorBg: '#FEE2E2',
  errorSoft: '#FEF2F2',
  errorBorder: '#FECACA',
  info: '#3B82F6',
  infoDark: '#2563EB',
  infoRoyal: '#1D4ED8',
  infoBg: '#EFF6FF',
  purple: '#8B5CF6',
  purpleDark: '#6D28D9',
  purpleBg: '#F5F3FF',
  rose: '#FB7185',
  rosePink: '#F472B6',
  roseDark: '#BE123C',
  roseBg: '#FFF1F2',
  orange: '#F97316',
  orangeDark: '#C2410C',
  orangeBg: '#FFF7ED',
};

export const adminFont = {
  family: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
};

export const adminRadius = {
  sm: 6,
  md: 8,
  input: 10,
  lg: 12,
  card: 16,
  xl: 20,
  full: 9999,
};

export const ACCOUNT_STATUS_STYLE: Record<
  AccountStatus,
  { bg: string; fg: string; dot: string }
> = {
  'Hoạt động': { bg: '#E6FDF8', fg: '#0D9488', dot: '#10B981' },
  'Tạm khóa': { bg: '#FEE2E2', fg: '#DC2626', dot: '#EF4444' },
  'Chưa kích hoạt': { bg: '#F3F4F6', fg: '#4B5563', dot: '#9CA3AF' },
};

export const AI_STATUS_STYLE: Record<
  AiLogStatus,
  { bg: string; fg: string; dot: string }
> = {
  'Thành công': { bg: '#ECFDF5', fg: '#059669', dot: '#10B981' },
  'Đang xử lý': { bg: '#EFF6FF', fg: '#2563EB', dot: '#3B82F6' },
  'Cảnh báo': { bg: '#FEF3C7', fg: '#B45309', dot: '#F59E0B' },
  'Lỗi AI': { bg: '#FEE2E2', fg: '#DC2626', dot: '#EF4444' },
};

export function getSkinTypeStyle(skinType?: string): { bg: string; fg: string } {
  const s = (skinType || '').toLowerCase();
  if (s.includes('hỗn hợp')) return { bg: '#F5F3FF', fg: '#6D28D9' };
  if (s.includes('dầu')) return { bg: '#EFF6FF', fg: '#1D4ED8' };
  if (s.includes('khô')) return { bg: '#FFF7ED', fg: '#C2410C' };
  if (s.includes('nhạy cảm')) return { bg: '#FFF1F2', fg: '#BE123C' };
  if (s.includes('thường')) return { bg: '#ECFDF5', fg: '#047857' };
  return { bg: '#F3F4F6', fg: '#4B5563' };
}

export function getInitials(name?: string): string {
  if (!name) return 'PS';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getAvatarPalette(seed: string): { bg: string; fg: string } {
  const palettes = [
    { bg: '#E6FDF8', fg: '#0D9488' },
    { bg: '#EFF6FF', fg: '#2563EB' },
    { bg: '#FFF1F2', fg: '#BE123C' },
    { bg: '#FFF7ED', fg: '#C2410C' },
    { bg: '#ECFDF5', fg: '#047857' },
    { bg: '#F5F3FF', fg: '#7C3AED' },
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return palettes[hash % palettes.length];
}
