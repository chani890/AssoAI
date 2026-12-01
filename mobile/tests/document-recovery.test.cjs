const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
function fixture({ denyDelete = false, loseDeleteResponse = false, storageFailure = false, silentDenyDelete = false } = {}) {
  const local = new Map(), files = new Map([['file-a', { id: 'file-a', org_id: 'org-a', storage_key: 'inbox/org-a/file-a/test.txt' }]]), objects = new Set(['inbox/org-a/file-a/test.txt']);
  let user = 'user-a'; const calls = [];
  const db = { auth: { getSession: async () => ({ data: { session: { user: { id: user } } } }) }, storage: { from: () => ({ remove: async (keys) => { calls.push('storage-remove'); if (storageFailure) return { error: { message: 'offline' } }; keys.forEach(key => objects.delete(key)); return { error: null }; } }) }, from(table) {
    const filters = []; let deleting = false;
    const query = { select: () => query, eq: (key, value) => { filters.push([key, value]); return query; }, delete: () => { deleting = true; return query; }, single: async () => execute(), maybeSingle: async () => execute() };
    function execute() { const id = filters.find(([key]) => key === 'id')?.[1], org = filters.find(([key]) => key === 'org_id')?.[1], row = files.get(id); const found = row?.org_id === org ? row : null; if (!deleting) return { data: found, error: null }; calls.push('db-delete'); if (denyDelete) return { error: { message: 'denied' } }; if (silentDenyDelete) return { data: null, error: null }; if (found) files.delete(id); return loseDeleteResponse ? { error: { message: 'response lost' } } : { data: found, error: null }; }
    return query;
  } };
  const storage = { getItem: async key => local.get(key) || null, setItem: async (key, value) => local.set(key, value), removeItem: async key => local.delete(key) };
  function restart() { const box = { exports: {}, Error, require: name => name === '@/lib/supabase' ? { supabase: db } : { default: storage } }; vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../services/documentRecovery.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: false, target: ts.ScriptTarget.ES2022 } }).outputText, box); return box.exports; }
  return { restart, calls, files, objects, local, setUser: value => { user = value; }, restoreStorage: () => { storageFailure = false; } };
}
test('denied metadata deletion never removes source or later cleans a still-existing document', async () => {
  const f = fixture({ denyDelete: true });
  await assert.rejects(f.restart().deleteDocumentSafely('file-a', 'org-a'), /denied/);
  assert.equal(f.objects.size, 1); assert.equal(f.files.size, 1); assert.equal(f.calls.includes('storage-remove'), false);
  await f.restart().retryDocumentCleanup('org-a'); assert.equal(f.objects.size, 1);
});
test('original cleanup resumes after restart without repeating database deletion', async () => {
  const f = fixture({ storageFailure: true });
  assert.equal((await f.restart().deleteDocumentSafely('file-a', 'org-a')).cleanupPending, true);
  assert.equal(f.files.size, 0); assert.equal(f.objects.size, 1);
  f.restoreStorage(); assert.equal(await f.restart().retryDocumentCleanup('org-a'), 0);
  assert.equal(f.objects.size, 0); assert.equal(f.calls.filter(call => call === 'db-delete').length, 1);
});
test('lost response after a committed deletion is safely recovered from database state', async () => {
  const f = fixture({ loseDeleteResponse: true });
  await assert.rejects(f.restart().deleteDocumentSafely('file-a', 'org-a'), /response lost/);
  assert.equal(f.files.size, 0); assert.equal(f.objects.size, 1);
  await f.restart().retryDocumentCleanup('org-a'); assert.equal(f.objects.size, 0);
});
test('cleanup queue belongs to the current account and organization', async () => {
  const f = fixture({ storageFailure: true }); await f.restart().deleteDocumentSafely('file-a', 'org-a'); f.restoreStorage();
  f.setUser('user-b'); await f.restart().retryDocumentCleanup('org-a'); assert.equal(f.objects.size, 1);
  f.setUser('user-a'); await f.restart().retryDocumentCleanup('org-b'); assert.equal(f.objects.size, 1);
  await f.restart().retryDocumentCleanup('org-a'); assert.equal(f.objects.size, 0);
});
test('saved document is preserved when cancelling its pending upload', async () => {
  const f = fixture(); const api = f.restart(); await api.savePendingDocument('user-a', 'org-a', { draftId: 'file-a', name: 'test.txt', uri: 'file:///test.txt' });
  assert.equal((await api.loadPendingDocument('user-a', 'org-a')).draftId, 'file-a');
  await api.discardPendingDocument('user-a', 'org-a'); assert.equal(f.files.size, 1); assert.equal(f.objects.size, 1);
  assert.equal(await api.loadPendingDocument('user-a', 'org-a'), null);
});

test('zero-row deletion reports permission failure and preserves the original', async () => { // ✅ 수정
  const f = fixture({ silentDenyDelete: true }); // ✅ 수정
  await assert.rejects(f.restart().deleteDocumentSafely('file-a', 'org-a'), /삭제 권한/); // ✅ 수정
  assert.equal(f.files.size, 1); assert.equal(f.objects.size, 1); // ✅ 수정
  assert.equal(f.calls.includes('storage-remove'), false); // ✅ 수정
}); // ✅ 수정
test('stale document reports a clear message without removing storage', async () => { // ✅ 수정
  const f = fixture(); f.files.clear(); // ✅ 수정
  await assert.rejects(f.restart().deleteDocumentSafely('file-a', 'org-a'), /이미 삭제되었거나 접근할 수 없는/); // ✅ 수정
  assert.equal(f.calls.includes('storage-remove'), false); // ✅ 수정
}); // ✅ 수정
