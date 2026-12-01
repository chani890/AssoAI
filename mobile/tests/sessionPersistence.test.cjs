// ✅ 수정: 앱 복귀와 토큰 갱신 시 세션 유지 회귀 검사.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');
function lifecycle(os, state = 'active') {
  const calls = []; let listener; let options;
  const auth = { startAutoRefresh: async () => { calls.push('start'); }, stopAutoRefresh: async () => { calls.push('stop'); } };
  const box = { exports: {}, process: { env: { EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co', EXPO_PUBLIC_SUPABASE_ANON_KEY: 'test' } }, require(name) {
    if (name === '@supabase/supabase-js') return { createClient: (_url, _key, config) => { options = config; return { auth }; }, processLock: 'native-lock' };
    if (name === 'react-native') return { Platform: { OS: os }, AppState: { currentState: state, addEventListener: (_event, cb) => { listener = cb; return { remove: () => calls.push('remove') }; } } };
    return {};
  } };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../lib/supabase.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, box);
  return { start: box.exports.startMobileSessionRefresh, calls, change: state => listener(state), options };
}
test('native foreground resumes refresh after background and cleans up', () => {
  const f = lifecycle('ios'); const stop = f.start(); f.change('background'); f.change('active'); stop();
  assert.deepEqual(f.calls, ['start', 'stop', 'start', 'remove', 'stop']);
  assert.equal(f.options.auth.persistSession, true); assert.equal(f.options.auth.autoRefreshToken, true); assert.equal(f.options.auth.lock, 'native-lock');
});
test('launch with unknown state waits for active event', () => {
  const f = lifecycle('ios', null); f.start(); f.change('active'); assert.deepEqual(f.calls, ['stop', 'start']);
});
test('web keeps SDK browser visibility management', () => {
  const f = lifecycle('web'); f.start()(); assert.deepEqual(f.calls, []); assert.equal(f.options.auth.lock, undefined);
});
function providerFixture() {
  const source = fs.readFileSync(path.join(__dirname, '../context/AssoAIProvider.tsx'), 'utf8');
  const start = source.search(/^  useEffect\(\(\) => \{\r?\n    let pendingRefresh:/m);
  const end = source.indexOf('\n\n  useEffect', start);
  assert.ok(start > 0 && end > start);
  let callback; let cleanup; let refreshes = 0; let next = 0; const tasks = new Map(); const sessions = [];
  const box = { useEffect: fn => { cleanup = fn(); }, refresh: async () => { refreshes++; }, setSession: session => sessions.push(session), startMobileSessionRefresh: () => () => {}, supabase: { auth: { onAuthStateChange: cb => { callback = cb; return { data: { subscription: { unsubscribe() {} } } }; } } }, setTimeout: fn => { tasks.set(++next, fn); return next; }, clearTimeout: id => tasks.delete(id) };
  vm.runInNewContext(ts.transpileModule(source.slice(start, end), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, box);
  return { emit: (event, session) => callback(event, session), sessions, tasks, refreshes: () => refreshes, cleanup };
}
test('token renewal updates session without resetting chat or reloading data', () => {
  const f = providerFixture(); f.emit('TOKEN_REFRESHED', { access_token: 'renewed' });
  assert.equal(f.sessions[0].access_token, 'renewed'); assert.equal(f.tasks.size, 0); assert.equal(f.refreshes(), 1);
});
test('sign out reload runs after callback and pending reload is cleaned up', () => {
  const f = providerFixture(); f.emit('SIGNED_OUT', null); assert.equal(f.refreshes(), 1); assert.equal(f.tasks.size, 1);
  for (const task of f.tasks.values()) task(); assert.equal(f.refreshes(), 2);
  f.cleanup(); assert.equal(f.tasks.size, 0);
});
