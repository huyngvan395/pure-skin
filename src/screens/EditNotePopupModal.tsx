import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';

interface EditNotePopupModalProps {
  visible: boolean;
  productName: string;
  initialNote?: string;
  onClose: () => void;
  onSave: (note: string) => void;
}

export const EditNotePopupModal: React.FC<EditNotePopupModalProps> = ({
  visible,
  productName,
  initialNote = '',
  onClose,
  onSave,
}) => {
  const [noteText, setNoteText] = useState(initialNote);
  const [prevVisible, setPrevVisible] = useState(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setNoteText(initialNote || '');
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Sửa ghi chú</Text>
              <Text style={styles.subtitle} numberOfLines={2}>
                Theo dõi hiệu quả của {productName} với làn da của bạn.
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={colors.text.subtle} />
            </TouchableOpacity>
          </View>

          <TextInput
            style={styles.textArea}
            placeholder="Viết hoặc cập nhật ghi chú sản phẩm tại đây… (VD: Thoa sau rửa mặt buổi sáng, thấy da dịu hơn sau 2 tuần)"
            placeholderTextColor={colors.text.light}
            multiline
            maxLength={500}
            value={noteText}
            onChangeText={setNoteText}
            textAlignVertical="top"
          />

          <Text style={styles.counter}>{noteText.length}/500 ký tự</Text>

          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose} activeOpacity={0.8}>
              <Text style={styles.cancelText}>Hủy</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.saveBtn}
              onPress={() => {
                onSave(noteText.trim());
                onClose();
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.saveText}>Lưu thay đổi</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  closeBtn: { padding: 4 },
  title: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  subtitle: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 2,
    lineHeight: 18,
  },
  textArea: {
    minHeight: 124,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border.slate,
    borderRadius: borderRadius.md,
    padding: 12,
    fontSize: 13.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.primary,
    lineHeight: 20,
  },
  counter: {
    fontSize: 11,
    color: colors.text.light,
    textAlign: 'right',
    marginTop: -6,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    borderColor: colors.border.medium,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.semibold,
    color: colors.text.secondary,
  },
  saveBtn: {
    flex: 1.3,
    paddingVertical: 12,
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
  },
  saveText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.slateDark,
  },
});
