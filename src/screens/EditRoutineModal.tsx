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
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Button } from '../components/common/Button';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { shadows } from '../theme/shadows';
import { useApp } from '../store/AppContext';
import { RoutineStep } from '../types';

interface EditRoutineModalProps {
  visible: boolean;
  onClose: () => void;
  routineType: 'morning' | 'night' | 'weekly';
}

export const EditRoutineModal: React.FC<EditRoutineModalProps> = ({
  visible,
  onClose,
  routineType,
}) => {
  const { routines, saveCustomRoutine } = useApp();
  
  const currentRoutine = routines.find(r => r.type === routineType) || routines[0];
  const [steps, setSteps] = useState<RoutineStep[]>(currentRoutine.steps);
  
  // New step modal state
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [newStepName, setNewStepName] = useState<string>('');
  const [newStepProd, setNewStepProd] = useState<string>('');
  const [newStepDuration, setNewStepDuration] = useState<string>('2');

  const handleDeleteStep = (id: string) => {
    setSteps(prev => prev.filter(s => s.id !== id).map((s, idx) => ({ ...s, order: idx + 1 })));
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const newSteps = [...steps];
    const temp = newSteps[index];
    newSteps[index] = newSteps[index - 1];
    newSteps[index - 1] = temp;
    setSteps(newSteps.map((s, idx) => ({ ...s, order: idx + 1 })));
  };

  const handleMoveDown = (index: number) => {
    if (index === steps.length - 1) return;
    const newSteps = [...steps];
    const temp = newSteps[index];
    newSteps[index] = newSteps[index + 1];
    newSteps[index + 1] = temp;
    setSteps(newSteps.map((s, idx) => ({ ...s, order: idx + 1 })));
  };

  const handleAddStep = () => {
    if (!newStepName.trim()) return;
    const newStepItem: RoutineStep = {
      id: `step_${Date.now()}`,
      order: steps.length + 1,
      name: newStepName.trim(),
      category: 'Chăm sóc tùy chỉnh',
      completed: false,
      durationMinutes: parseInt(newStepDuration) || 2,
      productName: newStepProd.trim() || undefined,
    };
    setSteps(prev => [...prev, newStepItem]);
    setNewStepName('');
    setNewStepProd('');
    setIsAdding(false);
  };

  const handleSave = () => {
    saveCustomRoutine(routineType, steps);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title="Chỉnh sửa chu trình"
          subtitle={currentRoutine.title}
          onBack={onClose}
          rightAction={
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={colors.text.secondary} />
            </TouchableOpacity>
          }
        />

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Text style={styles.guideText}>
            Sắp xếp lại thứ tự hoặc chạm vào nút xóa để tùy biến các bước cho phù hợp với bạn.
          </Text>

          {/* Steps List (Figma 35:1458) */}
          <View style={styles.stepList}>
            {steps.map((step, idx) => (
              <View key={step.id} style={styles.stepCard}>
                <View style={styles.orderBadge}>
                  <Text style={styles.orderText}>{idx + 1}</Text>
                </View>

                <View style={styles.stepInfoCol}>
                  <Text style={styles.stepName}>{step.name}</Text>
                  {step.productName && (
                    <Text style={styles.stepProduct} numberOfLines={1}>
                      {step.productName}
                    </Text>
                  )}
                </View>

                {/* Move buttons */}
                <View style={styles.arrowCol}>
                  <TouchableOpacity 
                    onPress={() => handleMoveUp(idx)} 
                    disabled={idx === 0}
                    style={[styles.arrowBtn, idx === 0 && { opacity: 0.3 }]}
                  >
                    <Ionicons name="chevron-up" size={18} color={colors.text.secondary} />
                  </TouchableOpacity>
                  <TouchableOpacity 
                    onPress={() => handleMoveDown(idx)} 
                    disabled={idx === steps.length - 1}
                    style={[styles.arrowBtn, idx === steps.length - 1 && { opacity: 0.3 }]}
                  >
                    <Ionicons name="chevron-down" size={18} color={colors.text.secondary} />
                  </TouchableOpacity>
                </View>

                {/* Delete button */}
                <TouchableOpacity 
                  onPress={() => handleDeleteStep(step.id)} 
                  style={styles.deleteBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="trash-outline" size={18} color="#EF4444" />
                </TouchableOpacity>
              </View>
            ))}
          </View>

          {/* Add Step Card */}
          {isAdding ? (
            <View style={styles.addFormCard}>
              <Text style={styles.addFormTitle}>Thêm bước mới</Text>
              <TextInput
                style={styles.inputField}
                placeholder="Tên bước (VD: Tẩy da chết BHA)"
                placeholderTextColor={colors.text.light}
                value={newStepName}
                onChangeText={setNewStepName}
              />
              <TextInput
                style={styles.inputField}
                placeholder="Tên sản phẩm (không bắt buộc)"
                placeholderTextColor={colors.text.light}
                value={newStepProd}
                onChangeText={setNewStepProd}
              />
              <TextInput
                style={styles.inputField}
                placeholder="Thời gian thực hiện (phút)"
                placeholderTextColor={colors.text.light}
                keyboardType="numeric"
                value={newStepDuration}
                onChangeText={setNewStepDuration}
              />
              <View style={styles.formBtnRow}>
                <TouchableOpacity onPress={() => setIsAdding(false)} style={styles.cancelFormBtn}>
                  <Text style={styles.cancelFormText}>Hủy</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleAddStep} style={styles.confirmFormBtn}>
                  <Text style={styles.confirmFormText}>Thêm vào chu trình</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <TouchableOpacity 
              style={styles.addStepButton} 
              onPress={() => setIsAdding(true)}
              activeOpacity={0.7}
            >
              <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
              <Text style={styles.addStepText}>Thêm bước mới</Text>
            </TouchableOpacity>
          )}

          {/* Bottom Actions */}
          <View style={styles.bottomRow}>
            <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelBtnText}>Hủy</Text>
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Button title="Lưu thay đổi" onPress={handleSave} variant="primary" size="md" />
            </View>
          </View>
        </ScrollView>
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
  guideText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginBottom: spacing.lg,
    lineHeight: 20,
  },
  stepList: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
  },
  orderBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  orderText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.primary,
  },
  stepInfoCol: {
    flex: 1,
    marginRight: spacing.xs,
  },
  stepName: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
  },
  stepProduct: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 2,
  },
  arrowCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginRight: spacing.sm,
  },
  arrowBtn: {
    padding: 4,
  },
  deleteBtn: {
    padding: 6,
  },
  addStepButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    borderRadius: borderRadius.lg,
    paddingVertical: 14,
    gap: spacing.xs,
    marginBottom: spacing.xl,
    backgroundColor: '#F0FDF9',
  },
  addStepText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.primary,
  },
  addFormCard: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.xl,
  },
  addFormTitle: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  inputField: {
    backgroundColor: colors.background.white,
    borderWidth: 1,
    borderColor: colors.border.light,
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: typography.size.sm,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  formBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: 4,
  },
  cancelFormBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  cancelFormText: {
    fontSize: typography.size.xs,
    color: colors.text.subtle,
  },
  confirmFormBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: borderRadius.md,
  },
  confirmFormText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.bold,
    color: colors.background.white,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  cancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  cancelBtnText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
});

