import type { Session } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import { completeOAuthRedirect, getMobileAuthRedirectTo } from "@/lib/authRedirect";
import { supabase, startMobileSessionRefresh } from "@/lib/supabase";
import { buildBudgetContext } from "@/lib/budgetContext";
import { askAssoAssistant } from "@/services/ai";
import {
  createAiConversation,
  createOrLoadDirectChatRoom,
  createGroupChatRoom,
  createCalendarEvent,
  deleteAiConversation,
  deleteCalendarEvent,
  loadAiConversations,
  loadAiMessages,
  loadBudgetTransactions,
  loadCurrentOrg,
  loadEvents,
  loadInboxFiles,
  loadMobileProfile,
  loadOrgMembers,
  loadRelevantDocumentContext,
  loadRecentExpenses,
  loadTeamChatRooms,
  loadTeamMessages,
  markTeamChatRoomRead,
  sendTeamChatDocument,
  sendAiChatMessage,
  sendTeamChatMessage,
  type MobileChatDocumentInput,
  updateAiConversationTitle,
  type MobileAiConversation,
  type MobileChatRoom,
  type MobileMember,
  type MobileOrg,
  type MobileProfile
} from "@/services/assoai";
import type { CalendarEvent, ChatMessage, Expense, FileItem, FinancialTransaction, TeamMessage } from "@/types";

WebBrowser.maybeCompleteAuthSession();

type AssoAIContextValue = {
  session: Session | null;
  profile: MobileProfile | null;
  currentOrg: MobileOrg | null;
  files: FileItem[];
  expenses: Expense[];
  budgetTransactions: FinancialTransaction[];
  events: CalendarEvent[];
  chatRooms: MobileChatRoom[];
  orgMembers: MobileMember[];
  activeChatRoom: MobileChatRoom | null;
  teamMessages: TeamMessage[];
  totalUnreadChatMessages: number;
  aiConversations: MobileAiConversation[];
  activeAiConversation: MobileAiConversation | null;
  aiMessages: ChatMessage[];
  loading: boolean;
  error: string | null;
  authRedirectTo: string;
  canUseGoogleOAuth: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string) => Promise<{ needsEmailConfirmation: boolean }>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  selectChatRoom: (roomId: string) => Promise<void>;
  markActiveChatRoomRead: () => Promise<void>;
  startDirectChat: (member: MobileMember) => Promise<void>;
  startGroupChat: (title: string, memberIds: string[]) => Promise<void>;
  sendTeamMessage: (content: string) => Promise<void>;
  sendTeamDocument: (file: MobileChatDocumentInput) => Promise<void>;
  sendAiMessage: (content: string) => Promise<void>;
  selectAiConversation: (conversationId: string) => Promise<void>;
  startNewAiConversation: () => void;
  deleteAiConversationById: (conversationId: string) => Promise<void>;
  addCalendarEvent: (input: { name: string; eventType: string; startDate: string; endDate?: string }) => Promise<void>;
  deleteCalendarEventById: (eventId: string) => Promise<void>;
};

const AssoAIContext = createContext<AssoAIContextValue | null>(null);

