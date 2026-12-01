const { test } = require('node:test'); // ✅ 수정
const assert = require('node:assert/strict'); // ✅ 수정
const fs = require('node:fs'); // ✅ 수정
const path = require('node:path'); // ✅ 수정
const vm = require('node:vm'); // ✅ 수정
const ts = require('typescript'); // ✅ 수정
function load(relative, imports = {}, globals = {}) { // ✅ 수정
  const box = { exports: {}, require: name => imports[name] || {}, ...globals }; // ✅ 수정
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', relative), 'utf8'), { fileName: relative, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText, box); // ✅ 수정
  return box.exports; // ✅ 수정
} // ✅ 수정
const calendar = load('lib/calendar.ts'); // ✅ 수정
const dates = load('lib/documentDates.ts', { '@/lib/calendar': calendar }); // ✅ 수정
const quote = '행사일: 2026년 4월 4일 토요일 ~ 4월 5일 일요일'; // ✅ 수정
const documents = [{ id: 'mt-plan', name: 'MT 운영계획.txt', text: `문서 유형: 행사 운영계획서\n${quote}\n장소: 수련원` }]; // ✅ 수정
const candidate = { startDate: '2026-04-04', endDate: '2026-04-05', sourceId: 'mt-plan', quote }; // ✅ 수정
const validate = (candidates, docs = documents, year = 2026) => dates.validateDocumentDateProposal(JSON.stringify({ candidates }), docs, year); // ✅ 수정
test('grounded document dates preserve a multi-day range including an abbreviated end year', () => { // ✅ 수정
  const proposal = validate([candidate]); // ✅ 수정
  assert.equal(proposal.startDate, '2026-04-04'); assert.equal(proposal.endDate, '2026-04-05'); // ✅ 수정
  assert.equal(proposal.sources[0].name, 'MT 운영계획.txt'); assert.equal(proposal.sources[0].quote, quote); // ✅ 수정
}); // ✅ 수정
test('unsupported dates, invented quotes, invalid days, missing years and wrong years are rejected', () => { // ✅ 수정
  for (const item of [{ ...candidate, startDate: '2026-01-01' }, { ...candidate, sourceId: 'unknown' }, { ...candidate, quote: '행사일: 2026년 4월 6일' }, { ...candidate, endDate: '2026-02-30' }, { ...candidate, startDate: '2026-4-4' }, { ...candidate, endDate: '2026-04-03' }]) assert.throws(() => validate([item])); // ✅ 수정
  assert.throws(() => validate([candidate], documents, 2025)); // ✅ 수정
  assert.throws(() => validate([{ ...candidate, quote: '4월 4일 ~ 4월 5일' }], [{ ...documents[0], text: '행사일: 4월 4일 ~ 4월 5일' }])); // ✅ 수정
}); // ✅ 수정
test('conflicting document dates block a proposal instead of selecting one arbitrarily', () => { // ✅ 수정
  const otherQuote = '행사일: 2026-04-11 ~ 2026-04-12'; // ✅ 수정
  const second = { ...candidate, sourceId: 'other', startDate: '2026-04-11', endDate: '2026-04-12', quote: otherQuote }; // ✅ 수정
  assert.throws(() => validate([candidate, second], [...documents, { id: 'other', name: '정산.txt', text: otherQuote }]), /문서마다 행사 날짜가 다릅니다/); // ✅ 수정
  assert.throws(() => validate([]), /날짜를 확인하지 못했습니다/); // ✅ 수정
}); // ✅ 수정
test('date documents paginate with both org filters and the selected event scope', async () => { // ✅ 수정
  const calls = []; // ✅ 수정
  const service = load('services/assoai.ts', { '@/lib/supabase': { supabase: { from(table) { // ✅ 수정
    const call = { table, filters: [] }; calls.push(call); // ✅ 수정
    const q = { select: () => q, eq: (key, value) => { call.filters.push([key, value]); return q; }, order: () => q, range: async (start) => ({ data: Array.from({ length: start === 0 ? 500 : 1 }, (_, i) => ({ file_id: 'plan', content: `chunk-${start + i}`, files: { original_name: '계획.txt' } })), error: null }) }; return q; // ✅ 수정
  } } } }); // ✅ 수정
  const sources = await service.loadEventDateDocuments('org-a', 'event-a'); // ✅ 수정
  assert.equal(calls.length, 2); assert.match(sources[0].text, /chunk-500/); // ✅ 수정
  for (const call of calls) assert.deepEqual(call.filters, [['org_id', 'org-a'], ['files.org_id', 'org-a'], ['files.event_id', 'event-a']]); // ✅ 수정
}); // ✅ 수정
test('date lookup refuses empty or oversized input before making an AI request', async () => { // ✅ 수정
  const ai = load('services/ai.ts', { '@/lib/apiUrl': { getMobileAiApiUrl: () => 'http://test.invalid' }, '@/lib/documentDates': dates }, { process: { env: {} } }); // ✅ 수정
  await assert.rejects(ai.findEventDatesWithAI('MT', 2026, []), /추출 텍스트가 없습니다/); // ✅ 수정
  await assert.rejects(ai.findEventDatesWithAI('MT', 2026, [{ ...documents[0], text: 'x'.repeat(40001) }]), /연결된 문서가 많아/); // ✅ 수정
}); // ✅ 수정
test('AI date results are verified against the supplied original text before returning', async () => { // ✅ 수정
  let request; // ✅ 수정
  const ai = load('services/ai.ts', { '@/lib/apiUrl': { getMobileAiApiUrl: () => 'http://test.invalid' }, '@/lib/documentDates': dates }, { process: { env: {} }, setTimeout, clearTimeout, AbortController, fetch: async (_, options) => { request = JSON.parse(options.body); return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ candidates: [candidate] }) } }] }) }; } }); // ✅ 수정
  const proposal = await ai.findEventDatesWithAI('MT', 2026, documents); // ✅ 수정
  assert.equal(proposal.startDate, '2026-04-04'); assert.equal(request.response_format.type, 'json_object'); // ✅ 수정
  assert.match(request.messages[0].content, /문서 작성일、? 또는|문서 작성일/); // ✅ 수정
}); // ✅ 수정

