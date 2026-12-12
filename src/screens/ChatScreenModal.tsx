import React, { useCallback, useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  Modal,
  ActivityIndicator,
  Animated,
  Easing,
} from 'react-native';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../components/layout/ScreenContainer';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProductImage } from '../components/common/ProductImage';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { useApp } from '../store/AppContext';
import { ProductItem } from '../types';
import { transcribeVoiceWithAI } from '../services/aiService';
import { ChatHistoryModal } from './ChatHistoryModal';

type VoiceStage = 'idle' | 'recording' | 'transcribing' | 'error';

export const ChatScreenModal: React.FC = () => {
  const {
    user,
    latestScan,
    hasCompletedRealScan,
    chatMessages,
    sendChatMessage,
    clearChatHistory,
    isAiTyping,
    setCurrentScreen,
    isVoiceActive,
    setIsVoiceActive,
    shelfProducts,
    addProductToShelf,
  } = useApp();
  const insets = useSafeAreaInsets();

  const [inputText, setInputText] = useState<string>('');
  const [showMenu, setShowMenu] = useState<boolean>(false);
  const [showChatHistory, setShowChatHistory] = useState<boolean>(false);
  const [addedIds, setAddedIds] = useState<string[]>([]);
  const [androidKeyboardHeight, setAndroidKeyboardHeight] = useState<number>(0);
  const scrollViewRef = useRef<any>(null);

  // Real Microphone Voice Recording State (expo-audio on iOS/Android/Web + OpenAI Transcription)
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [voiceStage, setVoiceStage] = useState<VoiceStage>('idle');
  const [voiceSeconds, setVoiceSeconds] = useState<number>(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [lastTranscript, setLastTranscript] = useState<string | null>(null);
  const [pulseAnim] = useState(() => new Animated.Value(1));
  const recordStartedAtRef = useRef<number>(0);
  const isRecordingRef = useRef<boolean>(false);
  const autoStopTriggeredRef = useRef<boolean>(false);

  useEffect(() => {
    const onShow = (e: any) => {
      const h = e?.endCoordinates?.height || 0;
      if (Platform.OS === 'android' && h > 0) {
        setAndroidKeyboardHeight(h);
      }
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 80);
    };

    const onHide = () => {
      if (Platform.OS === 'android') {
        setAndroidKeyboardHeight(0);
      }
    };

    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      onShow
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      onHide
    );

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
    return () => clearTimeout(timer);
  }, [chatMessages, isAiTyping]);

  const handleSend = () => {
    if (!inputText.trim() || isAiTyping) return;
    const text = inputText.trim();
    setInputText('');
    Keyboard.dismiss();
    sendChatMessage(text);
  };

  const handleQuickPrompt = (promptText: string) => {
    if (isAiTyping) return;
    setShowMenu(false);
    sendChatMessage(promptText);
  };

  const discardActiveRecording = useCallback(async () => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;
    try {
      await audioRecorder.stop();
    } catch {
      // Ignore cleanup errors
    }
    try {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    } catch {
      // Ignore on web
    }
  }, [audioRecorder]);

  const startVoiceRecording = useCallback(async () => {
    setVoiceError(null);
    setLastTranscript(null);
    setVoiceSeconds(0);
    autoStopTriggeredRef.current = false;

    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setVoiceStage('error');
        setVoiceError(
          'Chưa được cấp quyền Micro. Vui lòng bật quyền Micro trong cài đặt thiết bị hoặc trình duyệt rồi thử lại.'
        );
        return;
      }

      if (Platform.OS !== 'web') {
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
      }

      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      recordStartedAtRef.current = Date.now();
      isRecordingRef.current = true;
      setVoiceStage('recording');
    } catch (err: any) {
      isRecordingRef.current = false;
      setVoiceStage('error');
      setVoiceError(
        err?.message ||
          'Không thể khởi động micro trên thiết bị này. Hãy kiểm tra quyền ghi âm và thử lại.'
      );
    }
  }, [audioRecorder]);

  const stopAndTranscribeVoice = useCallback(async () => {
    if (!isRecordingRef.current) return;
    isRecordingRef.current = false;

    const elapsedMs = Date.now() - recordStartedAtRef.current;
    setVoiceStage('transcribing');
    setVoiceError(null);

    try {
      await audioRecorder.stop();
      const recordedUri = audioRecorder.uri;

      if (Platform.OS !== 'web') {
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        }).catch(() => {});
      }

      if (elapsedMs < 550) {
        setVoiceStage('error');
        setVoiceError('Đoạn ghi âm hơi ngắn. Hãy nhấn micro, nói câu hỏi rõ ràng rồi nhấn Dừng & gửi.');
        return;
      }

      if (!recordedUri) {
        setVoiceStage('error');
        setVoiceError('Không thu được tệp âm thanh từ micro. Vui lòng thử ghi âm lại.');
        return;
      }

      let transcript = '';
      if (Platform.OS === 'web' || recordedUri.startsWith('blob:')) {
        const blobRes = await fetch(recordedUri);
        const audioBlob = await blobRes.blob();
        if (audioBlob.size < 400) {
          setVoiceStage('error');
          setVoiceError('Chưa thu được tín hiệu âm thanh từ micro. Vui lòng kiểm tra mic và thử lại.');
          return;
        }
        transcript = await transcribeVoiceWithAI({
          blob: audioBlob,
          mimeType: audioBlob.type || 'audio/webm',
        });
      } else {
        transcript = await transcribeVoiceWithAI({
          uri: recordedUri,
          mimeType: 'audio/m4a',
        });
      }

      setLastTranscript(transcript);
      setVoiceStage('idle');
      setIsVoiceActive(false);
      void sendChatMessage(transcript);
    } catch (err: any) {
      setVoiceStage('error');
      setVoiceError(
        err?.message ||
          'Không thể nhận diện giọng nói lúc này. Vui lòng thử nói lại hoặc chọn câu hỏi gợi ý bên dưới.'
      );
    }
  }, [audioRecorder, sendChatMessage, setIsVoiceActive]);

  // Animated pulse ring while recording
  useEffect(() => {
    if (voiceStage !== 'recording') {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.24,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [voiceStage, pulseAnim]);

  // Live recording timer (auto-stops safely at 60s)
  useEffect(() => {
    if (voiceStage !== 'recording') return;
    const interval = setInterval(() => {
      setVoiceSeconds(prev => {
        const next = prev + 1;
        if (next >= 60 && !autoStopTriggeredRef.current) {
          autoStopTriggeredRef.current = true;
          void stopAndTranscribeVoice();
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [voiceStage, stopAndTranscribeVoice]);

  // Release microphone cleanly if screen unmounts while recording
  useEffect(() => {
    return () => {
      void discardActiveRecording();
    };
  }, [discardActiveRecording]);

  const handleOpenVoiceModal = () => {
    if (isAiTyping) return;
    Keyboard.dismiss();
    setIsVoiceActive(true);
    void startVoiceRecording();
  };

  const handleCloseVoiceModal = () => {
    void discardActiveRecording();
    setVoiceStage('idle');
    setVoiceError(null);
    setVoiceSeconds(0);
    setIsVoiceActive(false);
  };

  const handleVoiceSampleTap = (voiceText: string) => {
    void discardActiveRecording();
    setVoiceStage('idle');
    setVoiceError(null);
    setIsVoiceActive(false);
    void sendChatMessage(voiceText);
  };

  const formatVoiceTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${rem < 10 ? `0${rem}` : rem}`;
  };

  const handleAddRecommendedToShelf = (prod: ProductItem) => {
    const alreadyInShelf =
      shelfProducts.some(p => p.name.toLowerCase() === prod.name.toLowerCase()) ||
      addedIds.includes(prod.id);
    if (alreadyInShelf) return;

    addProductToShelf({
      name: prod.name,
      brand: prod.brand,
      price: prod.price,
      rating: prod.rating || 4.8,
      category: prod.category || 'skincare',
      iconName: prod.iconName || 'flask',
      expiryDays: prod.expiryDays || 240,
      ewgScore: prod.ewgScore || 1,
      image: prod.image,
      stepType: prod.stepType,
      activeIngredients: prod.activeIngredients,
      suitableFor: prod.suitableFor,
      inciList: prod.inciList,
    });
    setAddedIds(prev => [...prev, prod.id]);
  };

  return (
    <ScreenContainer edges={['top']} backgroundColor={colors.background.white}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => setCurrentScreen('main')}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text.primary} />
        </TouchableOpacity>

        <View style={styles.headerTitleRow}>
          <Image
            source={require('../assets/images/avatar_bot.png')}
            style={styles.botAvatar}
          />
          <View style={styles.headerTextWrap}>
            <Text style={styles.botName} numberOfLines={1}>
              Trợ lý Da liễu PureSkin
            </Text>
            <View style={styles.statusRow}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText} numberOfLines={1}>
                {hasCompletedRealScan
                  ? `${latestScan.detectedSkinType || user.skinType} · Điểm da ${latestScan.overallScore}/100`
                  : `Hồ sơ: ${user.skinType} · Sẵn sàng tư vấn`}
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.moreButton}
          onPress={() => setShowChatHistory(true)}
          accessibilityLabel="Lịch sử hội thoại"
        >
          <Ionicons name="time-outline" size={20} color={colors.teal} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.moreButton}
          onPress={() => setShowMenu(!showMenu)}
        >
          <Ionicons name="ellipsis-vertical" size={20} color={colors.text.secondary} />
        </TouchableOpacity>
      </View>

      {/* Dropdown Action Menu */}
      {showMenu && (
        <View style={styles.dropdownMenu}>
          <TouchableOpacity
            style={styles.dropdownItem}
            onPress={() => {
              setShowMenu(false);
              setShowChatHistory(true);
            }}
          >
            <Ionicons name="time-outline" size={16} color={colors.teal} />
            <Text style={styles.dropdownItemText}>Lịch sử các cuộc trò chuyện</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.dropdownItem}
            onPress={() =>
              handleQuickPrompt('Tôi cần tên các sản phẩm thực tế để tôi có thể mua')
            }
          >
            <Ionicons name="bag-handle-outline" size={16} color={colors.primaryDark} />
            <Text style={styles.dropdownItemText}>Gợi ý sản phẩm thực tế để mua</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.dropdownItem}
            onPress={() =>
              handleQuickPrompt('Lịch kết hợp BHA và Retinol trong tuần không kích ứng?')
            }
          >
            <Ionicons name="flask-outline" size={16} color="#0D9488" />
            <Text style={styles.dropdownItemText}>Lịch kết hợp hoạt chất sáng/tối</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.dropdownItem, { borderBottomWidth: 0 }]}
            onPress={() => {
              setShowMenu(false);
              clearChatHistory();
            }}
          >
            <Ionicons name="refresh-outline" size={16} color="#EF4444" />
            <Text style={[styles.dropdownItemText, { color: '#EF4444' }]}>
              Làm mới cuộc trò chuyện
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Persistent Context Chips Bar */}
      <View style={styles.contextStrip}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.contextChipsScroll}
        >
          <TouchableOpacity
            style={styles.contextChip}
            onPress={() =>
              handleQuickPrompt('Tôi cần tên các sản phẩm thực tế để tôi có thể mua')
            }
          >
            <Ionicons name="bag-check-outline" size={13} color={colors.primaryDark} />
            <Text style={styles.contextChipText}>Sản phẩm thực tế</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.contextChip}
            onPress={() =>
              handleQuickPrompt('Chỉ mua 3 sản phẩm cơ bản nhất thì chọn gì?')
            }
          >
            <Ionicons name="sparkles-outline" size={13} color={colors.primaryDark} />
            <Text style={styles.contextChipText}>Combo 3 bước cơ bản</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.contextChip}
            onPress={() =>
              handleQuickPrompt('Lịch kết hợp BHA, Retinol, Vitamin C và Niacinamide không kích ứng')
            }
          >
            <Ionicons name="flask-outline" size={13} color={colors.primaryDark} />
            <Text style={styles.contextChipText}>Kết hợp hoạt chất</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.contextChip}
            onPress={() =>
              handleQuickPrompt('Cách xử lý mụn ẩn và thu nhỏ lỗ chân lông cho da của tôi')
            }
          >
            <Ionicons name="medkit-outline" size={13} color={colors.primaryDark} />
            <Text style={styles.contextChipText}>Giảm mụn & lỗ chân lông</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          style={{ flex: 1 }}
          contentContainerStyle={styles.messagesContainer}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {chatMessages.map((msg, index) => {
            const isAI = msg.sender === 'ai';
            const isLatestMessage = index === chatMessages.length - 1;
            return (
              <View
                key={msg.id}
                style={[styles.messageRow, isAI ? styles.messageRowAI : styles.messageRowUser]}
              >
                {isAI && (
                  <Image
                    source={require('../assets/images/avatar_bot.png')}
                    style={styles.bubbleAvatar}
                  />
                )}

                <View style={[styles.bubble, isAI ? styles.bubbleAI : styles.bubbleUser]}>
                  <Text
                    style={[
                      styles.bubbleText,
                      isAI ? styles.bubbleTextAI : styles.bubbleTextUser,
                    ]}
                  >
                    {msg.text}
                  </Text>

                  {/* Bullet points if any */}
                  {msg.bulletPoints && msg.bulletPoints.length > 0 && (
                    <View style={styles.bulletList}>
                      {msg.bulletPoints.map((point, idx) => (
                        <View key={idx} style={styles.bulletRow}>
                          <Text style={styles.bulletItem}>{point}</Text>
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Real Product Cards with Real Photos */}
                  {isAI && msg.recommendedProducts && msg.recommendedProducts.length > 0 && (
                    <View style={styles.productCardsContainer}>
                      <Text style={styles.productCardsHeader}>
                        Hình ảnh & Thông tin sản phẩm thực tế:
                      </Text>
                      {msg.recommendedProducts.map(prod => {
                        const inShelf =
                          shelfProducts.some(
                            p => p.name.toLowerCase() === prod.name.toLowerCase()
                          ) || addedIds.includes(prod.id);

                        return (
                          <View key={prod.id} style={styles.chatProductCard}>
                            <ProductImage
                              imageUri={prod.image}
                              productName={prod.name}
                              brand={prod.brand}
                              category={prod.category}
                              width={56}
                              height={56}
                              borderRadius={10}
                            />
                            <View style={styles.chatProductInfo}>
                              <View style={styles.chatProductTopRow}>
                                <Text style={styles.chatProductBrand}>{prod.brand}</Text>
                                <View style={styles.chatEwgBadge}>
                                  <Text style={styles.chatEwgText}>EWG {prod.ewgScore}</Text>
                                </View>
                              </View>
                              <Text style={styles.chatProductName} numberOfLines={2}>
                                {prod.name}
                              </Text>
                              {prod.activeIngredients && prod.activeIngredients.length > 0 && (
                                <Text style={styles.chatProductIng} numberOfLines={1}>
                                  Hoạt chất: {prod.activeIngredients.join(', ')}
                                </Text>
                              )}
                              <View style={styles.chatProductFooter}>
                                <Text style={styles.chatProductPrice}>{prod.price}</Text>
                                <TouchableOpacity
                                  style={[
                                    styles.addShelfMiniBtn,
                                    inShelf && styles.addShelfMiniBtnDone,
                                  ]}
                                  onPress={() => handleAddRecommendedToShelf(prod)}
                                  activeOpacity={0.8}
                                >
                                  <Ionicons
                                    name={inShelf ? 'checkmark-circle' : 'add-circle-outline'}
                                    size={13}
                                    color={inShelf ? '#0D9488' : '#FFFFFF'}
                                  />
                                  <Text
                                    style={[
                                      styles.addShelfMiniText,
                                      inShelf && styles.addShelfMiniTextDone,
                                    ]}
                                  >
                                    {inShelf ? 'Đã trong kệ' : 'Thêm vào kệ'}
                                  </Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  )}

                  {/* Quick suggestion options */}
                  {msg.options &&
                    msg.options.length > 0 &&
                    (isLatestMessage || index === 0) && (
                      <View style={styles.optionsWrapper}>
                        {msg.options.map((opt, idx) => (
                          <TouchableOpacity
                            key={idx}
                            style={styles.quickPromptPill}
                            disabled={isAiTyping}
                            onPress={() => handleQuickPrompt(opt)}
                          >
                            <Text style={styles.quickPromptText}>{opt}</Text>
                            <Ionicons
                              name="arrow-forward"
                              size={13}
                              color={colors.primaryDark}
                              style={styles.quickPromptArrow}
                            />
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}

                  <Text style={[styles.timestampText, !isAI && styles.timestampTextUser]}>
                    {msg.timestamp}
                  </Text>
                </View>
              </View>
            );
          })}

          {/* AI Typing Indicator */}
          {isAiTyping && (
            <View style={[styles.messageRow, styles.messageRowAI]}>
              <Image
                source={require('../assets/images/avatar_bot.png')}
                style={styles.bubbleAvatar}
              />
              <View style={[styles.bubble, styles.bubbleAI, styles.typingBubble]}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.typingText}>
                  Trợ lý AI đang phân tích câu hỏi & tìm sản phẩm phù hợp...
                </Text>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Input Bar (Messenger / Zalo style, always floats cleanly above keyboard) */}
        <View
          style={[
            styles.inputBarContainer,
            {
              paddingBottom:
                Platform.OS === 'android' && androidKeyboardHeight > 0
                  ? 12
                  : Math.max(insets.bottom, 12),
              marginBottom:
                Platform.OS === 'android' && androidKeyboardHeight > 0
                  ? androidKeyboardHeight + 24
                  : 0,
            },
          ]}
        >
          <View style={styles.inputFieldWrapper}>
            <TextInput
              style={styles.input}
              placeholder="Nhập câu hỏi về sản phẩm, hoạt chất, da..."
              placeholderTextColor={colors.text.placeholder}
              value={inputText}
              onChangeText={setInputText}
              onSubmitEditing={handleSend}
              returnKeyType="send"
              editable={!isAiTyping}
            />

            <TouchableOpacity
              style={styles.micButton}
              onPress={handleOpenVoiceModal}
              disabled={isAiTyping}
            >
              <Ionicons name="mic-outline" size={20} color={colors.primaryDark} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[
              styles.sendButton,
              (!inputText.trim() || isAiTyping) && styles.sendButtonDisabled,
            ]}
            disabled={!inputText.trim() || isAiTyping}
            onPress={handleSend}
          >
            <Ionicons name="send" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Real Microphone Voice Overlay Modal */}
      <Modal
        visible={isVoiceActive}
        transparent
        animationType="fade"
        onRequestClose={handleCloseVoiceModal}
      >
        <View style={styles.voiceModalBackdrop}>
          <View style={styles.voiceSheet}>
            <View style={styles.voiceHeader}>
              <View style={styles.voiceHeaderLeft}>
                {voiceStage === 'recording' && <View style={styles.recordingDot} />}
                <Text style={styles.voiceTitle}>
                  {voiceStage === 'recording'
                    ? 'Đang ghi âm giọng nói...'
                    : voiceStage === 'transcribing'
                    ? 'AI đang nhận diện lời nói...'
                    : voiceStage === 'error'
                    ? 'Chưa thu được giọng nói'
                    : 'Nói câu hỏi cho Trợ lý AI'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={handleCloseVoiceModal}
                disabled={voiceStage === 'transcribing'}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={24} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>

            {/* Interactive Microphone Button with Live Pulse */}
            <TouchableOpacity
              style={styles.voiceWaveContainer}
              activeOpacity={0.85}
              disabled={voiceStage === 'transcribing'}
              onPress={() => {
                if (voiceStage === 'recording') {
                  void stopAndTranscribeVoice();
                } else {
                  void startVoiceRecording();
                }
              }}
            >
              <Animated.View
                style={[
                  styles.pulseCircle,
                  styles.pulse1,
                  voiceStage === 'recording' && {
                    backgroundColor: '#EF4444',
                    transform: [{ scale: pulseAnim }],
                  },
                ]}
              />
              <Animated.View
                style={[
                  styles.pulseCircle,
                  styles.pulse2,
                  voiceStage === 'recording' && {
                    backgroundColor: '#EF4444',
                    transform: [{ scale: pulseAnim }],
                  },
                ]}
              />
              <View
                style={[
                  styles.micIconCircle,
                  voiceStage === 'recording' && styles.micIconCircleRecording,
                  voiceStage === 'transcribing' && styles.micIconCircleBusy,
                ]}
              >
                {voiceStage === 'transcribing' ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : voiceStage === 'recording' ? (
                  <Ionicons name="stop" size={28} color="#FFFFFF" />
                ) : (
                  <Ionicons name="mic" size={32} color="#FFFFFF" />
                )}
              </View>
            </TouchableOpacity>

            {/* Live Recording Timer & Controls */}
            {voiceStage === 'recording' && (
              <View style={styles.voiceLiveRow}>
                <View style={styles.voiceTimerPill}>
                  <View style={styles.recordingDotSmall} />
                  <Text style={styles.voiceTimerText}>{formatVoiceTimer(voiceSeconds)}</Text>
                </View>
                <TouchableOpacity
                  style={styles.voiceStopSendBtn}
                  onPress={() => void stopAndTranscribeVoice()}
                  activeOpacity={0.85}
                >
                  <Ionicons name="send" size={14} color="#FFFFFF" />
                  <Text style={styles.voiceStopSendText}>Dừng &amp; gửi câu hỏi</Text>
                </TouchableOpacity>
              </View>
            )}

            {voiceError ? (
              <View style={styles.voiceErrorBox}>
                <Ionicons name="alert-circle-outline" size={16} color="#DC2626" />
                <Text style={styles.voiceErrorText}>{voiceError}</Text>
              </View>
            ) : (
              <Text style={styles.voicePromptText}>
                {voiceStage === 'recording'
                  ? 'Hãy nói câu hỏi về làn da của bạn, sau đó chạm nút Dừng & gửi ở trên...'
                  : voiceStage === 'transcribing'
                  ? 'OpenAI đang chuyển giọng nói tiếng Việt thành văn bản...'
                  : lastTranscript
                  ? `Đã nhận: "${lastTranscript}"`
                  : 'Chạm vào nút micro để bắt đầu ghi âm hoặc chọn câu hỏi mẫu bên dưới:'}
              </Text>
            )}

            {voiceStage === 'error' && (
              <TouchableOpacity
                style={styles.voiceRetryBtn}
                onPress={() => void startVoiceRecording()}
                activeOpacity={0.85}
              >
                <Ionicons name="mic-outline" size={16} color="#FFFFFF" />
                <Text style={styles.voiceRetryBtnText}>Thử ghi âm lại</Text>
              </TouchableOpacity>
            )}

            <View style={styles.voiceQuickPrompts}>
              <TouchableOpacity
                style={styles.voiceChip}
                disabled={voiceStage === 'transcribing'}
                onPress={() =>
                  handleVoiceSampleTap('Tôi cần tên các sản phẩm thực tế để tôi có thể mua')
                }
              >
                <Text style={styles.voiceChipText}>
                  {'"Tôi cần tên các sản phẩm thực tế để tôi có thể mua"'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.voiceChip}
                disabled={voiceStage === 'transcribing'}
                onPress={() =>
                  handleVoiceSampleTap('Cách xử lý mụn ẩn và lỗ chân lông to hiệu quả?')
                }
              >
                <Text style={styles.voiceChipText}>
                  {'"Cách xử lý mụn ẩn và lỗ chân lông to hiệu quả?"'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.voiceChip}
                disabled={voiceStage === 'transcribing'}
                onPress={() =>
                  handleVoiceSampleTap('Lịch kết hợp BHA và Retinol trong tuần không bị bong tróc?')
                }
              >
                <Text style={styles.voiceChipText}>
                  {'"Lịch kết hợp BHA và Retinol trong tuần không bị bong tróc?"'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      {/* Multi-Session Chat History Modal (Figma 37:4617) */}
      <ChatHistoryModal
        visible={showChatHistory}
        onClose={() => setShowChatHistory(false)}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screenPadding,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
    backgroundColor: colors.background.white,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background.subtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  headerTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: spacing.xs,
    marginRight: spacing.xs,
  },
  headerTextWrap: {
    flex: 1,
  },
  botAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginRight: spacing.sm,
  },
  botNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  botName: {
    flexShrink: 1,
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.bold,
    fontWeight: typography.weight.bold,
    color: colors.text.primary,
  },
  engineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    gap: 3,
  },
  engineBadgeGemini: {
    backgroundColor: '#CCFBF1',
  },
  engineBadgeText: {
    fontSize: 9,
    fontFamily: typography.fontFamily.bold,
    color: colors.primaryDark,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
    marginRight: 4,
  },
  statusText: {
    flex: 1,
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
  },
  moreButton: {
    padding: spacing.xs,
  },
  dropdownMenu: {
    position: 'absolute',
    top: 58,
    right: spacing.screenPadding,
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.border.light,
    zIndex: 50,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    width: 245,
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
  },
  dropdownItemText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.secondary,
  },
  contextStrip: {
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: colors.border.light,
    paddingVertical: 8,
  },
  contextChipsScroll: {
    paddingHorizontal: spacing.screenPadding,
    gap: 8,
  },
  contextChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.background.white,
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: borderRadius.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  contextChipText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: colors.primaryDark,
  },
  keyboardContainer: {
    flex: 1,
  },
  messagesContainer: {
    paddingHorizontal: spacing.screenPadding,
    paddingVertical: spacing.md,
    gap: spacing.md,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  messageRowAI: {
    justifyContent: 'flex-start',
  },
  messageRowUser: {
    justifyContent: 'flex-end',
  },
  bubbleAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    marginRight: spacing.xs,
    marginBottom: 4,
  },
  bubble: {
    maxWidth: '86%',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
  },
  bubbleAI: {
    backgroundColor: colors.background.subtle,
    borderTopLeftRadius: 6,
  },
  bubbleUser: {
    backgroundColor: colors.primary,
    borderTopRightRadius: 6,
  },
  bubbleText: {
    fontSize: typography.size.sm,
    lineHeight: 21,
  },
  bubbleTextAI: {
    fontFamily: typography.fontFamily.regular,
    color: colors.text.primary,
  },
  bubbleTextUser: {
    fontFamily: typography.fontFamily.medium,
    color: '#FFFFFF',
  },
  bulletList: {
    marginTop: spacing.sm,
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    gap: 6,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  bulletItem: {
    fontSize: typography.size.xs,
    lineHeight: 19,
    color: colors.text.secondary,
  },
  productCardsContainer: {
    marginTop: spacing.md,
    gap: 8,
  },
  productCardsHeader: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.primaryDark,
    marginBottom: 2,
  },
  chatProductCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.white,
    borderRadius: borderRadius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: '#CCFBF1',
    gap: 10,
  },
  chatProductInfo: {
    flex: 1,
  },
  chatProductTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  chatProductBrand: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
    textTransform: 'uppercase',
  },
  chatEwgBadge: {
    backgroundColor: '#E6FDF8',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: borderRadius.full,
  },
  chatEwgText: {
    fontSize: 9,
    fontFamily: typography.fontFamily.bold,
    color: '#0D9488',
  },
  chatProductName: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.secondary,
    lineHeight: 16,
  },
  chatProductIng: {
    fontSize: 10,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.subtle,
    marginTop: 2,
  },
  chatProductFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  chatProductPrice: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.primaryDark,
  },
  addShelfMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.primary,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  addShelfMiniBtnDone: {
    backgroundColor: '#E6FDF8',
    borderWidth: 1,
    borderColor: '#0D9488',
  },
  addShelfMiniText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  addShelfMiniTextDone: {
    color: '#0D9488',
  },
  optionsWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: spacing.md,
    width: '100%',
  },
  quickPromptPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    maxWidth: '100%',
    backgroundColor: colors.background.white,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  quickPromptText: {
    flexShrink: 1,
    fontSize: 11.5,
    lineHeight: 16,
    fontFamily: typography.fontFamily.medium,
    color: colors.primaryDark,
  },
  quickPromptArrow: {
    flexShrink: 0,
  },
  timestampText: {
    fontSize: 9,
    color: colors.text.light,
    marginTop: 6,
    alignSelf: 'flex-end',
  },
  timestampTextUser: {
    color: 'rgba(255,255,255,0.8)',
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  typingText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.subtle,
  },
  inputBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    gap: 8,
  },
  inputFieldWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    height: 44,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  input: {
    flex: 1,
    fontSize: typography.size.sm,
    color: colors.text.primary,
  },
  micButton: {
    padding: spacing.xs,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.45,
  },
  voiceModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  voiceSheet: {
    backgroundColor: colors.background.white,
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
    padding: spacing.xl,
    paddingBottom: spacing.xxxl,
    alignItems: 'center',
  },
  voiceHeader: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  voiceHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#EF4444',
  },
  recordingDotSmall: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  voiceTitle: {
    fontSize: typography.size.lg,
    fontFamily: typography.fontFamily.bold,
    color: colors.text.primary,
  },
  voiceWaveContainer: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.md,
  },
  pulseCircle: {
    position: 'absolute',
    borderRadius: borderRadius.full,
    backgroundColor: colors.primary,
  },
  pulse1: {
    width: 110,
    height: 110,
    opacity: 0.15,
  },
  pulse2: {
    width: 90,
    height: 90,
    opacity: 0.3,
  },
  micIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  micIconCircleRecording: {
    backgroundColor: '#EF4444',
  },
  micIconCircleBusy: {
    backgroundColor: colors.teal,
  },
  voiceLiveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: spacing.md,
  },
  voiceTimerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: borderRadius.full,
  },
  voiceTimerText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: '#DC2626',
  },
  voiceStopSendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.teal,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: borderRadius.full,
  },
  voiceStopSendText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  voiceErrorBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: spacing.md,
  },
  voiceErrorText: {
    flex: 1,
    fontSize: 12,
    color: '#B91C1C',
    lineHeight: 17,
  },
  voiceRetryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: borderRadius.full,
    marginBottom: spacing.md,
  },
  voiceRetryBtnText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  voicePromptText: {
    fontSize: typography.size.sm,
    fontFamily: typography.fontFamily.regular,
    color: colors.text.muted,
    textAlign: 'center',
    marginBottom: spacing.lg,
    lineHeight: 20,
  },
  voiceQuickPrompts: {
    width: '100%',
    gap: spacing.sm,
  },
  voiceChip: {
    backgroundColor: colors.background.subtle,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  voiceChipText: {
    fontSize: typography.size.xs,
    fontFamily: typography.fontFamily.medium,
    color: colors.text.body,
    textAlign: 'center',
  },
});
