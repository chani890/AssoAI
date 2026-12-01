const { test } = require('node:test'); // ✅ 수정
const assert = require('node:assert/strict'); // ✅ 수정
const fs = require('node:fs'); // ✅ 수정
const path = require('node:path'); // ✅ 수정
const vm = require('node:vm'); // ✅ 수정
const ts = require('typescript'); // ✅ 수정

function loadModule(relativePath, imports = {}) { // ✅ 수정
  const sandbox = { exports: {}, process: { env: {} }, require: (name) => imports[name] || {} }; // ✅ 수정
  const source = fs.readFileSync(path.join(__dirname, '..', relativePath), 'utf8'); // ✅ 수정
  const { outputText } = ts.transpileModule(source, { fileName: relativePath, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }); // ✅ 수정
  vm.runInNewContext(outputText, sandbox); // ✅ 수정
  return sandbox.exports; // ✅ 수정
} // ✅ 수정
const holidays = loadModule('lib/holidays.ts', { '@/data/korean-holidays.json': require('../data/korean-holidays.json') }); // ✅ 수정
const calendar = loadModule('lib/calendar.ts'); // ✅ 수정
const event = (id, start, end = start, type = 'FESTIVAL', year = Number(start.slice(0, 4))) => ({ id, name: id, startDateRaw: start, endDateRaw: end, eventType: type, year }); // ✅ 수정
const file = (id, eventId, category = '공문', uploadedAtRaw = '2026-10-28') => ({ id, name: id, eventId, category, uploadedAtRaw }); // ✅ 수정

test('strict local dates reject invalid days and preserve leap days', () => { // ✅ 수정
  assert.equal(calendar.parseCalendarDate('2026-02-30'), null); // ✅ 수정
  assert.equal(calendar.parseCalendarDate('2026-13-01'), null); // ✅ 수정
  assert.equal(calendar.parseCalendarDate('2026-02-29'), null); // ✅ 수정
  assert.equal(calendar.dateKey(calendar.parseCalendarDate('2024-02-29')), '2024-02-29'); // ✅ 수정
  assert.equal(calendar.dateKey(calendar.parseCalendarDate('2026-10-28T00:00:00Z')), '2026-10-28'); // ✅ 수정
}); // ✅ 수정

test('multi-day events cover every day, month and year inclusively', () => { // ✅ 수정
  const spanning = event('festival', '2025-12-30', '2026-01-02'); // ✅ 수정
  assert.equal(calendar.eventOverlaps(spanning, new Date(2026, 0, 1)), true); // ✅ 수정
  assert.equal(calendar.eventOverlaps(spanning, new Date(2026, 0, 2)), true); // ✅ 수정
  assert.equal(calendar.eventOverlaps(spanning, new Date(2026, 0, 3)), false); // ✅ 수정
  assert.equal(calendar.eventOverlaps(spanning, new Date(2026, 0, 1), new Date(2026, 0, 31)), true); // ✅ 수정
  assert.match(calendar.eventPeriod(spanning), /2025.*2026/); // ✅ 수정
  assert.equal(calendar.eventOverlaps(event('missing', ''), new Date()), false); // ✅ 수정
}); // ✅ 수정

test('month grids are complete weeks with the correct local dates', () => { // ✅ 수정
  for (const [year, month] of [[2026, 1], [2026, 7], [2024, 1]]) { // ✅ 수정
    const cells = calendar.buildMonthCells(new Date(year, month, 1)); // ✅ 수정
    assert.equal(cells.length % 7, 0); // ✅ 수정
    assert.equal(cells[0].getDay(), 0); // ✅ 수정
    assert.equal(cells.at(-1).getDay(), 6); // ✅ 수정
    assert.equal(cells.filter((date) => date.getMonth() === month).length, new Date(year, month + 1, 0).getDate()); // ✅ 수정
  } // ✅ 수정
}); // ✅ 수정

