import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Image, 
  TouchableOpacity, 
  ScrollView, 
  Modal 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Button } from '../components/common/Button';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { shadows } from '../theme/shadows';
import { useApp } from '../store/AppContext';

interface HeatmapModalProps {
  visible: boolean;
  onClose: () => void;
}

type HeatmapTab = 'pores' | 'wrinkles' | 'pigment' | 'redness';

export const HeatmapModal: React.FC<HeatmapModalProps> = ({
  visible,
  onClose,
}) => {
  const { latestScan, setActiveTab } = useApp();
  const [activeLayer, setActiveLayer] = useState<HeatmapTab>('pores');

  const layers: { id: HeatmapTab; label: string; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
    { id: 'pores', label: 'Lỗ chân lông', icon: 'apps-outline', color: '#55DBBA' },
    { id: 'wrinkles', label: 'Nếp nhăn', icon: 'analytics-outline', color: '#FFB020' },
    { id: 'pigment', label: 'Thâm nám', icon: 'ellipse-outline', color: '#7C3AED' },
    { id: 'redness', label: 'Mẩn đỏ', icon: 'flame-outline', color: '#FF6B6B' },
  ];

  const getHeatmapInfo = () => {
    switch (activeLayer) {
      case 'pores':
        return {
          title: 'Vùng chữ T & hai bên cánh mũi',
          score: latestScan.metrics.pores.score,
          affectedZones: 24,
          severity: 'Nhẹ',
          recommendation: 'Tập trung vào vùng trán và mũi. Hãy cân nhắc dùng toner chứa BHA 2% dịu nhẹ 2-3 lần/tuần để làm thông thoáng và se khít lỗ chân lông vùng này.',
        };
      case 'wrinkles':
        return {
          title: 'Đuôi mắt & rãnh cười',
          score: latestScan.metrics.wrinkles.score,
          affectedZones: 12,
          severity: 'Rất nhẹ',
          recommendation: 'Dấu hiệu rãnh cười bắt đầu xuất hiện do thiếu nước tầng sâu. Hãy bổ sung serum Peptide hoặc Retinol 0.2% vào chu trình ban đêm.',
        };
      case 'pigment':
        return {
          title: 'Gò má & sống mũi',
          score: latestScan.metrics.pigmentation.score,
          affectedZones: 8,
          severity: 'Tối ưu',
          recommendation: 'Sắc tố da tương đối đồng đều. Tiếp tục duy trì kem chống nắng phổ rộng SPF 50+ để bảo vệ các vùng da nhạy cảm trước tia UV.',
        };
      case 'redness':
        return {
          title: 'Hai bên má & khóe mũi',
          score: latestScan.metrics.redness.score,
          affectedZones: 18,
          severity: 'Nhẹ',
          recommendation: 'Phát hiện mao mạch hơi giãn ở hai bên má. Ưu tiên các sản phẩm chứa Centella Asiatica (rau má) hoặc Vitamin B5 để hạ nhiệt và làm dịu.',
        };
    }
  };

  const currentInfo = getHeatmapInfo();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header 
          title="Phân tích bản đồ nhiệt" 
          onBack={onClose}
          rightAction={
            <TouchableOpacity onPress={onClose} style={styles.closeIcon}>
              <Ionicons name="close" size={22} color={colors.text.secondary} />
            </TouchableOpacity>
          }
        />

        <ScrollView 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Layer Selector Tabs */}
          <View style={styles.tabBar}>
            {layers.map(layer => {
              const isSelected = activeLayer === layer.id;
              return (
                <TouchableOpacity
                  key={layer.id}
                  style={[styles.tabButton, isSelected && styles.tabButtonActive]}
                  onPress={() => setActiveLayer(layer.id)}
                  activeOpacity={0.7}
                >
                  <Ionicons 
                    name={layer.icon} 
                    size={16} 
                    color={isSelected ? colors.background.white : colors.text.subtle} 
                  />
                  <Text style={[styles.tabText, isSelected && styles.tabTextActive]}>
                    {layer.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Heatmap Interactive Visualizer */}
          <View style={styles.imageCard}>
            <Image 
              source={latestScan.imageUri} 
              style={styles.faceImage}
              resizeMode="cover"
            />
            
            {/* Heatmap simulation overlay zones */}
            <View style={[styles.heatOverlay, { opacity: 0.65 }]}>
              {/* Forehead / T-Zone heat circle */}
              <View style={[styles.heatZone, styles.zoneForehead, { borderColor: layers.find(l => l.id === activeLayer)?.color }]} />
              {/* Nose heat circle */}
              <View style={[styles.heatZone, styles.zoneNose, { borderColor: layers.find(l => l.id === activeLayer)?.color }]} />
              {/* Cheeks heat circles */}
              <View style={[styles.heatZone, styles.zoneCheekLeft, { borderColor: layers.find(l => l.id === activeLayer)?.color }]} />
              <View style={[styles.heatZone, styles.zoneCheekRight, { borderColor: layers.find(l => l.id === activeLayer)?.color }]} />
            </View>

            {/* Level Legend */}
            <View style={styles.legendContainer}>
              <Text style={styles.legendTitle}>Mức độ</Text>
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#55DBBA' }]} />
                  <Text style={styles.legendLabel}>Thấp</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#FFB020' }]} />
                  <Text style={styles.legendLabel}>Trung bình</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#FF6B6B' }]} />
                  <Text style={styles.legendLabel}>Cao</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Diagnostic Metrics Row */}
          <View style={styles.statsCard}>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{currentInfo.score}/100</Text>
              <Text style={styles.statLabel}>Điểm {layers.find(l => l.id === activeLayer)?.label}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{currentInfo.affectedZones}</Text>
              <Text style={styles.statLabel}>Vùng phát hiện ({currentInfo.severity})</Text>
            </View>
          </View>

          {/* AI Recommendation Box */}
          <View style={styles.aiBox}>
            <View style={styles.aiHeaderRow}>
              <View style={styles.aiSparkle}>
                <Ionicons name="sparkles" size={16} color="#FFFFFF" />
              </View>
              <Text style={styles.aiTitle}>Khuyến nghị của AI</Text>
            </View>
            <Text style={styles.aiContent}>
              {currentInfo.recommendation}
            </Text>
          </View>

          {/* Action Buttons */}
          <View style={styles.buttonStack}>
            <Button
              title="Nhận phác đồ điều trị"
              onPress={() => {
                onClose();
                setActiveTab('routine');
              }}
              variant="primary"
              size="lg"
            />
            <Button
              title="Lưu kết quả phân tích"
              onPress={onClose}
              variant="secondary"
              size="md"
              style={{ marginTop: spacing.sm }}
            />
          </View>
        </ScrollView>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  closeIcon: {
    padding: 6,
  },
  scrollContent: {
    padding: spacing.screenPadding,
    paddingBottom: 40,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.full,
    padding: 4,
    marginBottom: spacing.lg,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: borderRadius.full,
    gap: 4,
  },
  tabButtonActive: {
    backgroundColor: colors.primary,
    ...shadows.sm,
  },
  tabText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
  tabTextActive: {
    color: colors.background.white,
    fontFamily: typography.fontFamily.bold,
  },
  imageCard: {
    height: 340,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#0F172A',
    marginBottom: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },
  faceImage: {
    width: '100%',
    height: '100%',
    opacity: 0.85,
  },
  heatOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heatZone: {
    position: 'absolute',
    borderWidth: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 107, 107, 0.25)',
  },
  zoneForehead: {
    top: 70,
    alignSelf: 'center',
    width: 130,
    height: 60,
  },
  zoneNose: {
    top: 140,
    alignSelf: 'center',
    width: 45,
    height: 65,
  },
  zoneCheekLeft: {
    top: 170,
    left: 60,
    width: 65,
    height: 65,
  },
  zoneCheekRight: {
    top: 170,
    right: 60,
    width: 65,
    height: 65,
  },
  legendContainer: {
    position: 'absolute',
    bottom: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    ...shadows.sm,
  },
  legendTitle: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.subtle,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  legendRow: {
    flexDirection: 'row',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.secondary,
  },
  statsCard: {
    flexDirection: 'row',
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 36,
    backgroundColor: colors.border.light,
  },
  statNum: {
    fontSize: typography.size.xxl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
  },
  statLabel: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 2,
  },
  aiBox: {
    backgroundColor: '#F0FDF9',
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: '#CCFBF1',
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  aiHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  aiSparkle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  aiTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#0D9488',
  },
  aiContent: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: '#134E4A',
    lineHeight: 20,
  },
  buttonStack: {
    gap: spacing.sm,
  },
});
