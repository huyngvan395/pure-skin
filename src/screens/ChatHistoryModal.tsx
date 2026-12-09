import React, { useMemo } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { Header } from '../components/common/Header';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { useApp } from '../store/AppContext';
import { ChatSessionSummary } from '../types';

interface ChatHistoryModalProps {
  visible: boolean;
  onClose: () => void;
}

const getDateBucket = (isoStr: string): 'Hôm nay' | 'Hôm qua' | 'Trước đó' => {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return 'Hôm nay';
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 24 * 60 * 60 * 1000;
  const ts = d.getTime();
  if (ts >= startToday) return 'Hôm nay';
  if (ts >= startYesterday) return 'Hôm qua';
  return 'Trước đó';
};

const formatSessionTime = (isoStr: string): string => {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return '';
  const bucket = getDateBucket(isoStr);
  if (bucket === 'Hôm nay' || bucket === 'Hôm qua') {
    return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
};

export const ChatHistoryModal: React.FC<ChatHistoryModalProps> = ({
  visible,
  onClose,
}) => {
  const {
    chatSessions,
    activeChatSessionId,
    startNewChatSession,
    selectChatSession,
    deleteChatSession,
  } = useApp();

  const grouped = useMemo(() => {
    const groups: Record<'Hôm nay' | 'Hôm qua' | 'Trước đó', ChatSessionSummary[]> = {
      'Hôm nay': [],
      'Hôm qua': [],
      'Trước đó': [],
    };
    for (const s of chatSessions) {
      groups[getDateBucket(s.updatedAt)].push(s);
    }
    return groups;
  }, [chatSessions]);

  const handleCreateNew = () => {
    startNewChatSession();
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ScreenContainer edges={['top', 'bottom']} backgroundColor={colors.background.white}>
        <Header
          title="Lịch sử trò chuyện"
          subtitle={`${chatSessions.length} phiên trò chuyện đã lưu`}
          onBack={onClose}
        />

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Button
            title="+ Tạo cuộc trò chuyện mới"
            size="md"
            onPress={handleCreateNew}
            style={{ marginBottom: 4 }}
          />

          {chatSessions.length === 0 ? (
            <Card style={styles.emptyCard}>
              <Ionicons name="chatbubbles-outline" size={34} color={colors.teal} />
              <Text style={styles.emptyTitle}>Chưa có lịch sử hội thoại</Text>
              <Text style={styles.emptySub}>
                Bắt đầu đặt câu hỏi với Trợ lý Da liễu PureSkin để lưu lại các tư vấn sản phẩm và phác đồ riêng cho bạn.
              </Text>
            </Card>
          ) : (
            (['Hôm nay', 'Hôm qua', 'Trước đó'] as const).map(bucket => {
              const items = grouped[bucket];
              if (items.length === 0) return null;
              return (
                <View key={bucket} style={styles.groupBlock}>
                  <Text style={styles.groupHeading}>{bucket}</Text>
                  <View style={{ gap: 10 }}>
                    {items.map(session => {
                      const isActive = session.id === activeChatSessionId;
                      return (
                        <TouchableOpacity
                          key={session.id}
                          style={[styles.sessionCard, isActive && styles.sessionCardActive]}
                          onPress={() => {
                            selectChatSession(session.id);
                            onClose();
                          }}
                          activeOpacity={0.8}
                        >
                          <View
                            style={[
                              styles.iconBox,
                              isActive && { backgroundColor: colors.primary },
                            ]}
                          >
                            <Ionicons
                              name="chatbubble-ellipses-outline"
                              size={18}
                              color={isActive ? colors.text.slateDark : colors.teal}
                            />
                          </View>

                          <View style={{ flex: 1 }}>
                            <Text style={styles.sessionTitle} numberOfLines={2}>
                              {session.title}
                            </Text>
                            <View style={styles.sessionMetaRow}>
                              <Text style={styles.sessionMeta}>
                                {session.messageCount} tin nhắn
                              </Text>
                              <Text style={styles.dot}>•</Text>
                              <Text style={styles.sessionMeta}>
                                {formatSessionTime(session.updatedAt)}
                              </Text>
                              {isActive && (
                                <View style={styles.activePill}>
                                  <Text style={styles.activePillText}>Đang mở</Text>
                                </View>
                              )}
                            </View>
                          </View>

                          <TouchableOpacity
                            style={styles.deleteBtn}
                            onPress={() => deleteChatSession(session.id)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Ionicons name="trash-outline" size={17} color={colors.status.error} />
                          </TouchableOpacity>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      </ScreenContainer>
    </Modal>
  );
};

const styles = StyleSheet.create({
  closeBtn: { padding: 6 },
  scrollContent: {
    paddingHorizontal: spacing.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 40,
    gap: 16,
  },
  emptyCard: {
    padding: 28,
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.mintTint,
    borderWidth: 1,
    borderColor: colors.mintBorderLight,
  },
  emptyTitle: {
    fontSize: typography.size.md,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  emptySub: {
    fontSize: 12.5,
    color: colors.text.subtle,
    textAlign: 'center',
    lineHeight: 19,
  },
  groupBlock: {
    gap: 10,
  },
  groupHeading: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.subtle,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border.slate,
    padding: 14,
  },
  sessionCardActive: {
    backgroundColor: colors.mintTint,
    borderColor: colors.primary,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.softMint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sessionTitle: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
    lineHeight: 19,
  },
  sessionMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  sessionMeta: {
    fontSize: 11.5,
    color: colors.text.subtle,
  },
  dot: {
    fontSize: 11,
    color: colors.text.light,
  },
  activePill: {
    backgroundColor: colors.softMint,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  activePillText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.teal,
  },
  deleteBtn: {
    padding: 6,
  },
});
