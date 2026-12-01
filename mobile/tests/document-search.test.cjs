const { test } = require('node:test'); // ✅ 수정
const assert = require('node:assert/strict'); // ✅ 수정
const fs = require('node:fs'); // ✅ 수정
const path = require('node:path'); // ✅ 수정
const vm = require('node:vm'); // ✅ 수정
const ts = require('typescript'); // ✅ 수정
function fixture(chunks = [], failure = null) { // ✅ 수정
  const calls = []; // ✅ 수정
  const db = { from(table) { // ✅ 수정
    const call = { table, filters: [], orders: [] }; calls.push(call); // ✅ 수정
    const q = { select: () => q, eq: (key, value) => { call.filters.push([key, value]); return q; }, order: (key) => { call.orders.push(key); return q; }, range: async (start, end) => { call.range = [start, end]; return { data: chunks.slice(start, end + 1), error: failure }; } }; // ✅ 수정
    return q; // ✅ 수정
  } }; // ✅ 수정
  const box = { exports: {}, require: name => name === '@/lib/supabase' ? { supabase: db } : {} }; // ✅ 수정
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../services/assoai.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, box); // ✅ 수정
  return { api: box.exports, rank: box.buildDocumentEvidence, keywords: box.extractDocumentKeywords, calls }; // ✅ 수정
} // ✅ 수정
const chunk = (id, name, content, index = 0) => ({ file_id: id, chunk_index: index, content, files: { original_name: name.normalize('NFD') } }); // ✅ 수정
test('annual questions select complete overviews ahead of many generic event documents', () => { // ✅ 수정
  const annual = '졸업식 신입생 OT 입학식 개강총회 1학년 대면식 2학년 대면식 3학년 대면식 4학년 대면식 MT 체육대회 시험 간식 스승의 날 종강총회 졸업작품전시회'; // ✅ 수정
  const chunks = Array.from({ length: 60 }, (_, i) => chunk(`event-${i}`, `2026_행사${i}_운영자료`, '학생회 행사 운영 준비 자료')); // ✅ 수정
  chunks.push(chunk('annual', '2026_연간운영총괄_신규학생회_인수인계.txt', annual)); // ✅ 수정
  for (const question of ['새 학생회를 맡았는데, 1년 동안 어떤 일을 언제부터 준비하면 좋을까? 지난 운영 자료를 참고해서 알려줘', '1년동안 행사는 어떤게 진행돼?']) { // ✅ 수정
    const result = fixture().rank(chunks, question).normalize('NFC'); // ✅ 수정
    assert.match(result, /\[근거 1\] 2026_연간운영총괄/); assert.ok(result.includes(annual)); // ✅ 수정
  } // ✅ 수정
}); // ✅ 수정
test('evidence joins all chunks in source order, removes overlap and retains the tail', () => { // ✅ 수정
  const chunks = [chunk('a', '2026_MT_운영기록.txt', '중간 내용 겹침 뒷부분: 미처리 업무', 1), chunk('a', '2026_MT_운영기록.txt', '처음 내용 MT 예산 4,000,000원 중간 내용 겹침', 0)]; // ✅ 수정
  const result = fixture().rank(chunks, '2026년 MT 준비 알려줘'); // ✅ 수정
  assert.match(result, /처음 내용 MT 예산 4,000,000원 중간 내용 겹침 뒷부분: 미처리 업무/); // ✅ 수정
}); // ✅ 수정
test('MT handover question prioritizes MT and Korean synonyms over annual overviews', () => { // ✅ 수정
  const chunks = [chunk('annual', '2026_연간운영총괄_인수인계.txt', 'MT 운영 인수인계'), chunk('mt', '2026_MT_운영기록.txt', '참가자 75명. 예산 4,000,000원.')]; // ✅ 수정
  assert.match(fixture().rank(chunks, '엠티 인수인계를 해줘').normalize('NFC'), /\[근거 1\] 2026_MT/); // ✅ 수정
}); // ✅ 수정
test('years keep four digits and year-specific documents rank first', () => { // ✅ 수정
  const f = fixture(); assert.ok(f.keywords('2026년 예산').includes('2026')); assert.ok(f.keywords('26년 예산').includes('2026')); assert.equal(f.keywords('2026년').some(word => word.includes('202026')), false); // ✅ 수정
  const chunks = [chunk('25', '2025_연간운영총괄.txt', '행사'), chunk('26', '2026_연간운영총괄.txt', '행사')]; // ✅ 수정
  assert.match(f.rank(chunks, '2025년 1년 행사').normalize('NFC'), /\[근거 1\] 2025_/); // ✅ 수정
}); // ✅ 수정
test('pagination includes later uploads and keeps both organization filters on every page', async () => { // ✅ 수정
  const chunks = Array.from({ length: 501 }, (_, i) => chunk(`f${i}`, '다른자료.txt', '무관')); // ✅ 수정
  chunks[500] = chunk('annual', '2026_연간운영총괄.txt', '졸업식부터 종강총회까지'); // ✅ 수정
  const f = fixture(chunks); const result = await f.api.loadRelevantDocumentContext('org-a', '1년 행사'); // ✅ 수정
  assert.match(result, /졸업식부터 종강총회까지/); assert.equal(f.calls.length, 2); // ✅ 수정
  for (const call of f.calls) { assert.deepEqual(call.filters, [['org_id', 'org-a'], ['files.org_id', 'org-a']]); assert.deepEqual(call.orders, ['file_id', 'chunk_index']); } // ✅ 수정
}); // ✅ 수정
test('a failed later page fails explicitly instead of answering with incomplete evidence', async () => { // ✅ 수정
  await assert.rejects(fixture([], { message: '조회 실패' }).api.loadRelevantDocumentContext('org-a', '연간 행사'), /조회 실패/); // ✅ 수정
}); // ✅ 수정
test('fresh document evidence follows old answers and precedes the current question', async () => { // ✅ 수정
  let request; // ✅ 수정
  const box = { exports: {}, process: { env: {} }, setTimeout, clearTimeout, AbortController, fetch: async (_, options) => { request = JSON.parse(options.body); return { ok: true, json: async () => ({ choices: [{ message: { content: '검증 응답' } }] }) }; }, require: name => name === '@/lib/apiUrl' ? { getMobileAiApiUrl: () => 'http://test.invalid/api/ai' } : {} }; // ✅ 수정
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../services/ai.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, box); // ✅ 수정
  await box.exports.askAssoAssistant('현재 질문', '최신 연간 문서 본문', [{ role: 'assistant', text: '이전 잘못된 답변' }]); // ✅ 수정
  assert.match(request.messages[0].content, /달력 등록 일정을 최우선 근거/); assert.match(request.messages[0].content, /출처: 달력 등록 일정/); assert.equal(request.messages[1].content, '이전 잘못된 답변'); assert.ok(request.messages[2].content.includes('최신 연간 문서 본문')); assert.equal(request.messages[3].content, '현재 질문'); // ✅ 수정
}); // ✅ 수정