test('archive uses event year before upload year and keeps every file in one folder', () => { // ✅ 수정
  const events = [event('old-event', '2025-10-01'), event('meeting', '2025-11-01', '2025-11-01', 'MEETING')]; // ✅ 수정
  const files = [file('linked', 'old-event'), file('minutes', 'old-event', '회의록'), file('meeting-file', 'meeting'), file('unlinked', null, '공문', '2025-12-01'), file('orphan', 'deleted', '공문', '2025-12-02'), file('undated', null, '기타', undefined)]; // ✅ 수정
  files.at(-1).uploadedAtRaw = undefined; // ✅ 수정
  assert.equal(calendar.recordYear(files[0], events), 2025); // ✅ 수정
  assert.equal(calendar.recordYear(files.at(-1), events), null); // ✅ 수정
  const folders = calendar.buildRecordFolders(events, files, 2025); // ✅ 수정
  const ids = folders.flatMap((folder) => Array.from(folder.files, (item) => item.id)); // ✅ 수정
  assert.equal(ids.length, 5); // ✅ 수정
  assert.equal(new Set(ids).size, 5); // ✅ 수정
  assert.equal(folders.find((folder) => folder.id === 'meetings').files.length, 1); // ✅ 수정
  assert.equal(folders.find((folder) => folder.id === 'old-event').files[0].id, 'linked'); // ✅ 수정
  assert.ok(folders.find((folder) => folder.id === 'old-event').files.some((item) => item.id === 'minutes')); // ✅ 수정
  assert.equal(folders.find((folder) => folder.id === 'unfiled').files.length, 2); // ✅ 수정
  assert.equal(calendar.buildRecordFolders(events, files, 2026).flatMap((folder) => folder.files).length, 0); // ✅ 수정
}); // ✅ 수정

test('event archives show the same linked files as event details regardless of AI category', () => { // ✅ 수정
  const events = [event('exhibition', '2025-11-27'), event('meeting', '2025-11-01', '2025-11-01', 'MEETING')]; // ✅ 수정
  const files = [file('plan', 'exhibition', '회의록'), file('slides', 'exhibition', '공문'), file('minutes', 'meeting', '회의록'), file('unlinked-minutes', null, '회의록', '2025-12-01'), file('orphan-minutes', 'deleted', '회의록', '2025-12-02')]; // ✅ 수정
  const folders = calendar.buildRecordFolders(events, files, 2025); // ✅ 수정
  assert.deepEqual(Array.from(folders.find((folder) => folder.id === 'exhibition').files, (item) => item.id), files.filter((item) => item.eventId === 'exhibition').map((item) => item.id)); // ✅ 수정
  assert.deepEqual(Array.from(folders.find((folder) => folder.id === 'meetings').files, (item) => item.id), ['minutes', 'unlinked-minutes', 'orphan-minutes']); // ✅ 수정
  assert.equal(new Set(folders.flatMap((folder) => Array.from(folder.files, (item) => item.id))).size, files.length); // ✅ 수정
}); // ✅ 수정

function mockDatabase(respond) { // ✅ 수정
  const calls = []; // ✅ 수정
  return { calls, from(table) { // ✅ 수정
    const call = { table, filters: [], orders: [] }; calls.push(call); // ✅ 수정
    const q = { // ✅ 수정
      select(columns) { call.columns = columns; return q; }, // ✅ 수정
      eq(column, value) { call.filters.push([column, value]); return q; }, // ✅ 수정
      order(column, options) { call.orders.push([column, options]); return q; }, // ✅ 수정
      range(from, to) { call.range = [from, to]; return Promise.resolve(respond(call)); }, // ✅ 수정
      update(values) { call.update = values; return q; }, // ✅ 수정
      single() { return Promise.resolve(respond(call)); } // ✅ 수정
    }; // ✅ 수정
    return q; // ✅ 수정
  } }; // ✅ 수정
} // ✅ 수정

