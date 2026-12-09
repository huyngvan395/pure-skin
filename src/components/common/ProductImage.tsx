import React, { useState } from 'react';
import { View, Text, Image, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { resolveImageSource } from '../../utils/imageSource';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';

export interface ProductVisualProfile {
  id: string;
  brandShort: string;
  keyLabel: string;
  badgeBg: string;
  badgeTextColor: string;
  accentColor: string;
  bottleColor: string;
  capColor: string;
  photoUrl: string;
  iconName: any;
}

export const PRODUCT_PROFILES: Record<string, ProductVisualProfile> = {
  cerave: {
    id: 'cerave',
    brandShort: 'CeraVe',
    keyLabel: 'Hydrating',
    badgeBg: '#E8F5E9',
    badgeTextColor: '#2E7D32',
    accentColor: '#2A9D68',
    bottleColor: '#FFFFFF',
    capColor: '#2E7D32',
    photoUrl:
      'https://images.unsplash.com/photo-1556228578-0d85b1a4d571?auto=format&fit=crop&w=400&q=80',
    iconName: 'water',
  },
  effaclar: {
    id: 'effaclar',
    brandShort: 'La Roche',
    keyLabel: 'Effaclar',
    badgeBg: '#E0F2FE',
    badgeTextColor: '#0369A1',
    accentColor: '#0284C7',
    bottleColor: '#0284C7',
    capColor: '#FFFFFF',
    photoUrl:
      'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=400&q=80',
    iconName: 'sparkles',
  },
  ordinary: {
    id: 'ordinary',
    brandShort: 'Ordinary',
    keyLabel: 'Niacinamide',
    badgeBg: '#F3F4F6',
    badgeTextColor: '#111827',
    accentColor: '#374151',
    bottleColor: '#E5E7EB',
    capColor: '#FFFFFF',
    photoUrl:
      'https://images.unsplash.com/photo-1620916566398-39f1143ab7be?auto=format&fit=crop&w=400&q=80',
    iconName: 'flask',
  },
  paula_bha: {
    id: 'paula_bha',
    brandShort: "Paula's",
    keyLabel: '2% BHA',
    badgeBg: '#1F2937',
    badgeTextColor: '#FFFFFF',
    accentColor: '#3B82F6',
    bottleColor: '#374151',
    capColor: '#111827',
    photoUrl:
      'https://images.unsplash.com/photo-1598440947619-2c35fc9aa908?auto=format&fit=crop&w=400&q=80',
    iconName: 'color-filter',
  },
  skin1004: {
    id: 'skin1004',
    brandShort: 'Skin1004',
    keyLabel: 'Centella',
    badgeBg: '#FEF3C7',
    badgeTextColor: '#B45309',
    accentColor: '#D97706',
    bottleColor: '#F59E0B',
    capColor: '#FFFFFF',
    photoUrl:
      'https://images.unsplash.com/photo-1608248597359-0e6d526a6c58?auto=format&fit=crop&w=400&q=80',
    iconName: 'leaf',
  },
  cicaplast: {
    id: 'cicaplast',
    brandShort: 'La Roche',
    keyLabel: 'B5+ Baume',
    badgeBg: '#F0F9FF',
    badgeTextColor: '#0284C7',
    accentColor: '#0284C7',
    bottleColor: '#FFFFFF',
    capColor: '#0284C7',
    photoUrl:
      'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?auto=format&fit=crop&w=400&q=80',
    iconName: 'medkit',
  },
  anthelios: {
    id: 'anthelios',
    brandShort: 'Anthelios',
    keyLabel: 'SPF 50+',
    badgeBg: '#FFEDD5',
    badgeTextColor: '#C2410C',
    accentColor: '#EA580C',
    bottleColor: '#FFFFFF',
    capColor: '#EA580C',
    photoUrl:
      'https://images.unsplash.com/photo-1526947425960-945c6e72858f?auto=format&fit=crop&w=400&q=80',
    iconName: 'sunny',
  },
  bioderma: {
    id: 'bioderma',
    brandShort: 'Bioderma',
    keyLabel: 'Sensibio',
    badgeBg: '#FDF2F8',
    badgeTextColor: '#BE185D',
    accentColor: '#EC4899',
    bottleColor: '#FDF2F8',
    capColor: '#EC4899',
    photoUrl:
      'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=400&q=80',
    iconName: 'water',
  },
  neutrogena: {
    id: 'neutrogena',
    brandShort: 'Neutrogena',
    keyLabel: 'Hydro Boost',
    badgeBg: '#E0F2FE',
    badgeTextColor: '#0369A1',
    accentColor: '#0284C7',
    bottleColor: '#0EA5E9',
    capColor: '#FFFFFF',
    photoUrl:
      'https://images.unsplash.com/photo-1601049541289-9b1b7bbbfe19?auto=format&fit=crop&w=400&q=80',
    iconName: 'water',
  },
  klairs: {
    id: 'klairs',
    brandShort: 'Klairs',
    keyLabel: 'Toner pH',
    badgeBg: '#FEF3C7',
    badgeTextColor: '#78350F',
    accentColor: '#92400E',
    bottleColor: '#78350F',
    capColor: '#451A03',
    photoUrl:
      'https://images.unsplash.com/photo-1612817288484-6f916006741a?auto=format&fit=crop&w=400&q=80',
    iconName: 'flask',
  },
};

export const matchProductProfile = (
  productName?: string,
  brand?: string,
  category?: string
): ProductVisualProfile => {
  const combined = `${productName || ''} ${brand || ''} ${category || ''}`.toLowerCase();

  if (combined.includes('cerave') || combined.includes('hydrating facial')) {
    return PRODUCT_PROFILES.cerave;
  }
  if (combined.includes('effaclar') || combined.includes('gel rửa mặt')) {
    return PRODUCT_PROFILES.effaclar;
  }
  if (combined.includes('niacinamide') || combined.includes('ordinary')) {
    return PRODUCT_PROFILES.ordinary;
  }
  if (combined.includes('paula') || combined.includes('bha 2%') || combined.includes('salicylic')) {
    return PRODUCT_PROFILES.paula_bha;
  }
  if (combined.includes('centella') || combined.includes('skin1004') || combined.includes('rau má')) {
    return PRODUCT_PROFILES.skin1004;
  }
  if (combined.includes('cicaplast') || combined.includes('baume b5')) {
    return PRODUCT_PROFILES.cicaplast;
  }
  if (combined.includes('anthelios') || combined.includes('uvmune') || combined.includes('chống nắng') || combined.includes('spf')) {
    return PRODUCT_PROFILES.anthelios;
  }
  if (combined.includes('bioderma') || combined.includes('sensibio') || combined.includes('tẩy trang')) {
    return PRODUCT_PROFILES.bioderma;
  }
  if (combined.includes('hydro boost') || combined.includes('neutrogena') || combined.includes('gel khóa ẩm')) {
    return PRODUCT_PROFILES.neutrogena;
  }
  if (combined.includes('klairs') || combined.includes('supple') || combined.includes('toner')) {
    return PRODUCT_PROFILES.klairs;
  }

  return PRODUCT_PROFILES.ordinary;
};

export const resolveProductPhotoUrl = (
  imageUri?: any,
  productName?: string,
  category?: string
): any => {
  // Guard against legacy broken/wrong Unsplash URLs persisted in older DB rows
  if (typeof imageUri === 'string') {
    if (imageUri.includes('photo-1556228578-8c89e6adf883')) {
      return { uri: PRODUCT_PROFILES.cerave.photoUrl };
    }
    if (imageUri.includes('photo-1567928815117-64f339f4f4f7')) {
      return { uri: PRODUCT_PROFILES.neutrogena.photoUrl };
    }
    if (imageUri.includes('photo-1556228722-d0b71946eb25')) {
      return { uri: PRODUCT_PROFILES.klairs.photoUrl };
    }
  }
  const safeSource = resolveImageSource(imageUri);
  if (safeSource) {
    return safeSource;
  }

  const profile = matchProductProfile(productName, undefined, category);
  return { uri: profile.photoUrl };
};

interface ProductImageProps {
  imageUri?: any;
  productName?: string;
  brand?: string;
  category?: string;
  width?: number;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export const ProductImage: React.FC<ProductImageProps> = ({
  imageUri,
  productName = '',
  brand = '',
  category = '',
  width = 56,
  height = 56,
  borderRadius = 12,
  style,
}) => {
  const [imgError, setImgError] = useState(false);
  const profile = matchProductProfile(productName, brand, category);
  const resolvedSource = resolveProductPhotoUrl(imageUri, productName, category);

  return (
    <View
      style={[
        styles.container,
        {
          width,
          height,
          borderRadius,
          backgroundColor: profile.badgeBg,
          borderColor: profile.accentColor,
        },
        style,
      ]}
    >
      {!imgError && resolvedSource ? (
        <Image
          source={resolvedSource}
          style={[styles.image, { borderRadius }]}
          resizeMode="cover"
          onError={() => setImgError(true)}
        />
      ) : (
        <View style={styles.fallbackBottle}>
          <Ionicons
            name={profile.iconName}
            size={Math.max(16, Math.round(width * 0.36))}
            color={profile.accentColor}
          />
          {width >= 46 && (
            <View style={[styles.miniBadge, { backgroundColor: profile.accentColor }]}>
              <Text style={styles.miniBadgeText} numberOfLines={1}>
                {profile.keyLabel}
              </Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  fallbackBottle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 3,
    width: '100%',
  },
  miniBadge: {
    marginTop: 2,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
  },
  miniBadgeText: {
    fontSize: 7,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },
});
