import { SlidingPanel } from "@/components/SlidingPanel";
import { Ionicons } from "@expo/vector-icons";
import { requireOptionalNativeModule } from "expo-modules-core";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Alert, Animated, Easing, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Screen } from "@/components/Screen";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TeamMessageBubble } from "@/components/TeamMessageBubble";
import { useAssoAI } from "@/context/AssoAIProvider";
import { colors, radius } from "@/constants/theme";
import { roleLabel } from "@/services/account";
import type { MobileMember } from "@/services/assoai";
import type { TeamMessage } from "@/types";

export default function TeamChatScreen() {
  const insets = useSafeAreaInsets();
  const { activeChatRoom, chatRooms, currentOrg, markActiveChatRoomRead, orgMembers, sendTeamDocument, sendTeamMessage, selectChatRoom, session, startDirectChat, startGroupChat, teamMessages } = useAssoAI();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [uploadDrafts, setUploadDrafts] = useState<TeamMessage[]>([]);
  const [attachmentPickerMode, setAttachmentPickerMode] = useState<"quick" | "photo" | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarVisible, setSidebarVisible] = useState(false);
  const sidebarProgress = useRef(new Animated.Value(0)).current;
  const scrollRef = useRef<ScrollView>(null);
  const [positionedRoom, setPositionedRoom] = useState<string | null>(null);
  const positionFrame = useRef<number | null>(null);
  const roomKey = activeChatRoom?.id || "empty";
  const uploadTimers = useRef<Record<string, ReturnType<typeof setInterval>>>({});
  const [memberPickerOpen, setMemberPickerOpen] = useState(false);
  const [startingDirect, setStartingDirect] = useState(false);
  const [pickerMode, setPickerMode] = useState<"DIRECT" | "GROUP">("GROUP");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [groupName, setGroupName] = useState("");
  const [memberQuery, setMemberQuery] = useState("");
  const [pickerError, setPickerError] = useState("");
  const startingRef = useRef(false);
  const openMemberPicker = (mode: "DIRECT" | "GROUP" = "GROUP") => {
    setSidebarOpen(false); setAttachmentPickerMode(null); setPickerMode(mode);
    setSelectedMembers([]); setGroupName(""); setMemberQuery(""); setPickerError(""); setMemberPickerOpen(true);
  };
  const directTargets = orgMembers.filter((member) => member.userId !== session?.user.id);
  const roomSections = useMemo(() => ({
    channels: chatRooms.filter((room) => room.roomType !== "DIRECT"),
    directs: chatRooms.filter((room) => room.roomType === "DIRECT")
  }), [chatRooms]);
  const activeRoomLabel = activeChatRoom?.roomType === "DIRECT" ? activeChatRoom.title : activeChatRoom ? `# ${activeChatRoom.title}` : "팀 채팅";
  const activeRoomMeta = activeChatRoom?.roomType === "DIRECT" ? "1:1 대화" : currentOrg?.name || "학생회 채널";
  const sidebarTranslateX = sidebarProgress.interpolate({ inputRange: [0, 1], outputRange: [-340, 0] });
  const sidebarScrimOpacity = sidebarProgress.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });
  // 저장된 메시지와 아직 전송 중인 첨부 항목을 함께 표시한다.
  const visibleMessages = useMemo(() => [...teamMessages, ...uploadDrafts], [teamMessages, uploadDrafts]);
  const groupedMessages = useMemo(() => groupTeamMessagesByDate(visibleMessages), [visibleMessages]);

  const scrollToLatestMessage = useCallback(() => {
    scrollRef.current?.scrollToEnd({ animated: false });
    if (positionFrame.current !== null) cancelAnimationFrame(positionFrame.current);
    positionFrame.current = requestAnimationFrame(() => { setPositionedRoom(roomKey); positionFrame.current = null; });
  }, [roomKey]);

  useEffect(() => {
    if (sidebarOpen) setSidebarVisible(true);
    Animated.timing(sidebarProgress, {
      toValue: sidebarOpen ? 1 : 0,
      duration: sidebarOpen ? 240 : 190,
      easing: sidebarOpen ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true
    }).start(({ finished }) => {
      if (finished && !sidebarOpen) setSidebarVisible(false);
    });
  }, [sidebarOpen, sidebarProgress]);

  useEffect(() => {
    scrollToLatestMessage();
    return () => { if (positionFrame.current !== null) { cancelAnimationFrame(positionFrame.current); positionFrame.current = null; } };
  }, [scrollToLatestMessage, visibleMessages.length]);

  useFocusEffect(useCallback(() => {
    void markActiveChatRoomRead();
  }, [activeChatRoom?.id, markActiveChatRoomRead, teamMessages.length]));

  useEffect(() => {
    setUploadDrafts([]);
    Object.values(uploadTimers.current).forEach(clearInterval);
    uploadTimers.current = {};
  }, [activeChatRoom?.id]);

  useEffect(() => () => {
    Object.values(uploadTimers.current).forEach(clearInterval);
    uploadTimers.current = {};
  }, []);

  const handleSend = async () => {
    if (!draft.trim()) return;
    const nextMessage = draft;
    setSending(true);
    try {
      await sendTeamMessage(nextMessage);
      setDraft("");
    } catch (error) {
      Alert.alert("메시지 전송 실패", error instanceof Error ? error.message : "메시지를 보내지 못했습니다.");
    } finally {
      setSending(false);
    }
  };

  const handleStartDirect = async (member: MobileMember) => {
    if (startingRef.current) return;
    startingRef.current = true; setStartingDirect(true); setPickerError("");
    try {
      await startDirectChat(member);
      setMemberPickerOpen(false);
    } catch (error) {
      setPickerError(error instanceof Error ? error.message : "대화방을 만들지 못했습니다.");
    } finally {
      startingRef.current = false; setStartingDirect(false);
    }
  };

  const handleStartGroup = async () => {
    if (startingRef.current) return;
    startingRef.current = true; setStartingDirect(true); setPickerError("");
    try { await startGroupChat(groupName, selectedMembers); setMemberPickerOpen(false); }
    catch (error) { setPickerError(error instanceof Error ? error.message : "채팅방을 만들지 못했습니다."); }
    finally { startingRef.current = false; setStartingDirect(false); }
  };

  const handleSelectRoom = async (roomId: string) => {
    try {
      await selectChatRoom(roomId);
      setSidebarOpen(false);
    } catch (error) {
      Alert.alert("채팅방 열기 실패", error instanceof Error ? error.message : "채팅방을 불러오지 못했습니다.");
    }
  };

  const handlePickDocument = async () => {
    if (!session) return;
    setAttachmentPickerMode(null);
    try {
      const DocumentPicker: typeof import("expo-document-picker") = require("expo-document-picker");
      const result = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      await uploadWithProgress({
        uri: asset.uri,
        name: asset.name || "첨부파일",
        mimeType: asset.mimeType,
        size: asset.size
      });
    } catch (error) {
      const message = error instanceof Error && /ExpoDocumentPicker|native module|Cannot find native/i.test(error.message) ? "문서 선택 모듈이 현재 앱에 포함되지 않았습니다. iOS 개발 앱을 다시 빌드한 뒤 사용해 주세요." : error instanceof Error ? error.message : "파일을 업로드하지 못했습니다.";
      Alert.alert("문서 업로드 실패", message);
    }
  };

  const handlePickPhoto = async () => {
    if (!session) return;
    setAttachmentPickerMode(null);
    if (!hasImagePickerNativeModule()) {
      Alert.alert("개발 빌드 업데이트 필요", "사진 보관함을 열려면 expo-image-picker가 포함된 iOS 개발 앱을 다시 빌드해야 합니다.");
      return;
    }
    try {
      const ImagePicker = await import("expo-image-picker");
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("사진 접근 권한 필요", "사진을 전송하려면 앨범 접근 권한을 허용해 주세요.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.9,
        allowsMultipleSelection: false
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const extension = (asset.fileName?.split(".").pop() || asset.uri.split(".").pop()?.split("?")[0] || "jpg").toLowerCase();
      await uploadWithProgress({
        uri: asset.uri,
        name: asset.fileName || `photo-${Date.now()}.${extension}`,
        mimeType: asset.mimeType || `image/${extension === "jpg" ? "jpeg" : extension}`,
        size: asset.fileSize
      });
    } catch (error) {
      const message = error instanceof Error && /ExponentImagePicker|native module|Cannot find native/i.test(error.message) ? "사진 선택 모듈이 현재 앱에 포함되지 않았습니다. iOS 개발 앱을 다시 빌드한 뒤 사용해 주세요." : error instanceof Error ? error.message : "사진을 업로드하지 못했습니다.";
      Alert.alert("사진 업로드 실패", message);
    }
  };

  const handleTakePhoto = async () => {
    if (!session) return;
    setAttachmentPickerMode(null);
    if (!hasImagePickerNativeModule()) {
      Alert.alert("개발 빌드 업데이트 필요", "사진 촬영을 사용하려면 expo-image-picker가 포함된 iOS 개발 앱을 다시 빌드해야 합니다.");
      return;
    }
    try {
      const ImagePicker = await import("expo-image-picker");
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("카메라 권한 필요", "사진을 촬영해 전송하려면 카메라 권한을 허용해 주세요.");
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.9
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const extension = (asset.fileName?.split(".").pop() || asset.uri.split(".").pop()?.split("?")[0] || "jpg").toLowerCase();
      await uploadWithProgress({
        uri: asset.uri,
        name: asset.fileName || `camera-${Date.now()}.${extension}`,
        mimeType: asset.mimeType || `image/${extension === "jpg" ? "jpeg" : extension}`,
        size: asset.fileSize
      });
    } catch (error) {
      const message = error instanceof Error && /ExponentImagePicker|native module|Cannot find native/i.test(error.message) ? "카메라 모듈이 현재 앱에 포함되지 않았습니다. iOS 개발 앱을 다시 빌드한 뒤 사용해 주세요." : error instanceof Error ? error.message : "사진을 촬영하지 못했습니다.";
      Alert.alert("사진 촬영 실패", message);
    }
  };

  const uploadWithProgress = async (file: { uri: string; name: string; mimeType?: string; size?: number }) => {
    const uploadId = `local-upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const createdAt = new Date();
    setUploadDrafts((items) => [...items, {
      id: uploadId,
      author: "나",
      role: "나",
      text: "",
      time: formatLocalShortTime(createdAt),
      createdAt: createdAt.toISOString(),
      mine: true,
      uploadStatus: "uploading",
      uploadProgress: 1,
      uploadFileName: file.name,
      uploadMimeType: file.mimeType,
      uploadLocalUri: file.mimeType?.startsWith("image/") ? file.uri : undefined,
      uploadSize: file.size
    }]);
    uploadTimers.current[uploadId] = setInterval(() => {
      setUploadDrafts((items) => items.map((item) => item.id === uploadId ? { ...item, uploadProgress: Math.min(95, (item.uploadProgress || 1) + 6) } : item));
    }, 420);

    try {
      await sendTeamDocument(file);
      clearInterval(uploadTimers.current[uploadId]);
      delete uploadTimers.current[uploadId];
      setUploadDrafts((items) => items.map((item) => item.id === uploadId ? { ...item, uploadProgress: 100 } : item));
      setTimeout(() => setUploadDrafts((items) => items.filter((item) => item.id !== uploadId)), 360);
    } catch (error) {
      clearInterval(uploadTimers.current[uploadId]);
      delete uploadTimers.current[uploadId];
      setUploadDrafts((items) => items.map((item) => item.id === uploadId ? { ...item, uploadStatus: "failed", uploadProgress: item.uploadProgress || 1 } : item));
      Alert.alert("첨부파일 전송 실패", error instanceof Error ? error.message : "첨부파일을 업로드하지 못했습니다.");
    }
  };

  return (
    <Screen padded={false}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={insets.top}>
      <View style={styles.root}>
        <View style={styles.topBar}>
          <Pressable style={styles.iconButton} onPress={() => setSidebarOpen(true)}> 
            <Ionicons name="menu-outline" size={24} color={colors.ink} />
          </Pressable>
          <View style={styles.titleWrap}>
            <Text style={styles.navTitle} numberOfLines={1}>{activeRoomLabel}</Text>
            <Text style={styles.navSubtitle} numberOfLines={1}>{activeRoomMeta}</Text>
          </View>
          <Pressable style={styles.iconButton} onPress={() => openMemberPicker()} accessibilityLabel="새 채팅방 열기">
            <Ionicons name="person-add-outline" size={21} color={colors.ink} />
          </Pressable>
        </View>

        <ScrollView ref={scrollRef} style={[styles.messages, positionedRoom !== roomKey && styles.positioningMessages]} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} onContentSizeChange={scrollToLatestMessage} onLayout={scrollToLatestMessage} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}>
          {groupedMessages.map((section) => (
            <View key={section.key}> 
              <View style={styles.dayDivider}>
                <Text style={styles.dayDividerText}>{section.label}</Text>
              </View>
              {section.messages.map((message) => (
                <TeamMessageBubble key={message.id} message={message} />
              ))}
            </View>
          ))}
          {visibleMessages.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Ionicons name="chatbubbles-outline" size={26} color={colors.ink} />
              </View>
              <Text style={styles.emptyTitle}>{session ? "대화를 시작해 보세요" : "로그인이 필요합니다"}</Text>
              <Text style={styles.emptyText}>{session ? "상단의 + 버튼으로 조직원을 선택해 1:1 또는 그룹 대화를 만들 수 있어요." : "로그인하면 웹에서 쓰던 팀 채팅방을 불러옵니다."}</Text>
            </View>
          ) : null}
        </ScrollView>

        {attachmentPickerMode ? (
          <View style={styles.attachmentPopupLayer}>
            <Pressable style={styles.attachmentPopupScrim} onPress={() => setAttachmentPickerMode(null)} />
            {attachmentPickerMode === "quick" ? (
              <View style={styles.quickAttachmentPopup}>
                <Pressable style={({ pressed }) => [styles.quickAttachmentButton, pressed && styles.pressed]} onPress={() => setAttachmentPickerMode("photo")}>
                  <View style={styles.quickAttachmentIcon}>
                    <Ionicons name="image-outline" size={24} color={colors.primary} />
                  </View>
                  <Text style={styles.quickAttachmentText}>사진</Text>
                </Pressable>
                <Pressable style={({ pressed }) => [styles.quickAttachmentButton, pressed && styles.pressed]} onPress={handlePickDocument}>
                  <View style={styles.quickAttachmentIcon}>
                    <Ionicons name="document-attach-outline" size={24} color={colors.primary} />
                  </View>
                  <Text style={styles.quickAttachmentText}>파일</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.photoAttachmentPopup}>
                <Pressable style={({ pressed }) => [styles.attachmentOption, pressed && styles.pressed]} onPress={handlePickPhoto}>
                  <View style={styles.attachmentIcon}>
                    <Ionicons name="images-outline" size={22} color={colors.primary} />
                  </View>
                  <View style={styles.attachmentCopy}>
                    <Text style={styles.attachmentTitle}>사진 보관함</Text>
                    <Text style={styles.attachmentDesc}>갤러리에서 사진 선택</Text>
                  </View>
                </Pressable>
                <Pressable style={({ pressed }) => [styles.attachmentOption, pressed && styles.pressed]} onPress={handleTakePhoto}>
                  <View style={styles.attachmentIcon}>
                    <Ionicons name="camera-outline" size={22} color={colors.primary} />
                  </View>
                  <View style={styles.attachmentCopy}>
                    <Text style={styles.attachmentTitle}>사진 촬영</Text>
                    <Text style={styles.attachmentDesc}>카메라로 바로 찍어 전송</Text>
                  </View>
                </Pressable>
                <Pressable style={({ pressed }) => [styles.attachmentOption, pressed && styles.pressed]} onPress={handlePickDocument}>
                  <View style={styles.attachmentIcon}>
                    <Ionicons name="folder-open-outline" size={22} color={colors.primary} />
                  </View>
                  <View style={styles.attachmentCopy}>
                    <Text style={styles.attachmentTitle}>파일 보관함</Text>
                    <Text style={styles.attachmentDesc}>이미지 파일 직접 선택</Text>
                  </View>
                </Pressable>
              </View>
            )}
          </View>
        ) : null}

        <View style={styles.inputBar}>
          <Pressable style={styles.attachButton} onPress={() => setAttachmentPickerMode((mode) => mode ? null : "quick")} disabled={!session}> 
            <Ionicons name="add" size={24} color={colors.primary} /> 
          </Pressable>
          <TextInput
            editable={!!session && !sending}
            placeholder={session ? "메시지를 입력하세요" : "로그인이 필요합니다"}
            placeholderTextColor={colors.subtle}
            value={draft}
            onChangeText={setDraft}
            style={styles.input}
          />
          <Pressable style={[styles.send, (sending || !draft.trim()) && styles.disabledSend]} onPress={handleSend} disabled={!session || sending || !draft.trim()}> 
            <Ionicons name="send" size={17} color="#FFFFFF" />
          </Pressable>
        </View>

        {sidebarVisible ? (
          <View style={styles.sidebarLayer}> 
            <Animated.View style={[styles.sidebarScrimWrap, { opacity: sidebarScrimOpacity }]}> 
              <Pressable style={styles.sidebarScrim} onPress={() => setSidebarOpen(false)} />
            </Animated.View>
            <Animated.View style={[styles.sidebarPanel, { transform: [{ translateX: sidebarTranslateX }] }]}>
              <View style={styles.sidebarHeader}>
                <View style={styles.workspaceMark}>
                  <Text style={styles.workspaceMarkText}>{(currentOrg?.name || "학").slice(0, 1)}</Text>
                </View>
                <View style={styles.workspaceCopy}>
                  <Text style={styles.workspaceLabel}>조직</Text>
                  <Text style={styles.workspaceName} numberOfLines={1}>{currentOrg?.name || "학생회"}</Text>
                </View>
                <Pressable style={styles.sidebarClose} onPress={() => setSidebarOpen(false)}>
                  <Ionicons name="close" size={21} color={colors.ink} />
                </Pressable>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sidebarContent}>
                <Pressable style={styles.sidebarNewRoom} onPress={() => openMemberPicker("GROUP")}><Ionicons name="add" size={18} color={colors.primary} /><Text style={styles.sidebarNewRoomText}>새 그룹 채팅방</Text></Pressable>
                <View style={styles.sidebarSection}>
                  <View style={styles.sidebarSectionHeader}>
                    <Text style={styles.sidebarSectionTitle}>채널</Text>
                    <Text style={styles.sidebarCount}>{roomSections.channels.length}</Text>
                  </View>
                  {roomSections.channels.map((room) => (
                    <Pressable key={room.id} style={[styles.sidebarRoom, activeChatRoom?.id === room.id && styles.activeSidebarRoom]} onPress={() => handleSelectRoom(room.id)}>
                      <View style={[styles.sidebarRoomIcon, activeChatRoom?.id === room.id && styles.activeSidebarRoomIcon]}>
                        <Text style={[styles.sidebarRoomIconText, activeChatRoom?.id === room.id && styles.activeSidebarRoomIconText]}>#</Text>
                      </View>
                      <View style={styles.sidebarRoomCopy}>
                        <Text style={[styles.sidebarRoomTitle, activeChatRoom?.id === room.id && styles.activeSidebarRoomTitle]} numberOfLines={1}>{room.title}</Text>
                        <Text style={styles.sidebarRoomMeta} numberOfLines={1}>단체 대화</Text>
                      </View>
                      <UnreadBadge count={room.unreadCount || 0} /> 
                    </Pressable>
                  ))}
                </View>
                <View style={styles.sidebarSection}>
                  <View style={styles.sidebarSectionHeader}>
                    <Text style={styles.sidebarSectionTitle}>1:1 대화</Text>
                    <Text style={styles.sidebarCount}>{roomSections.directs.length}</Text>
                  </View>
                  {roomSections.directs.map((room) => (
                    <Pressable key={room.id} style={[styles.sidebarRoom, activeChatRoom?.id === room.id && styles.activeSidebarRoom]} onPress={() => handleSelectRoom(room.id)}>
                      <View style={styles.directAvatar}>
                        <Text style={styles.directAvatarText}>{room.title.slice(0, 1)}</Text>
                        <View style={styles.directStatus} />
                      </View>
                      <View style={styles.sidebarRoomCopy}>
                        <Text style={[styles.sidebarRoomTitle, activeChatRoom?.id === room.id && styles.activeSidebarRoomTitle]} numberOfLines={1}>{room.title}</Text>
                        <Text style={styles.sidebarRoomMeta} numberOfLines={1}>1:1 대화</Text>
                      </View>
                      <UnreadBadge count={room.unreadCount || 0} /> 
                    </Pressable>
                  ))}
                  <Pressable style={styles.sidebarNewRoom} onPress={() => openMemberPicker("DIRECT")}>
                    <Ionicons name="add" size={18} color={colors.primary} />
                    <Text style={styles.sidebarNewRoomText}>새 1:1 대화</Text>
                  </Pressable>
                </View>
              </ScrollView>
            </Animated.View>
          </View>
        ) : null}

        <Modal visible={memberPickerOpen} transparent animationType="none" onRequestClose={() => { if (!startingDirect) setMemberPickerOpen(false); }}>
          <KeyboardAvoidingView style={styles.pickerLayer} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <Pressable style={styles.pickerScrim} disabled={startingDirect} onPress={() => setMemberPickerOpen(false)} />
            <SlidingPanel visible={memberPickerOpen} style={styles.pickerPanel}>
              <View style={styles.pickerHandle} />
              <View style={styles.pickerHeader}>
                <Text style={styles.pickerTitle}>채팅방 열기</Text>
                <Pressable accessibilityLabel="채팅방 선택 닫기" style={styles.pickerClose} disabled={startingDirect} onPress={() => setMemberPickerOpen(false)}><Ionicons name="close" size={22} color={colors.ink} /></Pressable>
              </View>
              <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
                {(["GROUP", "DIRECT"] as const).map((mode) => <Pressable accessibilityRole="tab" accessibilityState={{ selected: pickerMode === mode }} key={mode} disabled={startingDirect} onPress={() => { setPickerMode(mode); setPickerError(""); }} style={{ flex: 1, padding: 12, backgroundColor: pickerMode === mode ? colors.primarySoft : colors.surfaceSoft, borderRadius: 8 }}><Text style={{ color: pickerMode === mode ? colors.primary : colors.muted, textAlign: "center", fontWeight: "700" }}>{mode === "GROUP" ? "그룹 채팅" : "1:1 대화"}</Text></Pressable>)}
              </View>
              {pickerMode === "GROUP" ? <TextInput accessibilityLabel="채팅방 이름" placeholder="채팅방 이름" value={groupName} onChangeText={setGroupName} maxLength={80} editable={!startingDirect} style={styles.pickerInput} /> : null}
              <TextInput accessibilityLabel="조직원 검색" placeholder="이름으로 조직원 검색" value={memberQuery} onChangeText={setMemberQuery} style={styles.pickerInput} />
              <Text style={styles.pickerSubtitle}>{pickerMode === "GROUP" ? `선택 ${selectedMembers.length}명 · 나는 자동으로 참여합니다` : "대화할 조직원을 선택해주세요"}</Text>
              {pickerError ? <Text accessibilityLiveRegion="polite" style={{ color: colors.coral, paddingVertical: 10 }}>{pickerError}</Text> : null}
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.memberList}>
                {directTargets.filter((member) => member.displayName.toLocaleLowerCase().includes(memberQuery.trim().toLocaleLowerCase())).map((member) => <Pressable key={member.userId} accessibilityRole={pickerMode === "GROUP" ? "checkbox" : "button"} accessibilityState={{ checked: selectedMembers.includes(member.userId) }} disabled={startingDirect} style={styles.memberRow} onPress={() => pickerMode === "DIRECT" ? handleStartDirect(member) : setSelectedMembers((items) => items.includes(member.userId) ? items.filter((id) => id !== member.userId) : [...items, member.userId])}>
                  <View style={styles.memberAvatar}><Text style={styles.memberAvatarText}>{member.displayName.slice(0, 1)}</Text></View>
                  <View style={styles.memberCopy}><Text style={styles.memberName}>{member.displayName}</Text><Text style={styles.memberRole}>{roleLabel(member.role)}</Text></View>
                  <Ionicons name={pickerMode === "DIRECT" ? "chatbubble-ellipses-outline" : selectedMembers.includes(member.userId) ? "checkbox" : "square-outline"} size={23} color={colors.primary} />
                </Pressable>)}
                {directTargets.length === 0 ? <Text style={styles.emptyText}>대화할 다른 조직원이 없습니다.</Text> : !directTargets.some((member) => member.displayName.toLocaleLowerCase().includes(memberQuery.trim().toLocaleLowerCase())) ? <Text style={styles.emptyText}>검색 결과가 없습니다.</Text> : null}
              </ScrollView>
              {pickerMode === "GROUP" ? <Pressable accessibilityRole="button" disabled={startingDirect || !groupName.trim() || !selectedMembers.length} style={[styles.createGroupButton, (startingDirect || !groupName.trim() || !selectedMembers.length) && { opacity: 0.5 }]} onPress={handleStartGroup}>{startingDirect ? <ActivityIndicator color="white" /> : <Text style={{ color: "white", fontWeight: "700" }}>{selectedMembers.length + 1}명으로 채팅방 만들기</Text>}</Pressable> : startingDirect ? <ActivityIndicator color={colors.primary} /> : null}
            </SlidingPanel>
          </KeyboardAvoidingView>
        </Modal>
      </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function hasImagePickerNativeModule() {
  return !!requireOptionalNativeModule("ExponentImagePicker");
}

function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <View style={styles.unreadBadge}> 
      <Text style={styles.unreadBadgeText}>{count > 99 ? "99+" : count}</Text>
    </View>
  );
}

// 메시지를 기기 시간대 기준 날짜로 묶는다.
function groupTeamMessagesByDate(messages: TeamMessage[]) {
  const sections: Array<{ key: string; label: string; messages: TeamMessage[] }> = [];
  messages.forEach((message) => {
    const date = parseMessageDate(message.createdAt);
    const key = date ? toLocalDateKey(date) : "unknown";
    const label = date ? formatMessageDateLabel(date) : "날짜 없음";
    const lastSection = sections[sections.length - 1];
    if (lastSection?.key === key) {
      lastSection.messages.push(message);
      return;
    }
    sections.push({ key, label, messages: [message] });
  });
  return sections;
}

function parseMessageDate(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toLocalDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatLocalShortTime(date: Date) {
  return date.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function formatMessageDateLabel(date: Date) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const key = toLocalDateKey(date);
  if (key === toLocalDateKey(today)) return "오늘";
  if (key === toLocalDateKey(yesterday)) return "어제";
  return date.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "short" });
}

const styles = StyleSheet.create({
  messages: { flex: 1, minHeight: 0 },
  positioningMessages: { opacity: 0 },
  root: {
    flex: 1,
    backgroundColor: colors.surface
  },
  topBar: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.line
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  titleWrap: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 6
  },
  navTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.ink
  },
  navSubtitle: {
    marginTop: 3,
    fontSize: 11,
    fontWeight: "400",
    color: colors.subtle
  },
  roomRail: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10
  },
  workspaceCard: {
    minHeight: 58,
    borderRadius: 0,
    backgroundColor: colors.surface,
    borderWidth: 0,
    borderColor: colors.line,
    paddingHorizontal: 13,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  workspaceMark: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  workspaceMarkText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.primary
  },
  workspaceCopy: {
    flex: 1
  },
  workspaceLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: colors.subtle,
    letterSpacing: 0
  },
  workspaceName: {
    marginTop: 3,
    fontSize: 14,
    fontWeight: "600",
    color: colors.ink
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 92
  },
  rooms: {
    gap: 8
  },
  roomChip: {
    maxWidth: 150,
    height: 36,
    borderRadius: 5,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  activeRoomChip: {
    backgroundColor: colors.primary,
    borderColor: colors.primary
  },
  directChip: {
    backgroundColor: colors.surface,
    borderColor: colors.line
  },
  activeDirectChip: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary
  },
  roomChipIcon: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.muted
  },
  roomChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted
  },
  directDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.mint
  },
  newRoomChip: {
    width: 36,
    height: 36,
    borderRadius: 5,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center"
  },
  pressed: {
    opacity: 0.78
  },
  activeRoomChipText: {
    color: "#FFFFFF"
  },
  activeDirectChipText: {
    color: colors.primary
  },
  dayDivider: {
    alignSelf: "center",
    borderRadius: 0,
    backgroundColor: "transparent",
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginBottom: 14
  },
  dayDividerText: {
    fontSize: 11,
    fontWeight: "400",
    color: colors.muted
  },
  emptyCard: {
    marginTop: 78,
    alignItems: "center",
    paddingHorizontal: 24
  },
  emptyIcon: {
    width: 58,
    height: 58,
    borderRadius: 0,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.ink
  },
  emptyText: {
    marginTop: 7,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
    color: colors.muted
  },
  attachmentPopupLayer: {
    ...StyleSheet.absoluteFill,
    justifyContent: "flex-end",
    alignItems: "flex-start",
    paddingLeft: 18,
    paddingRight: 18,
    paddingBottom: 78,
    zIndex: 18
  },
  attachmentPopupScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "transparent"
  },
  quickAttachmentPopup: {
    width: 142,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 10,
    flexDirection: "row",
    gap: 8,
    shadowColor: "#0F172A",
    shadowOpacity: 0.13,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8
  },
  quickAttachmentButton: {
    flex: 1,
    minHeight: 70,
    borderRadius: 8,
    backgroundColor: colors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center",
    gap: 6
  },
  quickAttachmentIcon: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  quickAttachmentText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.ink
  },
  photoAttachmentPopup: {
    width: 270,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 10,
    shadowColor: "#0F172A",
    shadowOpacity: 0.13,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8
  },
  inputBar: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: 12,
    minHeight: 58,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    zIndex: 19
  },
  attachButton: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  input: {
    flex: 1,
    fontSize: 14,
    fontWeight: "500",
    color: colors.ink
  },
  send: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center"
  },
  disabledSend: {
    opacity: 0.45
  },
  sidebarLayer: {
    ...StyleSheet.absoluteFill,
    flexDirection: "row",
    zIndex: 20
  },
  sidebarScrimWrap: {
    ...StyleSheet.absoluteFill
  },
  sidebarScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(15,23,42,0.34)"
  },
  sidebarPanel: {
    position: "absolute", left: 0, top: 0, bottom: 0,
    width: "82%",
    maxWidth: 330,
    height: "100%",
    backgroundColor: colors.surface,
    borderTopRightRadius: 28,
    borderBottomRightRadius: 28,
    overflow: "hidden"
  },
  sidebarHeader: {
    minHeight: 88,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 11
  },
  sidebarClose: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  sidebarContent: {
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 32
  },
  sidebarSection: {
    marginBottom: 22
  },
  sidebarSectionHeader: {
    height: 32,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4
  },
  sidebarSectionTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted
  },
  sidebarCount: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.subtle
  },
  sidebarRoom: {
    minHeight: 58,
    borderRadius: 5,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 11
  },
  activeSidebarRoom: {
    backgroundColor: colors.primarySoft
  },
  sidebarRoomIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center"
  },
  activeSidebarRoomIcon: {
    backgroundColor: colors.primary
  },
  sidebarRoomIconText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.muted
  },
  activeSidebarRoomIconText: {
    color: "#FFFFFF"
  },
  sidebarRoomCopy: {
    flex: 1,
    minWidth: 0
  },
  sidebarRoomTitle: {
    fontSize: 15,
    fontWeight: "500",
    color: colors.ink
  },
  activeSidebarRoomTitle: {
    color: colors.primary,
    fontWeight: "600",
  },
  sidebarRoomMeta: {
    marginTop: 3,
    fontSize: 11,
    fontWeight: "500",
    color: colors.subtle
  },
  unreadBadge: {
    minWidth: 21,
    height: 21,
    borderRadius: 11,
    backgroundColor: "#EF4444",
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center"
  },
  unreadBadgeText: {
    fontSize: 10,
    fontWeight: "600",
    color: "#FFFFFF"
  },
  directAvatar: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: colors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center"
  },
  directAvatarText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.primary
  },
  directStatus: {
    position: "absolute",
    right: -1,
    bottom: -1,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.mint,
    borderWidth: 2,
    borderColor: colors.surface
  },
  sidebarNewRoom: {
    minHeight: 50,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    marginTop: 8,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  sidebarNewRoomText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.primary
  },
  pickerInput: { minHeight: 44, paddingHorizontal: 12, marginBottom: 10, backgroundColor: colors.surfaceSoft, borderRadius: 8, color: colors.ink },
  createGroupButton: { minHeight: 48, marginTop: 12, backgroundColor: colors.primary, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  pickerLayer: {
    ...StyleSheet.absoluteFill,
    flex: 1,
    justifyContent: "flex-end"
  },
  pickerScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(15,23,42,0.28)"
  },
  pickerPanel: {
    height: "78%",
    maxHeight: 700,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 18
  },
  pickerHandle: {
    alignSelf: "center",
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
    marginBottom: 14
  },
  pickerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10
  },
  pickerTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: colors.ink
  },
  pickerSubtitle: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: "500",
    color: colors.muted
  },
  pickerClose: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  attachmentOption: {
    minHeight: 68,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSoft,
    paddingHorizontal: 14,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  attachmentIcon: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  attachmentCopy: {
    flex: 1,
    minWidth: 0
  },
  attachmentTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.ink
  },
  attachmentDesc: {
    marginTop: 3,
    fontSize: 12,
    fontWeight: "500",
    color: colors.muted
  },
  memberList: {
    marginTop: 4
  },
  memberRow: {
    minHeight: 64,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSoft,
    paddingHorizontal: 13,
    marginBottom: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 11
  },
  memberAvatar: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center"
  },
  memberAvatarText: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.primary
  },
  memberCopy: {
    flex: 1
  },
  memberName: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.ink
  },
  memberRole: {
    marginTop: 3,
    fontSize: 11,
    fontWeight: "500",
    color: colors.muted
  }
});
