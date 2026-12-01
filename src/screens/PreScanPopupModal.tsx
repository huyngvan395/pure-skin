import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { shadows } from '../theme/shadows';
import { Button } from '../components/common/Button';

interface PreScanPopupModalProps {
  visible: boolean;
  onClose: () => void;
  onProceed: () => void;
}

export const PreScanPopupModal: React.FC<PreScanPopupModalProps> = ({
  visible,
  onClose,
  onProceed,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header Icon */}
          <View style={styles.iconCircle}>
            <Ionicons name="camera-outline" size={32} color={colors.primary} />
          </View>

          <Text style={styles.title}>Cấp quyền để tiếp tục</Text>
          <Text style={styles.subtitle}>
            Chúng tôi cần các quyền này để phân tích khuôn mặt và đưa ra phác đồ chăm sóc chuẩn xác nhất.
          </Text>

          {/* Permissions / Guidelines List */}
          <View style={styles.cardList}>
            <View style={styles.cardItem}>
              <View style={[styles.miniIcon, { backgroundColor: '#E8FBF6' }]}>
                <Ionicons name="scan" size={20} color={colors.primary} />
              </View>
              <View style={styles.cardTextContainer}>
                <Text style={styles.cardTitle}>Quyền camera</Text>
                <Text style={styles.cardDesc}>Quét sản phẩm, thành phần và phân tích đa điểm trên khuôn mặt</Text>
              </View>
            </View>

            <View style={styles.cardItem}>
              <View style={[styles.miniIcon, { backgroundColor: '#FFF5F5' }]}>
                <Ionicons name="sunny-outline" size={20} color="#FF7B7B" />
              </View>
              <View style={styles.cardTextContainer}>
                <Text style={styles.cardTitle}>Ánh sáng đồng đều</Text>
                <Text style={styles.cardDesc}>Tránh ngược sáng hoặc bóng râm, tháo kính để camera nhận diện tốt nhất</Text>
              </View>
            </View>

            <View style={styles.cardItem}>
              <View style={[styles.miniIcon, { backgroundColor: '#F0F4FF' }]}>
                <Ionicons name="notifications-outline" size={20} color="#4C6EF5" />
              </View>
              <View style={styles.cardTextContainer}>
                <Text style={styles.cardTitle}>Thông báo chu trình</Text>
                <Text style={styles.cardDesc}>Nhận mẹo chăm sóc da cá nhân hóa và nhắc nhở đúng giờ</Text>
              </View>
            </View>
          </View>

          <Text style={styles.policyNotice}>
            Bạn có thể thay đổi các quyền này bất cứ lúc nào trong cài đặt thiết bị.
          </Text>

          {/* Action Buttons */}
          <View style={styles.actionRow}>
            <TouchableOpacity 
              style={styles.cancelButton}
              onPress={onClose}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelText}>Để sau</Text>
            </TouchableOpacity>

            <View style={{ flex: 1 }}>
              <Button
                title="Tiếp tục"
                onPress={onProceed}
                variant="primary"
                size="md"
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.screenPadding,
  },
  container: {
    width: '100%',
    maxWidth: 345,
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    ...shadows.lg,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    fontSize: typography.size.xl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  cardList: {
    width: '100%',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  cardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.subtle,
    padding: spacing.md,
    borderRadius: borderRadius.md,
  },
  miniIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  cardTextContainer: {
    flex: 1,
  },
  cardTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.semibold,
    color: colors.text.secondary,
    marginBottom: 2,
  },
  cardDesc: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    lineHeight: 16,
  },
  policyNotice: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.light,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    gap: spacing.md,
  },
  cancelButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
});

