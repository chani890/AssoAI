const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };

function app(overrides = {}, authOverrides = {}, aiOverrides = {}) { // ✅ 수정
  const state = [], refs = []; let index = 0, refIndex = 0;
  const session = { user: { id: 'me', email: 'me@example.test', user_metadata: {} } };
  const services = {
    loadMobileProfile: async () => ({ userId: 'me', displayName: '이름' }),
    loadCurrentOrg: async () => ({ id: 'org-a', name: '학생회', role: 'ADMIN' }),
    loadInboxFiles: async () => [{ id: 'file-a' }], loadRecentExpenses: async () => [],
    loadBudgetTransactions: async () => [], loadEvents: async () => [{ id: 'event-a' }],
    loadOrgMembers: async () => [], loadAiConversations: async () => [{ id: 'ai-a' }, { id: 'ai-b' }],
    loadAiMessages: async (id) => [{ id: `message-${id}` }],
    loadTeamChatRooms: async () => [{ id: 'room-a' }, { id: 'room-b' }],
    loadTeamMessages: async (id) => [{ id: `message-${id}` }],
    markTeamChatRoomRead: async () => {}, sendTeamChatMessage: async () => {},
    ...overrides
  };
  const jsx = (type, props) => ({ type, props });
  const imports = {
    react: { createContext: () => ({ Provider: 'Provider' }), useContext: () => null,
      useState: (initial) => { const i = index++; if (!(i in state)) state[i] = typeof initial === 'function' ? initial() : initial; return [state[i], (next) => { state[i] = typeof next === 'function' ? next(state[i]) : next; }]; },
      useRef: (value) => { const i = refIndex++; return refs[i] ||= { current: value }; },
      useCallback: (fn) => fn, useMemo: (fn) => fn(), useEffect: () => {} },
    'react/jsx-runtime': { jsx, jsxs: jsx },
    '@react-native-async-storage/async-storage': { getItem: async () => null, setItem: async () => {} },
    'expo-constants': { appOwnership: 'standalone' }, 'expo-linking': {},
    'expo-web-browser': { maybeCompleteAuthSession() {} }, 'react-native': { Platform: { OS: 'ios' } },
    '@/lib/authRedirect': { getMobileAuthRedirectTo: () => 'assoai://auth/callback' },
    '@/lib/supabase': { supabase: { auth: { getSession: async () => ({ data: { session } }), ...authOverrides } } },
    '@/services/assoai': services, '@/services/ai': aiOverrides // ✅ 수정
  };
  const box = { exports: {}, Error, console, setTimeout, clearTimeout, setInterval, clearInterval, require: (name) => imports[name] || {} };
  const source = fs.readFileSync(path.join(__dirname, '../context/AssoAIProvider.tsx'), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText, box);
  const render = () => { index = 0; refIndex = 0; return box.exports.AssoAIProvider({ children: null }).props.value; };
  return { render, services, searchQuestion: box.buildAiDocumentSearchQuestion }; // ✅ 수정
}
test('failed budget query preserves documents and calendar and finishes loading with an error', async () => {
  const fixture = app({ loadBudgetTransactions: async () => { throw Error('budget denied'); } });
  await fixture.render().refresh();
  const value = fixture.render();
  assert.equal(value.loading, false); assert.equal(value.files[0].id, 'file-a'); assert.equal(value.events[0].id, 'event-a');
  assert.match(value.error, /예산.*budget denied/);
});
test('failed session lookup does not leave the application loading forever', async () => {
  const fixture = app({}, { getSession: async () => { throw Error('offline'); } });
  await fixture.render().refresh();
  assert.equal(fixture.render().loading, false); assert.match(fixture.render().error, /offline/);
});
test('late response from a previously selected room never replaces the current messages', async () => {
  const fixture = app(); await fixture.render().refresh();
  const old = deferred(); fixture.services.loadTeamMessages = (id) => id === 'room-b' ? old.promise : Promise.resolve([{ id: 'current-message' }]);
  const pending = fixture.render().selectChatRoom('room-b');
  await fixture.render().selectChatRoom('room-a');
  old.resolve([{ id: 'late-message' }]); await pending;
  const value = fixture.render(); assert.equal(value.activeChatRoom.id, 'room-a'); assert.equal(value.teamMessages[0].id, 'current-message');
});
test('send completion cannot display old room messages after switching rooms', async () => {
  const outgoing = deferred(); const fixture = app({ sendTeamChatMessage: () => outgoing.promise });
  await fixture.render().refresh();
  const pending = fixture.render().sendTeamMessage('안녕하세요');
  await fixture.render().selectChatRoom('room-b');
  outgoing.resolve(); await pending;
  assert.equal(fixture.render().activeChatRoom.id, 'room-b'); assert.equal(fixture.render().teamMessages[0].id, 'message-room-b');
});
test('new AI conversation stays empty when old history finishes loading late', async () => {
  const fixture = app(); await fixture.render().refresh();
  const old = deferred(); fixture.services.loadAiMessages = () => old.promise;
  const pending = fixture.render().selectAiConversation('ai-b'); fixture.render().startNewAiConversation();
  old.resolve([{ id: 'old-history' }]); await pending;
  assert.equal(fixture.render().activeAiConversation, null); assert.equal(fixture.render().aiMessages.length, 0);
});