test('archives and events paginate past old limits and scope every page to the organization', async () => { // ✅ 수정
  for (const method of ['loadCalendarFiles', 'loadEvents']) { // ✅ 수정
    const db = mockDatabase((call) => ({ data: Array.from({ length: call.range[0] === 0 ? 500 : 1 }, (_, i) => ({ id: String(call.range[0] + i), original_name: 'file.pdf', created_at: '2025-01-01', start_date: '2025-01-01' })), error: null })); // ✅ 수정
    const service = loadModule('services/assoai.ts', { '@/lib/supabase': { supabase: db } }); // ✅ 수정
    assert.equal((await service[method]('org-a')).length, 501); // ✅ 수정
    assert.equal(db.calls.length, 2); // ✅ 수정
    for (const call of db.calls) { // ✅ 수정
      assert.deepEqual(JSON.parse(JSON.stringify(call.filters)), [['org_id', 'org-a']]); // ✅ 수정
      assert.ok(call.orders.some(([column]) => column === 'id')); // ✅ 수정
    } // ✅ 수정
    assert.deepEqual(Array.from(db.calls[1].range), [500, 999]); // ✅ 수정
  } // ✅ 수정
}); // ✅ 수정

test('file moves verify the destination organization and report denied writes', async () => { // ✅ 수정
  const db = mockDatabase(() => ({ data: { id: 'id' }, error: null })); // ✅ 수정
  const service = loadModule('services/assoai.ts', { '@/lib/supabase': { supabase: db } }); // ✅ 수정
  await service.linkCalendarFile('org-a', 'file-a', 'event-a'); // ✅ 수정
  assert.equal(db.calls[0].table, 'events'); // ✅ 수정
  assert.equal(db.calls[1].table, 'files'); // ✅ 수정
  for (const call of db.calls) assert.ok(call.filters.some(([key, value]) => key === 'org_id' && value === 'org-a')); // ✅ 수정
  assert.equal(db.calls[1].update.event_id, 'event-a'); // ✅ 수정
  await service.linkCalendarFile('org-a', 'file-a', null); // ✅ 수정
  assert.equal(db.calls.at(-1).update.event_id, null); // ✅ 수정
  const denied = mockDatabase(() => ({ data: null, error: { message: 'denied' } })); // ✅ 수정
  const deniedService = loadModule('services/assoai.ts', { '@/lib/supabase': { supabase: denied } }); // ✅ 수정
  await assert.rejects(deniedService.linkCalendarFile('org-a', 'file-a', 'event-b'), /denied/); // ✅ 수정
  assert.equal(denied.calls.length, 1); // ✅ 수정
}); // ✅ 수정

test('editing persists dates, type and derived year in the current organization', async () => { // ✅ 수정
  const db = mockDatabase(() => ({ data: { id: 'event-a' }, error: null })); // ✅ 수정
  const service = loadModule('services/assoai.ts', { '@/lib/supabase': { supabase: db } }); // ✅ 수정
  await service.updateCalendarEvent('org-a', 'event-a', { name: '  총회  ', eventType: 'GENERAL_MEETING', startDate: '2027-03-02', endDate: '2027-03-04' }); // ✅ 수정
  assert.equal(db.calls[0].update.name, '총회'); // ✅ 수정
  assert.equal(db.calls[0].update.year, 2027); // ✅ 수정
  assert.equal(db.calls[0].update.end_date, '2027-03-04'); // ✅ 수정
  assert.ok(db.calls[0].filters.some(([key, value]) => key === 'org_id' && value === 'org-a')); // ✅ 수정
}); // ✅ 수정

