const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function setup(responses = [], role = 'OWNER', status = 'APPROVED') {
  const calls = [], writes = [];
  const storage = { getItem: async () => null, setItem: async (...args) => writes.push(args) };
  const supabase = {
    auth: { getUser: async () => ({ data: { user: { id: 'me' } }, error: null }) },
    from(table) {
      const query = { table, steps: [] }; calls.push(query);
      const response = responses.shift() || { data: { role, status }, error: null };
      const chain = {};
      for (const method of ['select', 'eq', 'in', 'order', 'update', 'upsert']) chain[method] = (...args) => { query.steps.push([method, ...args]); return chain; };
      chain.single = async () => response;
      chain.then = (resolve, reject) => Promise.resolve(response).then(resolve, reject);
      return chain;
    }
  };
  const sandbox = { exports: {}, require: (name) => name === '@/lib/supabase' ? { supabase } : { default: storage } };
  const source = fs.readFileSync(path.join(__dirname, '../services/account.ts'), 'utf8');
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, sandbox);
  return { api: sandbox.exports, calls, writes };
}

test('member and unapproved owner cannot manage organization', async () => {
  for (const [role, status] of [['MEMBER', 'APPROVED'], ['ADMIN', 'APPROVED'], ['OWNER', 'PENDING']]) {
    const { api, calls } = setup([], role, status);
    await assert.rejects(api.saveOrganizationDetails('org-a', '학생회', '대학교'), /회장만/);
    assert.equal(calls.length, 1);
    assert.ok(calls[0].steps.some((step) => step[0] === 'eq' && step[1] === 'org_id' && step[2] === 'org-a'));
  }
});
test('review updates only pending membership in selected organization and records reviewer', async () => {
  const { api, calls } = setup([{ data: { role: 'OWNER', status: 'APPROVED' } }, { data: { id: 'request-a' } }]);
  await api.reviewJoinRequest('org-a', 'request-a', 'APPROVED');
  const mutation = calls[1].steps;
  for (const [key, value] of [['id', 'request-a'], ['org_id', 'org-a'], ['status', 'PENDING']]) assert.ok(mutation.some((step) => step[0] === 'eq' && step[1] === key && step[2] === value));
  const payload = mutation.find((step) => step[0] === 'update')[1];
  assert.equal(payload.approved_by, 'me');
  assert.equal(payload.role, 'MEMBER');
  assert.equal(payload.status, 'APPROVED');
});
test('stale request or RLS error is reported instead of success', async () => {
  const { api } = setup([{ data: { role: 'OWNER', status: 'APPROVED' } }, { data: null, error: new Error('no rows') }]);
  await assert.rejects(api.reviewJoinRequest('org-a', 'request-a', 'REJECTED'), /no rows/);
});
test('organization selection rejects unapproved membership without persisting it', async () => {
  const { api, writes } = setup([{ data: [] }]);
  await assert.rejects(api.selectOrganization('me', 'other-org'), /승인된/);
  assert.equal(writes.length, 0);
});
test('profile save validates name and authenticated user before writing', async () => {
  const { api, calls } = setup();
  await assert.rejects(api.saveDisplayName('me', ' '), /2~30/);
  await assert.rejects(api.saveDisplayName('other-user', '홍길동'), /로그인/);
  assert.equal(calls.length, 0);
});
test('profile save trims name and scopes upsert to authenticated user', async () => {
  const { api, calls } = setup([{ data: { user_id: 'me' } }]);
  await api.saveDisplayName('me', '  홍길동  ');
  const payload = calls[0].steps.find((step) => step[0] === 'upsert')[1];
  assert.equal(payload.user_id, 'me');
  assert.equal(payload.display_name, '홍길동');
});

test('organization details fall back to existing columns before position migration', async () => {
  const { api } = setup([
    { data: null, error: { code: '42703', message: 'column position_title does not exist' } },
    { data: [{ user_id: 'member-a', role: 'MEMBER', joined_at: '2026-01-02' }] },
    { data: [{ user_id: 'member-a', display_name: '조직원 이름' }] }
  ]);
  const result = await api.loadOrganizationMembers('org-a');
  assert.equal(result.positionsAvailable, false);
  assert.equal(result.members[0].displayName, '조직원 이름');
  assert.equal(result.members[0].positionTitle, null);
});
test('organization details preserve per-organization title and join date', async () => {
  const { api } = setup([
    { data: [{ user_id: 'member-a', role: 'MEMBER', joined_at: '2026-01-02', position_title: '기획국장' }] },
    { data: [{ user_id: 'member-a', display_name: '조직원 이름' }] }
  ]);
  const result = await api.loadOrganizationMembers('org-a');
  assert.equal(result.positionsAvailable, true);
  assert.equal(result.members[0].positionTitle, '기획국장');
  assert.equal(result.members[0].joinedAt, '2026-01-02');
});