test('record date lookup shows evidence and never writes until the user saves', async () => { // ✅ 수정
  const state = [], refs = [], writes = [], alerts = []; let index = 0, refIndex = 0; // ✅ 수정
  state[0] = 'records'; state[4] = 2026; state[11] = 'event-a'; // ✅ 수정
  const event = { id: 'event-a', name: 'MT', eventType: 'OTHER', year: 2026, startDateRaw: '2026-01-01', endDateRaw: '2026-01-01' }; // ✅ 수정
  const jsx = (type, props) => ({ type, props }); // ✅ 수정
  const component = load('app/(tabs)/calendar.tsx', { // ✅ 수정
    react: { useState: initial => { const i = index++; if (!(i in state)) state[i] = typeof initial === 'function' ? initial() : initial; return [state[i], value => { state[i] = typeof value === 'function' ? value(state[i]) : value; }]; }, useRef: current => refs[refIndex++] ||= { current }, useCallback: fn => fn, useMemo: fn => fn() }, // ✅ 수정
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' }, // ✅ 수정
    'react-native': { StyleSheet: { create: styles => styles }, Platform: { OS: 'ios' }, Alert: { alert: (...args) => alerts.push(args) }, Pressable: 'Pressable', Text: 'Text', TextInput: 'TextInput' }, // ✅ 수정
    'expo-router': { useRouter: () => ({}), useFocusEffect: () => {} }, // ✅ 수정
    '@expo/vector-icons': { Ionicons: 'Icon' }, '@/components/Screen': { Screen: 'Screen' }, // ✅ 수정
    '@/context/AssoAIProvider': { useAssoAI: () => ({ currentOrg: { id: 'org-a' }, events: [event], refresh: async () => {} }) }, // ✅ 수정
    '@/lib/calendar': calendar, '@/lib/holidays': { withKoreanHolidays: events => events }, // ✅ 수정
    '@/services/assoai': { loadEventDateDocuments: async (orgId, eventId) => { assert.equal(orgId, 'org-a'); assert.equal(eventId, 'event-a'); return documents; }, updateCalendarEvent: async (orgId, eventId, input) => writes.push({ orgId, eventId, input }) }, // ✅ 수정
    '@/services/ai': { findEventDatesWithAI: async () => validate([candidate]) } // ✅ 수정
  }); // ✅ 수정
  const render = () => { index = 0; refIndex = 0; return component.default(); }; // ✅ 수정
  function nodes(node) { if (!node || typeof node !== 'object') return []; if (Array.isArray(node)) return node.flatMap(nodes); return [node, ...nodes(node.props?.children)]; } // ✅ 수정
  const button = nodes(render()).find(node => node.type === 'Pressable' && nodes(node.props.children).some(child => child.type === 'Text' && child.props.children === '문서에서 날짜 찾기')); // ✅ 수정
  assert.ok(button); await button.props.onPress(); assert.equal(writes.length, 0); // ✅ 수정
  const preview = nodes(render()); // ✅ 수정
  assert.ok(preview.some(node => node.type === 'Text' && typeof node.props.children === 'string' && node.props.children.includes(quote))); // ✅ 수정
  const input = preview.find(node => node.type === 'TextInput' && node.props.accessibilityLabel === '시작일'); assert.equal(input.props.value, '2026-04-04'); // ✅ 수정
  await preview.find(node => node.type === 'Pressable' && node.props.children?.props?.children === '저장').props.onPress(); // ✅ 수정
  assert.equal(writes.length, 1); assert.equal(writes[0].eventId, 'event-a'); assert.equal(writes[0].orgId, 'org-a'); assert.equal(writes[0].input.endDate, '2026-04-05'); assert.equal(alerts.length, 0); // ✅ 수정
}); // ✅ 수정