function calendarForm({ editing = false, start = '2026-10-28', end = '', fail = false } = {}) { // ✅ 수정
  const alerts = [], writes = []; // ✅ 수정
  const states = { 13: true, 14: editing ? 'event-a' : null, 15: '학생총회', 16: 'GENERAL_MEETING', 17: start, 18: end }; // ✅ 수정
  let index = 0; // ✅ 수정
  const jsx = (type, props) => ({ type, props }); // ✅ 수정
  const component = loadModule('app/(tabs)/calendar.tsx', { // ✅ 수정
    'react': { // ✅ 수정
      useState: (initial) => { const i = index++; return [Object.hasOwn(states, i) ? states[i] : typeof initial === 'function' ? initial() : initial, () => {}]; }, // ✅ 수정
      useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: (current) => ({ current }) // ✅ 수정
    }, // ✅ 수정
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' }, // ✅ 수정
    'react-native': { StyleSheet: { create: (styles) => styles }, Platform: { OS: 'ios' }, Alert: { alert: (...args) => alerts.push(args) }, Pressable: 'Pressable', View: 'View', Text: 'Text' }, // ✅ 수정
    'expo-router': { useRouter: () => ({}), useFocusEffect: () => {} }, // ✅ 수정
    '@expo/vector-icons': { Ionicons: 'Icon' }, // ✅ 수정
    '@/components/Screen': { Screen: 'Screen' }, // ✅ 수정
    '@/context/AssoAIProvider': { useAssoAI: () => ({ currentOrg: { id: 'org-a' }, events: [], refresh: async () => {}, addCalendarEvent: async (input) => { writes.push({ kind: 'create', input }); if (fail) throw Error('denied'); } }) }, // ✅ 수정
    '@/lib/calendar': calendar,
    '@/lib/holidays': holidays, // ✅ 수정 // ✅ 수정
    '@/services/assoai': { updateCalendarEvent: async (org, id, input) => { writes.push({ kind: 'update', org, id, input }); if (fail) throw Error('denied'); } } // ✅ 수정
  }); // ✅ 수정
  const tree = component.default(); // ✅ 수정
  function findSave(node) { // ✅ 수정
    if (!node || typeof node !== 'object') return; // ✅ 수정
    if (Array.isArray(node)) { for (const child of node) { const found = findSave(child); if (found) return found; } return; } // ✅ 수정
    if (node.type === 'Pressable' && node.props.children?.props?.children === '저장') return node.props.onPress; // ✅ 수정
    return findSave(node.props?.children); // ✅ 수정
  } // ✅ 수정
  const save = findSave(tree); // ✅ 수정
  assert.equal(typeof save, 'function'); // ✅ 수정
  return { save, writes, alerts }; // ✅ 수정
} // ✅ 수정

test('calendar form blocks impossible and reversed dates before any write', async () => { // ✅ 수정
  for (const input of [{ start: '2026-02-30' }, { start: '2026-10-28', end: '2026-10-27' }]) { // ✅ 수정
    const form = calendarForm(input); // ✅ 수정
    await form.save(); // ✅ 수정
    assert.equal(form.writes.length, 0); // ✅ 수정
    assert.equal(form.alerts.length, 1); // ✅ 수정
  } // ✅ 수정
}); // ✅ 수정

test('calendar form dispatches create and edit and reports persistence errors', async () => { // ✅ 수정
  const create = calendarForm(); await create.save(); // ✅ 수정
  assert.equal(create.writes[0].kind, 'create'); // ✅ 수정
  assert.equal(create.writes[0].input.endDate, '2026-10-28'); // ✅ 수정
  const edit = calendarForm({ editing: true, end: '2026-10-30' }); await edit.save(); // ✅ 수정
  assert.equal(edit.writes[0].kind, 'update'); // ✅ 수정
  assert.equal(edit.writes[0].org, 'org-a'); // ✅ 수정
  assert.equal(edit.writes[0].id, 'event-a'); // ✅ 수정
  const failed = calendarForm({ fail: true }); await failed.save(); // ✅ 수정
  assert.equal(failed.alerts[0][0], '저장하지 못했습니다'); // ✅ 수정
}); // ✅ 수정


