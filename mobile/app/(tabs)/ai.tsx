import { Ionicons } from "@expo/vector-icons";
import { useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { ChatBubble } from "@/components/ChatBubble";
import { Screen } from "@/components/Screen";
import { useAssoAI } from "@/context/AssoAIProvider";
import { colors, radius, shadow } from "@/constants/theme";
import type { MobileAiConversation } from "@/services/assoai";

const recommendedQuestions = ["이번 달 지출 내역을 정리해줘", "다가오는 일정을 알려줘", "최근 문서의 핵심 내용을 정리해줘", "증빙이 누락된 지출을 알려줘"];

// AI 대화 목록과 질문 입력, 응답 화면을 관리한다.
export default function AiScreen() {
  const scrollRef = useRef<ScrollView>(null);
  const {
    activeAiConversation,
    aiConversations,
    aiMessages,
    currentOrg,
    deleteAiConversationById,
    selectAiConversation,
    sendAiMessage,
    session,
    startNewAiConversation
  } = useAssoAI();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const hasMessages = aiMessages.length > 0;

  const handleSend = async (nextText = draft) => {
    const text = nextText.trim();
    if (!text || sending) return;
    setSending(true);
    setDraft("");
    try {
      await sendAiMessage(text);
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    } catch (error) {
      setDraft(text);
      Alert.alert("전송 실패", error instanceof Error ? error.message : "질문을 보내지 못했습니다.");
    } finally {
      setSending(false);
    }
  };

  const handleSelectConversation = async (conversation: MobileAiConversation) => {
    try {
      await selectAiConversation(conversation.id); setHistoryOpen(false);
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: false }));
    } catch (error) { Alert.alert("대화 열기 실패", error instanceof Error ? error.message : "대화를 불러오지 못했습니다."); }
  };

  const handleNewChat = () => {
    startNewAiConversation();
    setHistoryOpen(false);
    setDraft("");
  };

  const handleDeleteConversation = (conversation: MobileAiConversation) => {
    Alert.alert("대화 삭제", `"${conversation.title}" 대화를 삭제할까요?`, [
      { text: "취소", style: "cancel" },
      {
        text: "삭제",
        style: "destructive",
        onPress: async () => { try { await deleteAiConversationById(conversation.id); } catch (error) { Alert.alert("삭제 실패", error instanceof Error ? error.message : "대화를 삭제하지 못했습니다."); } }
      }
    ]);
  };

  return (
    <Screen padded={false}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={86} style={styles.root}>
        <View style={styles.header}>
          <Pressable style={styles.headerButton} onPress={() => setHistoryOpen(true)}>
            <Ionicons name="list-outline" size={23} color={colors.ink} />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.title} numberOfLines={1}>{activeAiConversation?.title || "Asso AI"}</Text>
            <Text style={styles.subtitle} numberOfLines={1}>{currentOrg?.name || "조직 자료 기반 답변"}</Text>
          </View>
          <Pressable style={styles.headerButton} onPress={handleNewChat}>
            <Ionicons name="create-outline" size={22} color={colors.ink} />
          </Pressable>
        </View>

        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.messages, !hasMessages && styles.emptyMessages]}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {!hasMessages ? (
            <View style={styles.emptyState}>
              <View style={styles.emptyLogo}>
                <Ionicons name="document-text-outline" size={28} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>조직 자료에 질문하기</Text>
              <Text style={styles.emptyDesc}>
                문서, 예산, 일정, 회의 기록을 바탕으로 답변합니다.
              </Text>
              <View style={styles.suggestionGrid}>
                {recommendedQuestions.map((question) => (
                  <Pressable key={question} style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]} onPress={() => handleSend(question)}>
                    <Text style={styles.suggestionText}>{question}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : (
            <>
              {aiMessages.map((message) => (
                <ChatBubble key={message.id} message={message} />
              ))}
              {sending ? (
                <View style={styles.thinkingRow}>
                  <View style={styles.thinkingBubble}>
                    <Text style={styles.thinkingText}>Asso AI가 답변을 작성 중입니다...</Text>
                  </View>
                </View>
              ) : null}
            </>
          )}
        </ScrollView>

        <View style={styles.composerWrap}>
          <View style={styles.composer}>
            <TextInput
              editable={!!session && !sending}
              multiline
              placeholder={session ? "메시지 보내기" : "로그인 후 사용할 수 있습니다"}
              placeholderTextColor={colors.subtle}
              value={draft}
              onChangeText={setDraft}
              style={styles.input}
            />
            <Pressable
              style={[styles.sendButton, (!draft.trim() || sending || !session) && styles.sendDisabled]}
              onPress={() => handleSend()}
              disabled={!draft.trim() || sending || !session}
            >
              <Ionicons name="arrow-up" size={22} color="#FFFFFF" />
            </Pressable>
          </View>
          <Text style={styles.footerText}>Asso AI는 조직 데이터 기반으로 답변합니다. 중요한 결정은 원문을 확인하세요.</Text>
        </View>
        {historyOpen ? (
          <View style={styles.historyLayer}>
            <View style={styles.historyPanel}>
              <View style={styles.historyHeader}>
                <View>
                  <Text style={styles.historyTitle}>대화</Text>
                  <Text style={styles.historySubtitle}>{aiConversations.length}개 저장됨</Text>
                </View>
                <Pressable style={styles.historyClose} onPress={() => setHistoryOpen(false)}>
                  <Ionicons name="close" size={22} color={colors.ink} />
                </Pressable>
              </View>
              <Pressable style={({ pressed }) => [styles.newChatButton, pressed && styles.pressed]} onPress={handleNewChat}>
                <Ionicons name="add" size={20} color={colors.ink} />
                <Text style={styles.newChatText}>새 대화</Text>
              </Pressable>
              <ScrollView style={styles.historyList} showsVerticalScrollIndicator={false}>
                {aiConversations.map((conversation) => (
                  <View key={conversation.id} style={[styles.historyItem, activeAiConversation?.id === conversation.id && styles.activeHistoryItem]}>
                    <Pressable style={styles.historyItemMain} onPress={() => handleSelectConversation(conversation)}>
                      <Text style={styles.historyItemTitle} numberOfLines={2}>{conversation.title || "새 대화"}</Text>
                      <Text style={styles.historyPreview} numberOfLines={1}>{conversation.preview || formatConversationTime(conversation.updatedAt)}</Text>
                    </Pressable>
                    <Pressable style={styles.deleteButton} onPress={() => handleDeleteConversation(conversation)}>
                      <Ionicons name="trash-outline" size={17} color={colors.subtle} />
                    </Pressable>
                  </View>
                ))}
                {aiConversations.length === 0 ? <Text style={styles.noHistory}>저장된 대화가 없습니다.</Text> : null}
              </ScrollView>
            </View>
            <Pressable style={styles.historyScrim} onPress={() => setHistoryOpen(false)} />
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </Screen>
  );
}

function formatConversationTime(value?: string) {
  if (!value) return "방금";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "방금";
  return `${date.getMonth() + 1}.${date.getDate()} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background
  },
  header: {
    minHeight: 64,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  headerButton: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  headerCenter: {
    flex: 1,
    alignItems: "center"
  },
  title: {
    maxWidth: 220,
    fontSize: 16,
    fontWeight: "600",
    color: colors.ink
  },
  subtitle: {
    marginTop: 2,
    maxWidth: 230,
    fontSize: 11,
    fontWeight: "500",
    color: colors.muted
  },
  messages: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 20
  },
  emptyMessages: {
    flexGrow: 1,
    justifyContent: "flex-start",
    paddingTop: 62,
  },
  emptyState: {
    alignItems: "flex-start"
  },
  emptyLogo: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "transparent",
    borderWidth: 0,
    borderColor: colors.line,
    alignItems: "flex-start",
    justifyContent: "center",
    ...shadow
  },
  emptyTitle: {
    marginTop: 18,
    fontSize: 25,
    fontWeight: "700",
    color: colors.ink,
    letterSpacing: -0.6,
  },
  emptyDesc: {
    marginTop: 8,
    maxWidth: 300,
    textAlign: "left",
    fontSize: 13,
    lineHeight: 21,
    fontWeight: "400",
    color: colors.muted
  },
  suggestionGrid: {
    width: "100%",
    marginTop: 28,
    flexDirection: "column",
    flexWrap: "wrap",
    gap: 0
  },
  suggestion: {
    width: "100%",
    minHeight: 58,
    borderRadius: 0,
    backgroundColor: colors.surface,
    borderWidth: 0,
    borderColor: colors.line,
    paddingHorizontal: 0,
    paddingVertical: 12,
    justifyContent: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  suggestionText: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "500",
    color: colors.ink
  },
  pressed: {
    opacity: 0.78
  },
  threadPill: {
    alignSelf: "flex-start",
    maxWidth: "86%",
    borderRadius: 0,
    backgroundColor: "transparent",
    paddingHorizontal: 0,
    paddingVertical: 7,
    marginBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 5
  },
  threadText: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.muted
  },
  thinkingRow: {
    flexDirection: "row",
    marginBottom: 12
  },
  thinkingBubble: {
    maxWidth: "82%",
    borderRadius: radius.lg,
    borderBottomLeftRadius: 6,
    backgroundColor: "transparent",
    borderWidth: 0,
    borderColor: colors.line,
    paddingHorizontal: 15,
    paddingVertical: 12
  },
  thinkingText: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "500",
    color: colors.muted
  },
  composerWrap: {
    paddingHorizontal: 14,
    paddingTop: 9,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.surface
  },
  composer: {
    minHeight: 54,
    maxHeight: 126,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 7,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8
  },
  input: {
    flex: 1,
    maxHeight: 104,
    paddingTop: 9,
    paddingBottom: 9,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "400",
    color: colors.ink
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 6,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center"
  },
  sendDisabled: {
    backgroundColor: colors.tab
  },
  footerText: {
    marginTop: 7,
    textAlign: "center",
    fontSize: 10,
    lineHeight: 14,
    fontWeight: "500",
    color: colors.subtle
  },
  historyLayer: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    flexDirection: "row"
  },
  historyPanel: {
    width: "86%",
    maxWidth: 330,
    backgroundColor: colors.surface,
    paddingTop: 14,
    paddingHorizontal: 12,
    paddingBottom: 14,
    borderRightWidth: 1,
    borderRightColor: colors.line
  },
  historyScrim: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.30)"
  },
  historyHeader: {
    minHeight: 52,
    paddingHorizontal: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  historyTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: colors.ink
  },
  historySubtitle: {
    marginTop: 3,
    fontSize: 12,
    fontWeight: "500",
    color: colors.muted
  },
  historyClose: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  newChatButton: {
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surfaceSoft,
    paddingHorizontal: 12,
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 9
  },
  newChatText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.ink
  },
  historyList: {
    marginTop: 12
  },
  historyItem: {
    minHeight: 66,
    borderRadius: 0,
    marginBottom: 0,
    backgroundColor: colors.surface,
    borderWidth: 0,
    borderColor: colors.line,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  activeHistoryItem: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.line
  },
  historyItemMain: {
    flex: 1,
    paddingLeft: 12,
    paddingVertical: 10
  },
  historyItemTitle: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: "600",
    color: colors.ink
  },
  historyPreview: {
    marginTop: 5,
    fontSize: 11,
    fontWeight: "500",
    color: colors.muted
  },
  deleteButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center"
  },
  noHistory: {
    paddingVertical: 30,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "500",
    color: colors.subtle
  }
});
