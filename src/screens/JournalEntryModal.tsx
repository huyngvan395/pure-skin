import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Modal, 
  TouchableOpacity, 
  ScrollView, 
  TextInput 
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Button } from '../components/common/Button';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { shadows } from '../theme/shadows';
import { useApp } from '../store/AppContext';
import { TagJournalModal } from './TagJournalModal';

interface JournalEntryModalProps {
  visible: boolean;
  onClose: () => void;
}

type SkinFeeling = 'Căng' | 'Da thường' | 'Kích ứng' | 'Dầu thừa' | 'Khô ráp';

export const JournalEntryModal: React.FC<JournalEntryModalProps> = ({
  visible,
  onClose,
}) => {
  const { addJournalEntry } = useApp();
  const [selectedFeeling, setSelectedFeeling] = useState<SkinFeeling>('Da thường');
  const [note, setNote] = useState<string>('');
  const [water, setWater] = useState<number>(2.0);
  const [sleep, setSleep] = useState<number>(7.5);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [photoUri, setPhotoUri] = useState<string>('');
  const [showTagModal, setShowTagModal] = useState<boolean>(false);

  const handleAttachPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.9,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        setPhotoUri(res.assets[0].uri);
      }
    } catch {
      // Ignore
    }
  };

  const feelings: { id: SkinFeeling; icon: string; desc: string }[] = [
    { id: 'Căng', icon: 'water-outline', desc: 'Thiếu ẩm vùng má' },
    { id: 'Da thường', icon: 'happy-outline', desc: 'Mềm mịn, cân bằng' },
    { id: 'Kích ứng', icon: 'flame-outline', desc: 'Hơi đỏ hoặc ngứa' },
    { id: 'Dầu thừa', icon: 'sparkles-outline', desc: 'Bóng nhờn vùng T' },
    { id: 'Khô ráp', icon: 'leaf-outline', desc: 'Bong tróc nhẹ' },
  ];

  const handleSave = () => {
    const now = new Date();
    const isoDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    addJournalEntry({
      date: 'Hôm nay, ' + now.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }),
      isoDate,
      skinCondition: selectedFeeling,
      note: note.trim() || 'Làn da ổn định, duy trì chu trình đều đặn.',
      waterIntake: water,
      sleepHours: sleep,
      tags: selectedTags,
      photoUri: photoUri || undefined,
    });
    setNote('');
    setSelectedTags([]);
    setPhotoUri('');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title="Nhật ký làn da"
          onBack={onClose}
        />

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Section 1: Cảm nhận da hôm nay (Figma 26:4) */}
          <Text style={styles.heading}>Hôm nay da bạn thế nào?</Text>
          <Text style={styles.subheading}>Chọn cảm nhận hiện tại của làn da để theo dõi tiến trình</Text>

          <View style={styles.feelingGrid}>
            {feelings.map(f => {
              const isSelected = selectedFeeling === f.id;
              return (
                <TouchableOpacity
                  key={f.id}
                  style={[styles.feelingCard, isSelected && styles.feelingCardActive]}
                  onPress={() => setSelectedFeeling(f.id)}
                  activeOpacity={0.7}
                >
                  <Ionicons 
                    name={f.icon as any} 
                    size={24} 
                    color={isSelected ? colors.primary : colors.text.subtle} 
                  />
                  <Text style={[styles.feelingLabel, isSelected && styles.feelingLabelActive]}>
                    {f.id}
                  </Text>
                  <Text style={styles.feelingDesc}>{f.desc}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Section 2: Lifestyle Habits */}
          <View style={styles.lifestyleCard}>
            <Text style={styles.cardTitle}>Thói quen hôm nay</Text>

            {/* Water */}
            <View style={styles.metricRow}>
              <View style={styles.metricLabelRow}>
                <Ionicons name="water" size={18} color="#3B82F6" />
                <Text style={styles.metricName}>Nước uống ({water.toFixed(1)}L)</Text>
              </View>
              <View style={styles.stepBtnRow}>
                {[1.5, 2.0, 2.5, 3.0].map(val => (
                  <TouchableOpacity
                    key={val}
                    style={[styles.metricPill, water === val && styles.metricPillActive]}
                    onPress={() => setWater(val)}
                  >
                    <Text style={[styles.metricPillText, water === val && styles.metricPillTextActive]}>
                      {val}L
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Sleep */}
            <View style={[styles.metricRow, { marginTop: spacing.md }]}>
              <View style={styles.metricLabelRow}>
                <Ionicons name="moon" size={18} color="#8B5CF6" />
                <Text style={styles.metricName}>Giấc ngủ ({sleep.toFixed(1)}h)</Text>
              </View>
              <View style={styles.stepBtnRow}>
                {[6, 7, 8, 9].map(val => (
                  <TouchableOpacity
                    key={val}
                    style={[styles.metricPill, sleep === val && styles.metricPillActive]}
                    onPress={() => setSleep(val)}
                  >
                    <Text style={[styles.metricPillText, sleep === val && styles.metricPillTextActive]}>
                      {val}h
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>

          {/* Section 3: Notes (Figma 26:4) */}
          <View style={styles.noteBox}>
            <View style={styles.noteHeaderRow}>
              <Text style={styles.cardTitle}>Thêm ghi chú (không bắt buộc)</Text>
              <Text style={styles.charCount}>{note.length}/500 ký tự</Text>
            </View>
            <TextInput
              style={styles.textArea}
              placeholder="Bạn nhận thấy điều gì ở làn da hôm nay? Có thay đổi hay lo ngại gì không?"
              placeholderTextColor={colors.text.light}
              multiline
              maxLength={500}
              value={note}
              onChangeText={setNote}
            />
          </View>

          {/* Section 3b: Tag Journal (Figma 37:1673) & Photo Attachment */}
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: spacing.lg }}>
            <TouchableOpacity
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: colors.softMint,
                borderWidth: 1,
                borderColor: colors.mintBorderLight,
                borderRadius: borderRadius.md,
                paddingVertical: 11,
              }}
              onPress={() => setShowTagModal(true)}
            >
              <Ionicons name="pricetag-outline" size={16} color={colors.teal} />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.teal }}>
                {selectedTags.length > 0
                  ? `Đã gắn ${selectedTags.length} thẻ`
                  : 'Gắn thẻ yếu tố'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: colors.canvas,
                borderWidth: 1,
                borderColor: colors.border.slate,
                borderRadius: borderRadius.md,
                paddingVertical: 11,
              }}
              onPress={handleAttachPhoto}
            >
              <Ionicons name="camera-outline" size={16} color={colors.text.secondary} />
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.text.secondary }}>
                {photoUri ? 'Đã đính kèm ảnh ✓' : 'Đính kèm ảnh da'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Save Button */}
          <View style={styles.saveContainer}>
            <Button
              title="Lưu nhật ký"
              onPress={handleSave}
              variant="primary"
              size="lg"
            />
          </View>
        </ScrollView>

        <TagJournalModal
          visible={showTagModal}
          mode="assign"
          initialSelectedTags={selectedTags}
          onClose={() => setShowTagModal(false)}
          onConfirmTags={setSelectedTags}
        />
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  closeBtn: {
    padding: 6,
  },
  scrollContent: {
    padding: spacing.screenPadding,
    paddingBottom: 40,
  },
  heading: {
    fontSize: typography.size.xl,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.secondary,
    marginBottom: 4,
  },
  subheading: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginBottom: spacing.lg,
  },
  feelingGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  feelingCard: {
    width: '48%',
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  feelingCardActive: {
    borderColor: colors.primary,
    backgroundColor: '#F0FDF9',
  },
  feelingLabel: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginTop: 6,
    marginBottom: 2,
  },
  feelingLabelActive: {
    color: colors.primary,
  },
  feelingDesc: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    textAlign: 'center',
  },
  lifestyleCard: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  cardTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metricLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metricName: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.secondary,
  },
  stepBtnRow: {
    flexDirection: 'row',
    gap: 6,
  },
  metricPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background.white,
  },
  metricPillActive: {
    backgroundColor: colors.primary,
  },
  metricPillText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
  metricPillTextActive: {
    color: colors.background.white,
    fontFamily: typography.fontFamily.bold,
  },
  noteBox: {
    marginBottom: spacing.xl,
  },
  noteHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  charCount: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.light,
  },
  textArea: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    height: 120,
    textAlignVertical: 'top',
    fontSize: typography.size.sm,
    color: colors.text.secondary,
  },
  saveContainer: {
    marginTop: spacing.sm,
  },
});