test('built-in Korean holidays include lunar and substitute days without duplicating stored holidays', () => {
  const builtIn = holidays.koreanHolidays(2026);
  assert.ok(builtIn.some((event) => event.startDateRaw === '2026-02-17' && event.name === '설날'));
  assert.ok(builtIn.some((event) => event.startDateRaw === '2026-08-17' && event.name.includes('대체공휴일')));
  const stored = { ...builtIn.find((event) => event.startDateRaw === '2026-08-15'), id: 'stored-holiday' };
  const schoolEvent = { ...stored, id: 'school-event', eventType: 'WORKSHOP', name: '학교 행사' };
  const merged = holidays.withKoreanHolidays([stored, schoolEvent], [2026, 2026]);
  assert.equal(merged.filter((event) => event.startDateRaw === '2026-08-15' && event.eventType === 'HOLIDAY').length, 1);
  assert.ok(merged.some((event) => event.id === 'school-event'));
  assert.equal(holidays.koreanHolidays(2100).length, 0);
});
test('holiday folders are excluded and their previously attached files remain visible as unfiled', () => {
  const holiday = event('holiday', '2026-08-15', '2026-08-15', 'HOLIDAY');
  const schoolEvent = event('school', '2026-08-15', '2026-08-15', 'WORKSHOP');
  const files = [file('holiday-file', 'holiday'), file('school-file', 'school')];
  const folders = calendar.buildRecordFolders([holiday, schoolEvent], files, 2026);
  assert.equal(folders.some((folder) => folder.id === 'holiday'), false);
  assert.ok(folders.find((folder) => folder.id === 'unfiled').files.some((file) => file.id === 'holiday-file'));
  assert.ok(folders.find((folder) => folder.id === 'school').files.some((file) => file.id === 'school-file'));
});


test('budget and AI history paginate without truncating totals or new replies', async () => {
  for (const [method, scope] of [['loadBudgetTransactions', 'org_id'], ['loadAiMessages', 'conversation_id']]) {
    const db = mockDatabase((call) => ({ data: Array.from({ length: call.range[0] === 0 ? 500 : 1 }, (_, i) => ({ id: String(call.range[0] + i), amount: 100, type: 'INCOME', role: 'user', content: 'message' })), error: null }));
    const service = loadModule('services/assoai.ts', { '@/lib/supabase': { supabase: db } });
    const rows = await service[method]('scope-a');
    assert.equal(rows.length, 501);
    if (method === 'loadBudgetTransactions') assert.equal(rows.reduce((sum, row) => sum + row.amount, 0), 50100);
    for (const call of db.calls) { assert.ok(call.filters.some(([key, value]) => key === scope && value === 'scope-a')); assert.ok(call.orders.some(([key]) => key === 'id')); }
  }
});

test('record folders show distinct documented occurrence dates without a continuous calendar span', () => { // ✅ 수정
  const grouped = { id: 'snacks', name: '간식 이벤트', eventType: 'OTHER', year: 2026, description: '기록 일정: 2026-04-21, 2026-06-16, 2026-12-15' }; // ✅ 수정
  assert.equal(calendar.eventPeriod(grouped), '4.21 · 6.16 · 12.15'); // ✅ 수정
  assert.equal(calendar.eventOverlaps(grouped, new Date(2026, 6, 1)), false); // ✅ 수정
  assert.equal(calendar.buildRecordFolders([grouped], [], 2026).find(folder => folder.id === 'snacks').note, '4.21 · 6.16 · 12.15'); // ✅ 수정
  assert.equal(calendar.eventPeriod({ ...grouped, startDateRaw: '2026-05-15', endDateRaw: '2026-05-15' }), '5.15'); // ✅ 수정
  assert.equal(calendar.eventPeriod({ ...grouped, description: '기록 일정: 2026-02-30' }), '날짜 미정'); // ✅ 수정
}); // ✅ 수정
