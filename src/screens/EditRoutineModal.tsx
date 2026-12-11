import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';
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

  // Inline quick-edit state for an existing step
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [editStepName, setEditStepName] = useState<string>('');
  const [editStepProd, setEditStepProd] = useState<string>('');

  // New step form state
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [newStepName, setNewStepName] = useState<string>('');
  const [newStepProd, setNewStepProd] = useState<string>('');
  const [newStepDuration, setNewStepDuration] = useState<string>('2');

  const [prevSyncKey, setPrevSyncKey] = useState<string>(`${visible}_${routineType}`);
  const syncKey = `${visible}_${routineType}`;
  if (syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    if (visible) {
      const target = routines.find(r => r.type === routineType) || routines[0];
      setSteps(target.steps);
      setEditingStepId(null);
      setIsAdding(false);
    }
  }

  const handleDeleteStep = (id: string) => {
    if (editingStepId === id) setEditingStepId(null);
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

  const handleStartQuickEdit = (step: RoutineStep) => {
    if (editingStepId === step.id) {
      setEditingStepId(null);
      return;
    }
    setIsAdding(false);
    setEditingStepId(step.id);
    setEditStepName(step.name);
    setEditStepProd(step.productName || '');
  };

  const handleCommitQuickEdit = (id: string) => {
    if (!editStepName.trim()) return;
    setSteps(prev =>
      prev.map(s =>
        s.id === id
          ? {
              ...s,
              name: editStepName.trim(),
              productName: editStepProd.trim() || undefined,
            }
          : s
      )
    );
    setEditingStepId(null);
  };

  const handleAddStep = () => {
    if (!newStepName.trim()) return;
    const newStepItem: RoutineStep = {
      id: `step_${Date.now()}`,
      order: steps.length + 1,
      name: newStepName.trim(),
      category: 'Chăm sóc tùy chỉnh',
      completed: false,
      durationMinutes: parseInt(newStepDuration, 10) || 2,
      productName: newStepProd.trim() || undefined,
    };
    setSteps(prev => [...prev, newStepItem]);
    setNewStepName('');
    setNewStepProd('');
    setNewStepDuration('2');
    setIsAdding(false);
  };

  const handleSave = () => {
    saveCustomRoutine(routineType, steps);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor="#F8FAFC">
        <Header
          title="Chỉnh sửa chu trình"
          subtitle={currentRoutine.title}
          onBack={onClose}
        />

        <ScrollView
          style={styles.scrollFlex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.guideText}>
            Sắp xếp thứ tự, chạm vào thẻ để sửa nhanh hoặc nhấn nút xóa để tùy biến các bước phù hợp với bạn.
          </Text>

          {/* Steps List (Synced with Figma 35:1458) */}
          <View style={styles.stepList}>
            {steps.map((step, idx) => {
              const isEditingThis = editingStepId === step.id;
              return (
                <View key={step.id} style={styles.stepCardWrap}>
                  <View style={styles.stepCardRow}>
                    <TouchableOpacity
                      style={styles.stepInfoTouch}
                      activeOpacity={0.75}
                      onPress={() => handleStartQuickEdit(step)}
                    >
                      <View style={styles.stepBadgePill}>
                        <Text style={styles.stepBadgeText}>Bước {idx + 1}</Text>
                      </View>
                      <Text style={styles.stepName} numberOfLines={2}>
                        {step.name}
                      </Text>
                      {step.productName ? (
                        <Text style={styles.stepProduct} numberOfLines={1}>
                          {step.productName}
                        </Text>
                      ) : null}
                    </TouchableOpacity>

                    {/* Reorder + Delete controls */}
                    <View style={styles.actionsRight}>
                      <View style={styles.arrowCol}>
                        <TouchableOpacity
                          onPress={() => handleMoveUp(idx)}
                          disabled={idx === 0}
                          style={[styles.arrowBtn, idx === 0 && { opacity: 0.28 }]}
                          hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                        >
                          <Ionicons name="chevron-up" size={18} color={colors.text.secondary} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleMoveDown(idx)}
                          disabled={idx === steps.length - 1}
                          style={[styles.arrowBtn, idx === steps.length - 1 && { opacity: 0.28 }]}
                          hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                        >
                          <Ionicons name="chevron-down" size={18} color={colors.text.secondary} />
                        </TouchableOpacity>
                      </View>

                      <TouchableOpacity
                        onPress={() => handleDeleteStep(step.id)}
                        style={styles.deleteBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="trash-outline" size={18} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {isEditingThis && (
                    <View style={styles.inlineEditBox}>
                      <TextInput
                        style={styles.inputField}
                        placeholder="Tên bước chăm sóc"
                        placeholderTextColor={colors.text.light}
                        value={editStepName}
                        onChangeText={setEditStepName}
                      />
                      <TextInput
                        style={styles.inputField}
                        placeholder="Tên sản phẩm (tùy chọn)"
                        placeholderTextColor={colors.text.light}
                        value={editStepProd}
                        onChangeText={setEditStepProd}
                      />
                      <View style={styles.formBtnRow}>
                        <TouchableOpacity
                          onPress={() => setEditingStepId(null)}
                          style={styles.cancelFormBtn}
                        >
                          <Text style={styles.cancelFormText}>Đóng</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleCommitQuickEdit(step.id)}
                          style={styles.confirmFormBtn}
                        >
                          <Text style={styles.confirmFormText}>Cập nhật bước</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          {/* Add Step Form / Dashed Mint Button */}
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
              onPress={() => {
                setEditingStepId(null);
                setIsAdding(true);
              }}
              activeOpacity={0.75}
            >
              <Ionicons name="add-circle-outline" size={20} color={colors.primaryDark} />
              <Text style={styles.addStepText}>Thêm bước mới</Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        {/* Fixed Bottom Footer (Outside ScrollView — NEVER clipped!) */}
        <View style={styles.footerBar}>
          <TouchableOpacity onPress={onClose} style={styles.cancelBtn} activeOpacity={0.8}>
            <Text style={styles.cancelBtnText}>Hủy</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn} activeOpacity={0.85}>
            <Text style={styles.saveBtnText}>Lưu thay đổi</Text>
          </TouchableOpacity>
        </View>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  scrollFlex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 16,
    paddingBottom: 28,
  },
  guideText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginBottom: 16,
    lineHeight: 20,
  },
  stepList: {
    gap: 10,
    marginBottom: 16,
  },
  stepCardWrap: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F1F5F9',
    borderRadius: 14,
    padding: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  stepCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepInfoTouch: {
    flex: 1,
  },
  stepBadgePill: {
    alignSelf: 'flex-start',
    backgroundColor: '#E6FAF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 6,
  },
  stepBadgeText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#0F766E',
  },
  stepName: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    lineHeight: 20,
  },
  stepProduct: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 2,
  },
  actionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  arrowCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  arrowBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
  inlineEditBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  addStepButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    gap: 8,
    backgroundColor: '#F0FDF9',
  },
  addStepText: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  addFormCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
  },
  addFormTitle: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    marginBottom: 10,
  },
  inputField: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    color: colors.text.primary,
    marginBottom: 8,
  },
  formBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  cancelFormBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  cancelFormText: {
    fontSize: 13,
    color: colors.text.subtle,
    fontWeight: typography.weight.medium,
  },
  confirmFormBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  confirmFormText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#FFFFFF',
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.screenPadding,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: typography.weight.semibold,
    color: '#374151',
  },
  saveBtn: {
    flex: 1.35,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: '#FFFFFF',
  },
});