export function AssoAIProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<MobileProfile | null>(null);
  const [currentOrg, setCurrentOrg] = useState<MobileOrg | null>(null);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [budgetTransactions, setBudgetTransactions] = useState<FinancialTransaction[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [chatRooms, setChatRooms] = useState<MobileChatRoom[]>([]);
  const [orgMembers, setOrgMembers] = useState<MobileMember[]>([]);
  const [activeChatRoom, setActiveChatRoom] = useState<MobileChatRoom | null>(null);
  const [teamMessages, setTeamMessages] = useState<TeamMessage[]>([]);
  const [chatReadAtByRoom, setChatReadAtByRoom] = useState<Record<string, string>>({});
  const activeChatRoomRef = useRef<MobileChatRoom | null>(null);
  const chatReadAtByRoomRef = useRef<Record<string, string>>({});
  const [aiConversations, setAiConversations] = useState<MobileAiConversation[]>([]);
  const [activeAiConversation, setActiveAiConversation] = useState<MobileAiConversation | null>(null);
  const [aiMessages, setAiMessages] = useState<ChatMessage[]>([]);
  const chatViewVersion = useRef(0);
  const aiViewVersion = useRef(0);
  const refreshVersion = useRef(0);
  const displayedOrgId = useRef<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const authRedirectTo = useMemo(() => getMobileAuthRedirectTo(), []);
  const canUseGoogleOAuth = Platform.OS === "web" || Constants.appOwnership !== "expo";

  useEffect(() => {
    activeChatRoomRef.current = activeChatRoom;
  }, [activeChatRoom]);


  // 세션과 현재 조직을 확인한 뒤 홈과 공용 화면의 데이터를 갱신한다.
  const refresh = useCallback(async () => {
    const version = ++refreshVersion.current;
    displayedOrgId.current = null;
    chatViewVersion.current++; aiViewVersion.current++;
    activeChatRoomRef.current = null;
    setLoading(true);
    setError(null);

    let currentSession: Session | null;
    try {
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (version !== refreshVersion.current) return;
      currentSession = data.session; setSession(currentSession);
    } catch (sessionError) {
      if (version === refreshVersion.current) { setError(sessionError instanceof Error ? sessionError.message : "로그인 상태를 확인하지 못했습니다."); setLoading(false); }
      return;
    }

    if (!currentSession?.user) {
      setProfile(null);
      setCurrentOrg(null);
      setFiles([]);
      setExpenses([]);
      setBudgetTransactions([]);
      setEvents([]);
      setChatRooms([]);
      setOrgMembers([]);
      setActiveChatRoom(null);
      setTeamMessages([]);
      chatReadAtByRoomRef.current = {};
      setChatReadAtByRoom({});
      setAiConversations([]);
      setActiveAiConversation(null);
      setAiMessages([]);
      setLoading(false);
      return;
    }

    try {
      const user = currentSession.user;
      const fallbackDisplayName = user.user_metadata?.display_name
        || user.user_metadata?.full_name
        || user.user_metadata?.name
        || user.email?.split("@")[0]
        || "사용자";
      const [nextProfile, nextOrg] = await Promise.all([
        loadMobileProfile(user.id, fallbackDisplayName),
        loadCurrentOrg(user.id)
      ]);

      if (version !== refreshVersion.current) return;
      displayedOrgId.current = nextOrg?.id || null;
      // 조직 전환 시 이전 조직의 화면 데이터를 비운다.
      setFiles([]); setExpenses([]); setBudgetTransactions([]); setEvents([]);
      setChatRooms([]); setOrgMembers([]); setActiveChatRoom(null); setTeamMessages([]);
      chatReadAtByRoomRef.current = {}; setChatReadAtByRoom({});
      setAiConversations([]); setActiveAiConversation(null); setAiMessages([]);
      setProfile(nextProfile);
      setCurrentOrg(nextOrg);

      if (!nextOrg) {
        setError(null);
        setLoading(false);
        return;
      }

      const results = await Promise.allSettled([
        loadInboxFiles(nextOrg.id),
        loadRecentExpenses(nextOrg.id),
        loadBudgetTransactions(nextOrg.id),
        loadEvents(nextOrg.id),
        loadOrgMembers(nextOrg.id),
        loadAiConversations(nextOrg.id, user.id)
      ]);

      if (version !== refreshVersion.current) return;
      const loadErrors: string[] = [];
      function available<T>(result: PromiseSettledResult<T>, fallback: T, label: string): T {
        if (result.status === "fulfilled") return result.value;
        loadErrors.push(`${label}: ${result.reason?.message || "불러오기 실패"}`); return fallback;
      }
      const nextFiles = available(results[0], [], "문서");
      const nextExpenses = available(results[1], [], "최근 지출");
      const nextBudgetTransactions = available(results[2], [], "예산 원장");
      const nextEvents = available(results[3], [], "일정");
      const nextMembers = available(results[4], [], "조직원");
      const nextAiConversations = available(results[5], [], "AI 대화 목록");
      setFiles(nextFiles);
      setExpenses(nextExpenses);
      setBudgetTransactions(nextBudgetTransactions);
      setEvents(nextEvents);
      setOrgMembers(nextMembers);
      setAiConversations(nextAiConversations);

      try {
        const storedReadState = await loadChatReadState(nextOrg.id, user.id);
        const nextRooms = await loadTeamChatRooms(nextOrg.id, user.id, storedReadState);
        if (version !== refreshVersion.current) return;
        const nextReadState = Object.fromEntries(nextRooms.filter((room) => room.lastReadAt).map((room) => [room.id, room.lastReadAt!]));
        chatReadAtByRoomRef.current = nextReadState;
        setChatReadAtByRoom(nextReadState);
        const firstRoom = nextRooms[0] || null;
        setChatRooms(nextRooms);
        activeChatRoomRef.current = firstRoom;
        setActiveChatRoom(firstRoom);
        if (firstRoom) {
          const messages = await loadTeamMessages(firstRoom.id, nextOrg.id, user.id);
          if (version !== refreshVersion.current) return;
          setTeamMessages(messages);
        } else {
          setTeamMessages([]);
        }
      } catch (chatError) {
        if (version !== refreshVersion.current) return;
        setChatRooms([]);
        setActiveChatRoom(null);
        setTeamMessages([]);
        chatReadAtByRoomRef.current = {};
        setChatReadAtByRoom({});
        loadErrors.push(chatError instanceof Error ? `팀 채팅: ${chatError.message}` : "팀 채팅 불러오기 실패");
      }

      const firstConversation = nextAiConversations[0] || null;
      setActiveAiConversation(firstConversation);
      if (firstConversation) {
        try {
          const messages = await loadAiMessages(firstConversation.id);
          if (version !== refreshVersion.current) return;
          setAiMessages(messages);
        } catch (messageError) {
          loadErrors.push(messageError instanceof Error ? `AI 메시지: ${messageError.message}` : "AI 메시지 불러오기 실패");
        }
      } else {
        setAiMessages([]);
      }
      if (version === refreshVersion.current && loadErrors.length) setError(loadErrors.join("\n"));
    } catch (nextError) {
      if (version !== refreshVersion.current) return;
      setError(nextError instanceof Error ? nextError.message : "데이터를 불러오지 못했습니다.");
    } finally {
      if (version === refreshVersion.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let pendingRefresh: ReturnType<typeof setTimeout> | undefined;
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      // 토큰 갱신 시 세션만 교체해 현재 대화를 유지한다.
      if (event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") return;
      // 인증 콜백이 끝난 다음 데이터를 다시 읽는다.
      clearTimeout(pendingRefresh);
      pendingRefresh = setTimeout(() => { void refresh(); }, 0);
    });
    const stopSessionRefresh = startMobileSessionRefresh();
    void refresh();
    return () => { clearTimeout(pendingRefresh); data.subscription.unsubscribe(); stopSessionRefresh(); };
  }, [refresh]);

  useEffect(() => {
    const subscription = Linking.addEventListener("url", async ({ url }) => {
      if (!url.includes("auth/callback")) return;
      try {
        setLoading(true);
        setError(null);
        await completeOAuthRedirect(url);
        await refresh();
      } catch (nextError) {
        setError(nextError instanceof Error ? nextError.message : "Google 로그인 처리에 실패했습니다.");
        setLoading(false);
      }
    });

    return () => subscription.remove();
  }, [refresh]);

  const signIn = useCallback(async (email: string, password: string) => {
    setError(null);
    await supabase.auth.signOut();
    setSession(null);
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) throw signInError;
    if (!data.session?.user) throw new Error("로그인 세션을 만들지 못했습니다.");
    await refresh();
  }, [refresh]);

  const signUp = useCallback(async (email: string, password: string, displayName: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    const name = displayName.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) throw new Error("올바른 이메일을 입력해주세요.");
    if (name.length < 2 || name.length > 30) throw new Error("이름은 2~30자로 입력해주세요.");
    if (password.length < 6) throw new Error("비밀번호는 6자 이상 입력해주세요.");
    setError(null);
    const { data, error: signupError } = await supabase.auth.signUp({
      email: normalizedEmail, password,
      options: { data: { display_name: name }, ...(Platform.OS === "web" ? { emailRedirectTo: authRedirectTo } : {}) }
    });
    if (signupError) throw signupError;
    if (!data.user) throw new Error("회원가입을 완료하지 못했습니다. 다시 시도해주세요.");
    if (data.user.identities?.length === 0) throw new Error("이미 가입된 이메일입니다. 로그인하거나 비밀번호를 설정해주세요.");
    if (data.session) await refresh();
    return { needsEmailConfirmation: !data.session };
  }, [authRedirectTo, refresh]);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    const redirectTo = authRedirectTo;

    if (!canUseGoogleOAuth) {
      throw new Error("Expo Go에서는 Google 로그인 복귀가 불안정합니다. 지금은 모바일 비밀번호 로그인으로 확인하고, development build에서 Google 로그인을 사용해주세요.");
    }

    if (Platform.OS === "web") {
      const { error: redirectError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account"
          }
        }
      });
      if (redirectError) throw redirectError;
      return;
    }

    const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: {
          prompt: "select_account"
        }
      }
    });

    if (oauthError) throw oauthError;
    if (!data.url) throw new Error("Google 로그인 URL을 만들지 못했습니다.");

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type !== "success") return;

    await completeOAuthRedirect(result.url);
    await refresh();
  }, [authRedirectTo, canUseGoogleOAuth, refresh]);

  const signOut = useCallback(async () => {
    const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
    if (signOutError) throw signOutError;
    await refresh();
  }, [refresh]);

  const markChatRoomRead = useCallback(async (roomId: string, readAt = new Date().toISOString()) => {
    if (!currentOrg || !session?.user) return;
    const current = chatReadAtByRoomRef.current;
    const prevTime = current[roomId] ? Date.parse(current[roomId]) : 0;
    const nextTime = Date.parse(readAt);
    if (!Number.isFinite(nextTime)) return;
    setChatRooms((items) => items.map((room) => room.id === roomId ? { ...room, unreadCount: 0 } : room));
    if (Number.isFinite(prevTime) && prevTime >= nextTime) return;
    const nextReadState = { ...current, [roomId]: readAt };
    chatReadAtByRoomRef.current = nextReadState;
    setChatReadAtByRoom(nextReadState);
    await saveChatReadState(currentOrg.id, session.user.id, nextReadState);
    try {
      await markTeamChatRoomRead(currentOrg.id, roomId);
    } catch (readError) {
      console.warn("채팅 읽음 서버 동기화 실패 (기기에는 저장됨):", readError);
    }
  }, [currentOrg, session?.user]);

  // 채팅방과 메시지의 최신 상태를 가져온다.
  const refreshTeamChatSnapshot = useCallback(async () => {
    if (!currentOrg || !session?.user) return;
    const version = refreshVersion.current;
    if (displayedOrgId.current !== currentOrg.id) return;
    const activeRoom = activeChatRoomRef.current;
    const nextRooms = await loadTeamChatRooms(currentOrg.id, session.user.id, chatReadAtByRoomRef.current);
    if (version !== refreshVersion.current || displayedOrgId.current !== currentOrg.id) return;
    setChatRooms(nextRooms);
    if (!activeRoom || activeChatRoomRef.current?.id !== activeRoom.id) return;
    const messages = await loadTeamMessages(activeRoom.id, currentOrg.id, session.user.id);
    if (version !== refreshVersion.current || displayedOrgId.current !== currentOrg.id || activeChatRoomRef.current?.id !== activeRoom.id) return;
    setTeamMessages(messages);
  }, [currentOrg, session?.user]);

  const markActiveChatRoomRead = useCallback(async () => {
    const room = activeChatRoomRef.current;
    if (!room) return;
    await markChatRoomRead(room.id, getLatestMessageCreatedAt(teamMessages) || room.lastMessageAt || new Date().toISOString());
  }, [markChatRoomRead, teamMessages]);

  const selectChatRoom = useCallback(async (roomId: string) => {
    if (!session?.user || !currentOrg) return;
    const room = chatRooms.find((item) => item.id === roomId) || null;
    const request = ++chatViewVersion.current;
    activeChatRoomRef.current = room;
    setTeamMessages([]);
    setActiveChatRoom(room ? { ...room, unreadCount: 0 } : null);
    if (!room) return;
    const messages = await loadTeamMessages(room.id, currentOrg.id, session.user.id);
    if (displayedOrgId.current !== currentOrg.id || activeChatRoomRef.current?.id !== room.id || request !== chatViewVersion.current) return;
    setTeamMessages(messages);
    await markChatRoomRead(room.id, getLatestMessageCreatedAt(messages) || room.lastMessageAt || new Date().toISOString());
  }, [chatRooms, currentOrg, markChatRoomRead, session?.user]);

  const sendTeamMessage = useCallback(async (content: string) => {
    if (!currentOrg || !session?.user) return;
    const room = activeChatRoom || chatRooms[0];
    if (!room) return;
    if (!activeChatRoom) {
      activeChatRoomRef.current = room;
      setActiveChatRoom(room);
      setChatRooms((items) => items.some((item) => item.id === room.id) ? items : [room, ...items]);
    }
    await sendTeamChatMessage(room.id, currentOrg.id, session.user.id, content);
    const messages = await loadTeamMessages(room.id, currentOrg.id, session.user.id);
    if (displayedOrgId.current !== currentOrg.id || activeChatRoomRef.current?.id !== room.id) return;
    setTeamMessages(messages);
    await markChatRoomRead(room.id, getLatestMessageCreatedAt(messages) || new Date().toISOString());
  }, [activeChatRoom, chatRooms, currentOrg, markChatRoomRead, session?.user]);

  const sendTeamDocument = useCallback(async (file: MobileChatDocumentInput) => {
    if (!currentOrg || !session?.user) return;
    const room = activeChatRoom || chatRooms[0];
    if (!room) return;
    if (!activeChatRoom) {
      activeChatRoomRef.current = room;
      setActiveChatRoom(room);
      setChatRooms((items) => items.some((item) => item.id === room.id) ? items : [room, ...items]);
    }
    await sendTeamChatDocument(room.id, currentOrg.id, session.user.id, file);
    const messages = await loadTeamMessages(room.id, currentOrg.id, session.user.id);
    if (displayedOrgId.current !== currentOrg.id || activeChatRoomRef.current?.id !== room.id) return;
    setTeamMessages(messages);
    await markChatRoomRead(room.id, getLatestMessageCreatedAt(messages) || new Date().toISOString());
  }, [activeChatRoom, chatRooms, currentOrg, markChatRoomRead, session?.user]);

  const startDirectChat = useCallback(async (member: MobileMember) => {
    if (!currentOrg || !session?.user || member.userId === session.user.id) return;
    const request = ++chatViewVersion.current;
    const room = await createOrLoadDirectChatRoom(currentOrg.id, session.user.id, member);
    if (displayedOrgId.current !== currentOrg.id || request !== chatViewVersion.current) return;
    setChatRooms((items) => {
      const exists = items.some((item) => item.id === room.id);
      const nextItems = exists
        ? items.map((item) => item.id === room.id ? room : item)
        : [room, ...items];
      return nextItems.sort((a, b) => new Date(b.lastMessageAt || 0).getTime() - new Date(a.lastMessageAt || 0).getTime());
    });
    activeChatRoomRef.current = room; setTeamMessages([]);
    setActiveChatRoom(room);
    const messages = await loadTeamMessages(room.id, currentOrg.id, session.user.id);
    if (displayedOrgId.current !== currentOrg.id || activeChatRoomRef.current?.id !== room.id) return;
    setTeamMessages(messages);
    await markChatRoomRead(room.id, getLatestMessageCreatedAt(messages) || room.lastMessageAt || new Date().toISOString());
  }, [currentOrg, markChatRoomRead, session?.user]);

  const startGroupChat = useCallback(async (title: string, memberIds: string[]) => {
    if (!currentOrg || !session?.user) throw new Error("로그인한 조직에서 채팅방을 만들어주세요.");
    const request = ++chatViewVersion.current;
    const room = await createGroupChatRoom(currentOrg.id, title, memberIds);
    if (displayedOrgId.current !== currentOrg.id || request !== chatViewVersion.current) return;
    setChatRooms((items) => [room, ...items]);
    activeChatRoomRef.current = room;
    setActiveChatRoom(room); setTeamMessages([]);
  }, [currentOrg, session?.user]);

  useEffect(() => {
    if (!currentOrg || !session?.user) return;
    const timer = setInterval(async () => {
      try {
        await refreshTeamChatSnapshot();
      } catch {
        // 폴링 오류는 다음 조회 주기에 재시도한다.
      }
    }, 4500);
    return () => clearInterval(timer);
  }, [currentOrg, refreshTeamChatSnapshot, session?.user]);

  useEffect(() => {
    if (!currentOrg || !session?.user) return;
    const channel = supabase
      .channel(`assoai-mobile-team-chat-${currentOrg.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_room_messages", filter: `org_id=eq.${currentOrg.id}` }, async () => {
        try {
          await refreshTeamChatSnapshot();
        } catch {
          // 실시간 갱신이 실패하면 폴링으로 보완한다.
        }
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentOrg, refreshTeamChatSnapshot, session?.user]);

  const totalUnreadChatMessages = useMemo(() => chatRooms.reduce((sum, room) => sum + (room.unreadCount || 0), 0), [chatRooms]);

  const selectAiConversation = useCallback(async (conversationId: string) => {
    const request = ++aiViewVersion.current;
    const conversation = aiConversations.find((item) => item.id === conversationId) || null;
    setActiveAiConversation(conversation); setAiMessages([]);
    if (!conversation) {
      setAiMessages([]);
      return;
    }

    const messages = await loadAiMessages(conversation.id);
    if (request !== aiViewVersion.current) return;
    setAiMessages(messages);
  }, [aiConversations]);

  const startNewAiConversation = useCallback(() => {
    aiViewVersion.current++;
    setActiveAiConversation(null);
    setAiMessages([]);
  }, []);

  const deleteAiConversationById = useCallback(async (conversationId: string) => {
    await deleteAiConversation(conversationId);
    const nextConversations = aiConversations.filter((item) => item.id !== conversationId);
    setAiConversations(nextConversations);

    if (activeAiConversation?.id !== conversationId) return;
    const nextActive = nextConversations[0] || null;
    setActiveAiConversation(nextActive);
    if (nextActive) {
      const messages = await loadAiMessages(nextActive.id);
      setAiMessages(messages);
    } else {
      setAiMessages([]);
    }
  }, [activeAiConversation?.id, aiConversations]);

  const addCalendarEvent = useCallback(async (input: { name: string; eventType: string; startDate: string; endDate?: string }) => {
    if (!currentOrg) return;
    const nextEvent = await createCalendarEvent(currentOrg.id, input);
    setEvents((items) => [...items, nextEvent].sort((a, b) => new Date(a.startDateRaw || 0).getTime() - new Date(b.startDateRaw || 0).getTime()));
  }, [currentOrg]);

  const deleteCalendarEventById = useCallback(async (eventId: string) => {
    if (!currentOrg) return;
    await deleteCalendarEvent(eventId, currentOrg.id);
    setEvents((items) => items.filter((event) => event.id !== eventId));
  }, [currentOrg]);

  const sendAiMessage = useCallback(async (content: string) => {
    const trimmed = content.trim();
    if (!trimmed || !currentOrg || !session?.user) return;
    const viewVersion = aiViewVersion.current;
    const stillShowing = () => displayedOrgId.current === currentOrg.id && viewVersion === aiViewVersion.current;
    const previousAiMessages = aiMessages;

    let conversation = activeAiConversation;
    if (!conversation) {
      conversation = await createAiConversation(currentOrg.id, session.user.id, trimmed.slice(0, 28));
      if (!stillShowing()) return;
      setActiveAiConversation(conversation);
      setAiConversations((items) => [conversation as MobileAiConversation, ...items]);
    }
    let activeConversation = conversation as MobileAiConversation;

    setAiMessages((items) => [...items, { id: `local-user-${Date.now()}`, role: "user", text: trimmed }]);
    try {
      await sendAiChatMessage(activeConversation.id, currentOrg.id, session.user.id, trimmed);
      if (activeConversation.title === "새 대화" || activeConversation.title.length <= 2) {
        const nextTitle = trimmed.length > 28 ? `${trimmed.slice(0, 28)}...` : trimmed;
        await updateAiConversationTitle(activeConversation.id, currentOrg.id, nextTitle);
        activeConversation = { ...activeConversation, title: nextTitle, preview: trimmed };
        if (stillShowing()) setActiveAiConversation(activeConversation);
      }
      if (!stillShowing()) return;
      setAiConversations((items) => {
        const exists = items.some((item) => item.id === activeConversation.id);
        const nextItems = exists
          ? items.map((item) => item.id === activeConversation.id ? { ...item, title: activeConversation.title, preview: trimmed, updatedAt: new Date().toISOString() } : item)
          : [{ ...activeConversation, preview: trimmed }, ...items];
        return nextItems.sort((a, b) => new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime());
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "질문 저장에 실패했습니다.";
      if (stillShowing()) setAiMessages((items) => [...items, { id: `local-save-error-${Date.now()}`, role: "assistant", text: `질문 저장에 실패했습니다.\n\n${message}` }]);
      return;
    }

    // 문서 근거, 달력과 예산 원장을 함께 조회해 AI 답변 문맥을 만든다.
    const documentSearchQuestion = buildAiDocumentSearchQuestion(previousAiMessages, trimmed);
    const [calendarContext, documentContext, budgetContext] = await Promise.all([
      loadEvents(currentOrg.id).then(buildCalendarContext).catch((error) => `달력 등록 일정: 조회 실패 (${error instanceof Error ? error.message : "알 수 없는 오류"}). 일정이 없다고 단정하거나 문서의 날짜를 현재 확정 일정으로 대신 답하지 마세요.`),
      loadRelevantDocumentContext(currentOrg.id, documentSearchQuestion).catch((error) => `검색된 문서 근거: 불러오기 실패 (${error instanceof Error ? error.message : "알 수 없는 오류"})`),
      loadBudgetTransactions(currentOrg.id).then(items => buildBudgetContext(items, trimmed, new Date(), previousAiMessages.filter(item => item.role === "user").at(-1)?.text || "")).catch(() => "예산 원장: 조회 실패. 거래가 없다고 단정하거나 최근 지출 일부로 기간 전체 합계를 계산하지 마세요.")
    ]);
    const contextText = [
      `조직명: ${currentOrg.name}`,
      `현재 시각: ${new Date().toISOString()} (UTC), 사용자 시간대: ${Intl.DateTimeFormat().resolvedOptions().timeZone}`,
      calendarContext,
      `최근 문서: ${files.slice(0, 8).map((file) => `${file.name}(${file.category}, ${file.status || file.linkedLabel || "상태 없음"})`).join(", ") || "없음"}`,
      documentContext,
      `최근 지출: ${expenses.slice(0, 8).map((expense) => `${expense.vendor} ${expense.amount} ${expense.category}`).join(", ") || "없음"}`,
      budgetContext
    ].join("\n");

    let answer = "";
    try {
      answer = await askAssoAssistant(trimmed, contextText, previousAiMessages);
    } catch (error) {
      const message = error instanceof Error ? error.message : "AI 응답을 가져오지 못했습니다.";
      answer = `AI 서버와 연결은 되었지만 응답 생성에 실패했습니다.\n\n${message}`;
    }
    try {
      await sendAiChatMessage(activeConversation.id, currentOrg.id, session.user.id, answer, "assistant");
      const nextMessages = await loadAiMessages(activeConversation.id);
      if (!stillShowing()) return;
      setAiMessages(nextMessages);
      setAiConversations((items) => items.map((item) => item.id === activeConversation.id ? { ...item, preview: answer.slice(0, 64), updatedAt: new Date().toISOString() } : item));
    } catch {
      if (stillShowing()) setAiMessages((items) => [...items, { id: `local-ai-${Date.now()}`, role: "assistant", text: answer }]);
    }
  }, [activeAiConversation, aiMessages, budgetTransactions, currentOrg, expenses, files, session?.user]);

  const value = useMemo<AssoAIContextValue>(() => ({
    session,
    profile,
    currentOrg,
    files,
    expenses,
    budgetTransactions,
    events,
    chatRooms,
    orgMembers,
    activeChatRoom,
    teamMessages,
    totalUnreadChatMessages,
    aiConversations,
    activeAiConversation,
    aiMessages,
    loading,
    error,
    authRedirectTo,
    canUseGoogleOAuth,
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
    refresh,
      selectChatRoom,
      markActiveChatRoomRead,
      startDirectChat,
    startGroupChat,
      sendTeamMessage,
      sendTeamDocument,
      sendAiMessage,
    selectAiConversation,
    startNewAiConversation,
    deleteAiConversationById,
    addCalendarEvent,
    deleteCalendarEventById
  }), [
    activeAiConversation,
    activeChatRoom,
    aiConversations,
    aiMessages,
    chatRooms,
    currentOrg,
    error,
    events,
    orgMembers,
    expenses,
    budgetTransactions,
    files,
    loading,
    profile,
    refresh,
    selectChatRoom,
    markActiveChatRoomRead,
    startDirectChat,
    startGroupChat,
    sendTeamMessage,
    sendAiMessage,
    selectAiConversation,
    startNewAiConversation,
    deleteAiConversationById,
    addCalendarEvent,
    deleteCalendarEventById,
    session,
    signIn,
    signUp,
    signInWithGoogle,
    signOut,
    teamMessages,
    totalUnreadChatMessages,
    authRedirectTo,
    canUseGoogleOAuth,
  ]);

  return <AssoAIContext.Provider value={value}>{children}</AssoAIContext.Provider>;
}

function getChatReadStorageKey(orgId: string, userId: string) {
  return `assoai:chat-read:${orgId}:${userId}`;
}

async function loadChatReadState(orgId: string, userId: string) {
  const raw = await AsyncStorage.getItem(getChatReadStorageKey(orgId, userId));
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed as Record<string, string> : {};
  } catch {
    return {};
  }
}

async function saveChatReadState(orgId: string, userId: string, state: Record<string, string>) {
  await AsyncStorage.setItem(getChatReadStorageKey(orgId, userId), JSON.stringify(state));
}

function getLatestMessageCreatedAt(messages: TeamMessage[]) {
  return [...messages].reverse().find((message) => message.createdAt)?.createdAt;
}

export function useAssoAI() {
  const context = useContext(AssoAIContext);
  if (!context) {
    throw new Error("useAssoAI must be used inside AssoAIProvider");
  }
  return context;
}

function buildAiDocumentSearchQuestion(history: ChatMessage[], question: string) {
  const followUp = /그거|그것|해당|그 행사|그 자료|위 내용|좀 더|더 자세|그럼|그러면/.test(question);
  const explicitTopic = /MT|엠티|OT|오티|졸업|입학|대면식|체육대회|간식|스승|개강|종강|예산|증빙|연간|1년|인수인계/i.test(question);
  if (!followUp || explicitTopic) return question;
  const previousQuestion = history.filter((message) => message.role === "user").at(-1)?.text.trim().slice(-600) || "";
  return [previousQuestion, question].filter(Boolean).join(" ");
}

function buildCalendarContext(events: CalendarEvent[]) {
  const rows = events.map((event) => JSON.stringify({ 이름: event.name, 분류: event.eventType, 시작: event.startDateRaw || event.startDate || null, 종료: event.endDateRaw || event.endDate || null, 연도: event.year || null, 상태: event.status || null, 설명: event.description || null }));
  return `달력 등록 일정 (전체 ${events.length}건, 일정·날짜 질문의 우선 근거, 학사일정 포함):\n${rows.join("\n") || "등록된 일정 없음"}`;
}
