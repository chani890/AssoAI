const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function load(relative, imports = {}, extras = {}) {
  const box = { exports: {}, process: { env: {} }, URL, Error, AbortController, setTimeout, clearTimeout, console: { error() {} }, require: (name) => imports[name] || {}, ...extras };
  const source = fs.readFileSync(path.join(__dirname, '..', relative), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { fileName: relative, compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: false, target: ts.ScriptTarget.ES2022 } }).outputText, box);
  return box.exports;
}
const apiUrl = load('lib/apiUrl.ts', { 'expo-constants': { default: {} } });

test('development local API follows Metro IP while preserving port and path', () => {
  assert.equal(apiUrl.resolveApiUrl('http://192.168.45.231:3001/api/ai', '192.168.45.48:8081', true), 'http://192.168.45.48:3001/api/ai');
  assert.equal(apiUrl.resolveApiUrl('http://localhost:3001/api/ai', '10.0.0.2:8081', true), 'http://10.0.0.2:3001/api/ai');
});
test('remote and production API destinations never follow Metro', () => {
  for (const development of [true, false]) assert.equal(apiUrl.resolveApiUrl('https://www.assoai.co.kr/api/ai', '192.168.45.48:8081', development), 'https://www.assoai.co.kr/api/ai');
  assert.equal(apiUrl.resolveApiUrl('http://192.168.45.231:3001/api/ai', '192.168.45.48:8081', false), 'http://192.168.45.231:3001/api/ai');
  assert.equal(apiUrl.resolveApiUrl('http://localhost:3001/api/ai', undefined, true), 'http://localhost:3001/api/ai');
});
function chatService(response = { roomId: 'new-room' }) {
  const calls = [];
  const service = load('services/assoai.ts', {
    '@/lib/apiUrl': { getMobileAiApiUrl: () => 'http://192.168.45.48:3001/api/ai' },
    '@/lib/supabase': { supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'test-token' } } }) } } }
  }, { fetch: async (url, options) => { calls.push({ url, options }); return { ok: true, json: async () => response }; } });
  return { service, calls };
}
test('group request sends selected members once and opens returned room', async () => {
  const { service, calls } = chatService();
  const room = await service.createGroupChatRoom('org-a', '  행사 준비  ', ['member-a', 'member-b', 'member-a']);
  assert.equal(room.id, 'new-room'); assert.equal(room.roomType, 'GROUP');
  assert.equal(calls[0].url, 'http://192.168.45.48:3001/api/team-chat/rooms/group');
  assert.deepEqual(JSON.parse(calls[0].options.body), { orgId: 'org-a', title: '행사 준비', memberIds: ['member-a', 'member-b'] });
});
test('empty group and missing server result never report successful room creation', async () => {
  const { service, calls } = chatService({});
  await assert.rejects(service.createGroupChatRoom('org-a', ' ', ['member-a']), /이름/);
  await assert.rejects(service.createGroupChatRoom('org-a', '준비팀', []), /조직원/);
  assert.equal(calls.length, 0);
  await assert.rejects(service.createGroupChatRoom('org-a', '준비팀', ['member-a']), /만들지/);
});

function groupEndpoint() {
  const handlers = {}, writes = [];
  const db = {
    auth: { getUser: async () => ({ data: { user: { id: 'me' } } }) },
    from(table) {
      let payload;
      const chain = {};
      for (const method of ['select', 'eq', 'order', 'in']) chain[method] = () => chain;
      chain.insert = (value) => { payload = value; writes.push({ table, payload }); return chain; };
      chain.single = async () => ({ data: table === 'chat_rooms' ? { id: 'room-a' } : { user_id: 'me', status: 'APPROVED', role: 'MEMBER' } });
      chain.maybeSingle = chain.single;
      const result = () => ({ data: table === 'org_memberships' ? ['me', 'member-a', 'member-b'].map((id) => ({ user_id: id })) : table === 'profiles' ? [] : payload || [] });
      chain.then = (resolve, reject) => Promise.resolve(result()).then(resolve, reject);
      return chain;
    }
  };
  const router = { get: () => {}, post: (route, handler) => { handlers[route] = handler; } };
  load('../server/routes/team-chat.js', { express: { default: { Router: () => router } }, dotenv: { default: { config() {} } }, '@supabase/supabase-js': { createClient: () => db } });
  return { writes, async request(body) { const result = { status: 200, body: null }; const res = { status(code) { result.status = code; return res; }, json(value) { result.body = value; return res; } }; await handlers['/rooms/group']({ body, headers: { authorization: 'Bearer test-token' } }, res); return result; } };
}
test('server refuses nonmembers and invalid participant input before creating a room', async () => {
  const endpoint = groupEndpoint();
  assert.equal((await endpoint.request({ orgId: 'org-a', title: '준비팀', memberIds: ['outside-org'] })).status, 403);
  assert.equal((await endpoint.request({ orgId: 'org-a', title: '준비팀', memberIds: 'member-a' })).status, 400);
  assert.equal((await endpoint.request({ orgId: 'org-a', title: '준비팀', memberIds: ['me'] })).status, 400);
  assert.equal(endpoint.writes.length, 0);
});
test('server creates room only for creator and selected approved members', async () => {
  const endpoint = groupEndpoint();
  const result = await endpoint.request({ orgId: 'org-a', title: '준비팀', memberIds: ['member-a', 'member-a'] });
  assert.equal(result.status, 200); assert.equal(result.body.roomId, 'room-a');
  const members = endpoint.writes.find((write) => write.table === 'chat_room_members').payload;
  assert.deepEqual(Array.from(members, (member) => member.user_id), ['me', 'member-a']);
  assert.ok(members.every((member) => member.org_id === 'org-a' && member.room_id === 'room-a'));
});
