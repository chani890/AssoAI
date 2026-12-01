// ✅ 수정: 팀 채팅 주소 선택과 개발 프록시의 인증·전달 검증.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
function loadApi(hostUri, dev = true, location) {
  const box = { exports: {}, URL, __DEV__: dev, process: { env: { EXPO_PUBLIC_AI_API_URL: 'http://192.168.45.62:3001/api/ai' } }, require: () => ({ __esModule: true, default: { expoConfig: { hostUri } } }), ...(location ? { window: { location } } : {}) };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../lib/apiUrl.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, box);
  return box.exports;
}
test('native tunnel uses the same HTTPS host for team chat', () => {
  assert.equal(loadApi('demo.on.expo.app').getMobileTeamChatApiBase(), 'https://demo.on.expo.app');
});
test('LAN keeps API port 3001 and updates the current host', () => {
  assert.equal(loadApi('192.168.45.86:8083').getMobileTeamChatApiBase(), 'http://192.168.45.86:3001');
});
test('mobile browser preview uses the proxied origin', () => {
  assert.equal(loadApi('localhost:8083', true, { origin: 'http://localhost:8083', protocol: 'http:' }).getMobileTeamChatApiBase(), 'http://localhost:8083');
});
function proxyFixture() {
  const calls = []; let upstreamError;
  const proxy = { setTimeout() {}, on(event, fn) { if (event === 'error') upstreamError = fn; }, destroy() {} };
  const box = { module: { exports: {} }, require: (name) => name === 'expo/metro-config' ? { getDefaultConfig: () => ({}) } : { request(options, callback) { calls.push(options); callback({ statusCode: 200, headers: { 'content-type': 'application/json' }, pipe(res) { res.end('{}'); } }); return proxy; } }, __dirname: path.join(__dirname, '..') };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../metro.config.js'), 'utf8'), box);
  const handler = box.module.exports.server.enhanceMiddleware(() => { calls.push('metro'); });
  const res = { status: 0, body: '', writeHead(status) { this.status = status; }, end(body) { this.body = body; }, headersSent: false };
  const req = (url, authorization, method = 'GET') => ({ url, headers: authorization ? { authorization } : {}, method, on() {}, pipe() {} });
  return { calls, handler, res, req, fail: () => upstreamError() };
}
test('unauthenticated requests never reach the chat server', () => {
  const f = proxyFixture(); f.handler(f.req('/api/team-chat/rooms'), f.res);
  assert.equal(f.res.status, 401); assert.equal(f.calls.length, 0);
});
test('only team chat routes are proxied', () => {
  const f = proxyFixture(); f.handler(f.req('/api/ai', 'Bearer test'), f.res);
  assert.equal(f.calls[0], 'metro');
});
test('authenticated request preserves method, path and authorization', () => {
  const f = proxyFixture(); f.handler(f.req('/api/team-chat/rooms?orgId=test-org', 'Bearer test-token'), f.res);
  assert.equal(f.res.status, 200); assert.equal(f.calls[0].hostname, '127.0.0.1'); assert.equal(f.calls[0].port, 3001);
  assert.equal(f.calls[0].path, '/api/team-chat/rooms?orgId=test-org'); assert.equal(f.calls[0].headers.authorization, 'Bearer test-token');
});
// ✅ 수정: 잠자기 복귀 후 401 응답은 토큰 갱신 후 한 번만 재시도합니다.
function authFixture(statuses, refreshFails = false) {
  const calls = []; let refreshes = 0;
  const source = fs.readFileSync(path.join(__dirname, '../services/assoai.ts'), 'utf8');
  const block = source.slice(source.indexOf('async function getMobileAuthHeaders'), source.indexOf('async function extractInboxDocumentText'));
  const box = { exports: {}, AbortController, setTimeout, clearTimeout, Error,
    getMobileTeamChatApiBase: () => 'http://demo',
    supabase: { auth: {
      getSession: async () => ({ data: { session: { access_token: 'old' } } }),
      refreshSession: async () => { refreshes++; return { data: { session: refreshFails ? null : { access_token: 'new' } }, error: refreshFails ? new Error('expired') : null }; }
    } },
    fetch: async (url, options) => { calls.push(options); const status = statuses.shift(); return { status, ok: status === 200, json: async () => ({ success: status === 200 }) }; }
  };
  vm.runInNewContext(ts.transpileModule(block + '\nexports.run = fetchTeamChatApi;', { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, box);
  return { run: box.exports.run, calls, refreshes: () => refreshes };
}
test('401 refreshes token once and preserves request body', async () => {
  const f = authFixture([401, 200]); await f.run('/api/team-chat/rooms', { method: 'POST', body: '{"test":true}' });
  assert.equal(f.refreshes(), 1); assert.equal(f.calls[0].headers.Authorization, 'Bearer old');
  assert.equal(f.calls[1].headers.Authorization, 'Bearer new'); assert.equal(f.calls[1].body, '{"test":true}');
});
test('repeated 401 asks for login without looping', async () => {
  const f = authFixture([401, 401]); await assert.rejects(f.run('/rooms'), /로그인이 만료/);
  assert.equal(f.calls.length, 2); assert.equal(f.refreshes(), 1);
});
test('403 does not refresh or retry', async () => {
  const f = authFixture([403]); await assert.rejects(f.run('/rooms'));
  assert.equal(f.calls.length, 1); assert.equal(f.refreshes(), 0);
});
test('failed refresh asks for login without another request', async () => {
  const f = authFixture([401], true); await assert.rejects(f.run('/rooms'), /로그인이 만료/);
  assert.equal(f.calls.length, 1);
});