test('unavailable chat service does not block calendar or AI data', async () => {
  const fixture = app({ loadTeamChatRooms: async () => { throw Error('chat offline'); } });
  await fixture.render().refresh();
  const value = fixture.render();
  assert.equal(value.loading, false); assert.equal(value.events.length, 1); assert.equal(value.aiMessages[0].id, 'message-ai-a');
  assert.match(value.error, /chat offline/);
});
test('AI message loading failure preserves all other loaded data', async () => {
  const fixture = app({ loadAiMessages: async () => { throw Error('history denied'); } });
  await fixture.render().refresh();
  const value = fixture.render();
  assert.equal(value.loading, false); assert.equal(value.files.length, 1); assert.equal(value.teamMessages.length, 1);
  assert.match(value.error, /history denied/);
});

test('AI search follows the current topic and only carries history for implicit follow-ups', () => { // ✅ 수정
  const f = app(); // ✅ 수정
  const history = [{ role: 'user', text: '새 학생회 1년 인수인계 알려줘' }]; // ✅ 수정
  assert.equal(f.searchQuestion(history, '그럼 올해 MT 준비는?'), '그럼 올해 MT 준비는?'); // ✅ 수정
  assert.equal(f.searchQuestion(history, '1년동안 행사는 어떤게 진행돼?'), '1년동안 행사는 어떤게 진행돼?'); // ✅ 수정
  assert.equal(f.searchQuestion([{ role: 'user', text: 'MT 준비' }], '그 행사 물품은?'), 'MT 준비 그 행사 물품은?'); // ✅ 수정
}); // ✅ 수정

test('AI receives fresh calendar entries beyond the first eight before document evidence', async () => { // ✅ 수정
  let context; let latest = false; // ✅ 수정
  const fixture = app({ // ✅ 수정
    loadAiConversations: async () => [{ id: 'ai-a', title: '일정 질문' }], // ✅ 수정
    loadAiMessages: async () => [], sendAiChatMessage: async () => {}, // ✅ 수정
    loadEvents: async () => latest ? Array.from({ length: 12 }, (_, i) => ({ id: `event-${i}`, name: i === 11 ? '수강신청' : `행사${i}`, eventType: 'ACADEMIC', startDateRaw: '2026-11-20', endDateRaw: '2026-11-22', year: 2026, description: '학사일정 상세' })) : [], // ✅ 수정
    loadRelevantDocumentContext: async () => '검색된 문서 근거: 과거 수강신청은 2025-11-10' // ✅ 수정
  }, {}, { askAssoAssistant: async (_, value) => { context = value; return '일정 답변'; } }); // ✅ 수정
  await fixture.render().refresh(); latest = true; // ✅ 수정
  await fixture.render().sendAiMessage('이번 달 학사일정 알려줘'); // ✅ 수정
  assert.match(context, /전체 12건/); assert.match(context, /수강신청/); assert.match(context, /2026-11-22/); assert.match(context, /학사일정 상세/); // ✅ 수정
  assert.ok(context.indexOf('달력 등록 일정') < context.indexOf('검색된 문서 근거')); // ✅ 수정
}); // ✅ 수정
test('calendar lookup failure is distinguished from an empty calendar in AI context', async () => { // ✅ 수정
  let context; let fail = false; // ✅ 수정
  const fixture = app({ // ✅ 수정
    loadAiConversations: async () => [{ id: 'ai-a', title: '일정 질문' }], loadAiMessages: async () => [], sendAiChatMessage: async () => {}, // ✅ 수정
    loadEvents: async () => { if (fail) throw Error('calendar offline'); return []; }, // ✅ 수정
    loadRelevantDocumentContext: async () => '문서 근거 없음' // ✅ 수정
  }, {}, { askAssoAssistant: async (_, value) => { context = value; return '조회 실패 안내'; } }); // ✅ 수정
  await fixture.render().refresh(); fail = true; // ✅ 수정
  await fixture.render().sendAiMessage('내일 일정은?'); // ✅ 수정
  assert.match(context, /달력 등록 일정: 조회 실패.*calendar offline/); assert.doesNotMatch(context, /등록된 일정 없음/); // ✅ 수정
}); // ✅ 수정
