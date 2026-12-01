// ✅ 수정: 실제 조직 데이터를 전송하지 않고 AI 요청 구성과 후속 대화 보존을 확인합니다.
const { test } = require('node:test'); const assert = require('node:assert/strict');
const fs = require('node:fs'); const path = require('node:path'); const vm = require('node:vm'); const ts = require('typescript');
function compile(file, globals = {}) {
 const box = { exports: {}, ...globals };
 vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, box);
 return box.exports;
}
function fixture() {
 const guide = compile('lib/assistantGuide.ts'); const calls = [];
 const api = compile('services/ai.ts', { AbortController, setTimeout, clearTimeout, process: { env: {} }, require: name => name.endsWith('assistantGuide') ? guide : name.endsWith('apiUrl') ? { getMobileAiApiUrl: () => 'http://local.test/api/ai' } : {}, fetch: async (_url, opts) => { calls.push(JSON.parse(opts.body)); return { ok: true, json: async () => ({ choices: [{ message: { content: '검증용 응답' } }] }) }; } });
 return { api, calls };
}
test('assistant preserves latest evidence and question with longer user follow-up context', async () => {
 const f = fixture(); const long = '이전 사용자 조건 '.repeat(140);
 await f.api.askAssoAssistant('11월 지출은?', '선택 기간 2026년 11월, 지출 500원', [{ role: 'user', text: long }, { role: 'assistant', text: '이전 미검증 답변' }]);
 const body = f.calls[0]; assert.equal(body.messages.at(-1).content, '11월 지출은?');
 assert.match(body.messages.at(-2).content, /지출 500원/); assert.ok(body.messages[1].content.length > 900);
 assert.match(body.messages[0].content, /이전 assistant 답변.*근거가 아닙니다/);
 assert.match(body.messages[0].content, /기간 순증감.*누적 잔액/); assert.match(body.messages[0].content, /비교 기준이 없으면/);
 assert.equal(body.max_tokens, 2400); assert.equal(body.temperature, 0.25);
});
test('style favors direct answers, restrained tables, and honest source attribution', async () => {
 const f = fixture(); await f.api.askAssoAssistant('합계만', '테스트 데이터'); const guide = f.calls[0].messages[0].content;
 assert.match(guide, /첫 1~2문장/); assert.match(guide, /단일 수치 질문에는 표를 강제하지/);
 assert.match(guide, /실제 사용한 출처만/); assert.match(guide, /조회 실패.*일부 상세 생략/);
});
