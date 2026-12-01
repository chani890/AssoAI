// 명시적으로 실행할 때만 고유한 임시 계정·조직·파일을 만들고 finally에서 정리합니다. // ✅ 수정
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID, randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import ts from '../mobile/node_modules/typescript/lib/typescript.js';
if (!process.argv.includes('--run-isolated-check')) throw new Error('Use --run-isolated-check for temporary functional test data.');
const serverDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(serverDir);
dotenv.config({ path: path.join(serverDir, '.env'), quiet: true });
const mobileEnv = dotenv.parse(await fs.readFile(path.join(root, 'mobile/.env')));
const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const users = [], organizations = [], storedKeys = new Set();
const memory = new Map();
const storage = { getItem: async key => memory.get(key) || null, setItem: async (key, value) => memory.set(key, value), removeItem: async key => memory.delete(key) };
const api = 'http://127.0.0.1:3001';
let failAnalysis = false, failStorageRemoval = false, failInsert = false, failDelete = false;
let assertions = 0;
const ok = (condition, message) => { assert.ok(condition, message); assertions++; console.log(`PASS ${message}`); };
async function load(file, imports) {
  const source = await fs.readFile(path.join(root, 'mobile', file), 'utf8');
  const box = { exports: {}, process: { env: { EXPO_PUBLIC_AI_API_URL: api + "/api/ai" } }, Error, URL, Uint8Array, ArrayBuffer, AbortController, setTimeout, clearTimeout, console, require: name => imports[name] || {}, fetch: async (url, options) => {
    if (failAnalysis && String(url).endsWith('/api/convert/storage')) return { ok: false, json: async () => ({ error: '검증용 분석 실패' }) };
    return fetch(url, { signal: AbortSignal.timeout(90000), ...options });
  } };
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: false, target: ts.ScriptTarget.ES2022 } }).outputText, box);
  return box.exports;
}
try {
  for (let i = 0; i < 2; i++) {
    const email = `assoai-functional-${randomUUID()}@example.com`, password = randomBytes(32).toString('hex');
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: `기능검증 임시${i}` } });
    if (error) throw error;
    users.push(data.user.id);
    const client = createClient(process.env.SUPABASE_URL, mobileEnv.EXPO_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const signed = await client.auth.signInWithPassword({ email, password }); if (signed.error) throw signed.error;
    users[i] = { id: data.user.id, client, token: signed.data.session.access_token };
    const profile = await admin.from('profiles').upsert({ user_id: data.user.id, display_name: `기능검증 임시${i}` }); if (profile.error) throw profile.error;
  }
  for (let i = 0; i < 2; i++) {
    const { data, error } = await admin.from('orgs').insert({ org_name: `[임시 기능검증] ${randomUUID()}`, school_name: '임시 기능검증', org_type: 'CLUB', created_by: users[0].id }).select('id').single();
    if (error) throw error; organizations.push(data.id);
  }
  const orgId = organizations[0], otherOrg = organizations[1];
  const membership = await admin.from('org_memberships').insert([{ org_id: orgId, user_id: users[0].id, role: 'ADMIN', status: 'APPROVED' }, { org_id: orgId, user_id: users[1].id, role: 'MEMBER', status: 'APPROVED' }]);
  if (membership.error) throw membership.error;
  const client = users[0].client;
  const db = { auth: client.auth, rpc: (...args) => client.rpc(...args),
    from(table) {
      const query = client.from(table);
      return new Proxy(query, { get(target, key) {
        if (key === 'insert' && table === 'files' && failInsert) return () => { failInsert = false; return Promise.resolve({ error: { message: '검증용 메타데이터 저장 실패' } }); };
        if (key === 'delete' && table === 'files' && failDelete) return () => { const q = { eq: () => q, select: () => q, single: async () => ({ error: { message: '검증용 삭제 거부' } }) }; return q; };
        const value = target[key]; return typeof value === 'function' ? value.bind(target) : value;
      } });
    },
    storage: { from(bucket) { const target = client.storage.from(bucket); return { createSignedUrl: (...args) => target.createSignedUrl(...args), upload: async (key, ...args) => { storedKeys.add(key); return target.upload(key, ...args); }, remove: async keys => failStorageRemoval ? { error: { message: '검증용 원본 정리 실패' } } : target.remove(keys) }; } }
  };
  const imports = { '@/lib/supabase': { supabase: db }, '@react-native-async-storage/async-storage': { default: storage }, '@/lib/apiUrl': { getMobileAiApiUrl: () => api + '/api/ai' } };
  const recovery = await load('services/documentRecovery.ts', imports);
  const account = await load('services/account.ts', imports);
  const calendar = await load('lib/calendar.ts', imports);
  const receipt = await load('lib/receipt.ts', { ...imports, '@/lib/calendar': calendar });
  const service = await load('services/assoai.ts', { ...imports, './account': account, '@/lib/receipt': receipt, '@/services/documentRecovery': recovery });
  const ai = await load('services/ai.ts', { ...imports, '@/lib/receipt': receipt });
  await account.saveDisplayName(users[0].id, '검증용 이름 변경');
  ok((await service.loadMobileProfile(users[0].id)).displayName === '검증용 이름 변경', 'profile editing actually saves and reads back the new name');
  await account.selectOrganization(users[0].id, orgId);
  ok((await service.loadCurrentOrg(users[0].id)).id === orgId, 'approved organization selection persists and reloads');
  await assert.rejects(account.selectOrganization(users[0].id, otherOrg));
  ok(true, 'organization selection rejects a nonmember organization');
  const data = Buffer.from('AssoAI functional verification: the temporary test budget is 314159 won. This document is only used for functional testing.');
  const draft = { draftId: randomUUID(), uri: 'file:///temporary-test.txt', name: 'functional-test.txt', mimeType: 'text/plain', size: data.length, base64: data.toString('base64') };
  failAnalysis = true;
  const saved = await service.uploadInboxDocument(orgId, draft);
  ok(saved.analysisError && saved.id === draft.draftId, 'source is actually saved even when analysis fails');
  const again = await service.uploadInboxDocument(orgId, draft);
  const count = await admin.from('files').select('id', { count: 'exact' }).eq('org_id', orgId);
  ok(again.id === saved.id && count.count === 1, 'retry does not create a second document');
  failAnalysis = false;
  const analyzed = await service.retryInboxDocument(saved.id, orgId);
  ok(!analyzed.analysisError && analyzed.status === 'ANALYZED', 'real conversion and embedding complete');
  const detail = await service.loadFileDetail(saved.id, orgId);
  ok(detail.rawText.includes('AssoAI functional verification'), 'closing and reopening reads extracted text from the actual database');
  ok((await service.loadFileDetail(saved.id, otherOrg)) === null, 'a different organization cannot read the document');
  const resumable = { ...draft, draftId: randomUUID(), name: 'resume-test.txt' };
  failInsert = true;
  await assert.rejects(service.uploadInboxDocument(orgId, resumable));
  const resumed = await service.uploadInboxDocument(orgId, resumable);
  ok(resumed.id === resumable.draftId && !resumed.analysisError, 'a failed metadata save resumes using the same original');
  failDelete = true;
  await assert.rejects(service.deleteInboxDocument(saved.id, orgId));
  const stillThere = await client.storage.from('asso-files').download([...storedKeys][0]);
  ok(stillThere.data && !stillThere.error, 'a denied database deletion leaves the original intact');
  failDelete = false; failStorageRemoval = true;
  const deletion = await service.deleteInboxDocument(saved.id, orgId);
  ok(deletion.cleanupPending, 'storage cleanup failure is durably queued after database deletion');
  const deletedFile = await admin.from('files').select('id').eq('id', saved.id), deletedChunks = await admin.from('file_chunks').select('id').eq('file_id', saved.id);
  ok(deletedFile.data.length === 0 && deletedChunks.data.length === 0, 'database deletion cascades to extracted chunks');
  failStorageRemoval = false;
  const restarted = await load('services/documentRecovery.ts', imports);
  ok(await restarted.retryDocumentCleanup(orgId) === 0, 'restarting and reopening completes pending cleanup');
  const removed = await admin.storage.from('asso-files').download([...storedKeys][0]);
  ok(!!removed.error, 'the deleted original is actually gone from storage');
  const event = await service.createCalendarEvent(orgId, { name: '임시 학교 행사', eventType: 'WORKSHOP', startDate: '2026-11-01' });
  await service.linkCalendarFile(orgId, resumed.id, event.id);
  ok((await service.loadFileDetail(resumed.id, orgId)).eventId === event.id, 'file organization persists and reads back the selected event');
  const receiptId = randomUUID();
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/6l8AAAAASUVORK5CYII=';
  const expense = { vendor: '임시 기능검증', amount: '1000', date: '2026-11-01', category: '기타', eventId: event.id };
  await service.saveReceiptExpense(orgId, receiptId, png, expense);
  await service.saveReceiptExpense(orgId, receiptId, png, expense);
  const ledger = await service.loadBudgetTransactions(orgId);
  ok(ledger.length === 1 && ledger[0].amount === 1000 && ledger[0].proof === 'Y', 'a receipt and linked expense persist once after duplicate submission');
  ok((await service.loadReceiptImage(orgId, receiptId)).startsWith('http'), 'a saved receipt can actually be reopened with an authorized URL');
  const conversation = await service.createAiConversation(orgId, users[0].id, '임시 기능검증 대화');
  const question = 'resume-test.txt에 적힌 검증용 예산은 얼마인가요? 숫자만 답하세요.';
  await service.sendAiChatMessage(conversation.id, orgId, users[0].id, question);
  const context = await service.loadRelevantDocumentContext(orgId, question);
  ok(context.includes('314159'), 'AI document retrieval actually returns the stored document content');
  const answer = await ai.askAssoAssistant(question, context, []);
  ok(answer.replace(/[^0-9]/g, '').includes('314159'), 'the actual AI endpoint answers using the saved test document');
  await service.sendAiChatMessage(conversation.id, orgId, users[0].id, answer, 'assistant');
  const history = await service.loadAiMessages(conversation.id);
  ok(history.length === 2 && history[1].text === answer, 'closing and reopening AI history returns the actual question and answer');
  await service.deleteAiConversation(conversation.id);
  ok((await service.loadAiMessages(conversation.id)).length === 0, 'deleting AI history actually removes its saved messages');
  await service.updateCalendarEvent(orgId, event.id, { name: '임시 행사 수정', eventType: 'WORKSHOP', startDate: '2027-01-02' });
  ok((await service.loadEvents(orgId)).find(item => item.id === event.id)?.year === 2027, 'editing an event actually persists its date and archive year');
  await service.deleteCalendarEvent(event.id, orgId);
  const retainedFile = await service.loadFileDetail(resumed.id, orgId), retainedLedger = await service.loadBudgetTransactions(orgId);
  ok(retainedFile && retainedLedger.length === 1, 'deleting an event preserves the original document and financial transaction');
  const group = await service.createGroupChatRoom(orgId, '임시 검증 그룹', [users[1].id]);
  await service.sendTeamChatMessage(group.id, orgId, users[0].id, '임시 기능검증 메시지');
  ok((await service.loadTeamMessages(group.id, orgId, users[0].id)).some(m => m.text === '임시 기능검증 메시지'), 'real group creation, sending, and reopening return the saved message');
  await account.manageOrganizationMember(orgId, users[1].id, 'POSITION', '검증용 담당자');
  ok((await account.loadOrganizationMembers(orgId)).members.find(m => m.userId === users[1].id).positionTitle === '검증용 담당자', 'actual RPC saves and reloads organization-specific position');
  const denied = await users[1].client.rpc('manage_org_member', { p_org_id: orgId, p_target_user_id: users[0].id, p_action: 'POSITION', p_position_title: '금지' });
  ok(!!denied.error, 'a member cannot modify administrator positions');
  const last = await client.rpc('manage_org_member', { p_org_id: orgId, p_target_user_id: users[0].id, p_action: 'LEAVE', p_position_title: null });
  ok(last.error?.message.includes('마지막 관리자'), 'the deployed database blocks the last administrator from leaving');
  await account.manageOrganizationMember(orgId, users[1].id, 'REMOVE');
  const removedMember = await admin.from('org_memberships').select('status').eq('org_id', orgId).eq('user_id', users[1].id).single();
  ok(removedMember.data.status === 'REJECTED', 'administrator removal actually changes the target membership');
  const deniedFiles = await users[1].client.from('files').select('id').eq('org_id', orgId);
  ok(!deniedFiles.data?.length, 'removed members cannot read organization files directly through the database');
  const restore = await admin.from('org_memberships').update({ status: 'APPROVED' }).eq('org_id', orgId).eq('user_id', users[1].id); if (restore.error) throw restore.error;
  await users[1].client.rpc('manage_org_member', { p_org_id: orgId, p_target_user_id: users[1].id, p_action: 'LEAVE', p_position_title: null });
  const remaining = await admin.from('org_memberships').select('id').eq('org_id', orgId).eq('user_id', users[1].id);
  ok(remaining.data.length === 0, 'voluntary departure actually removes membership');
  const forbidden = await fetch(api + '/api/team-chat/messages', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${users[1].token}` }, body: JSON.stringify({ orgId, roomId: group.id, content: '허용되면 안 되는 메시지' }) });
  ok(forbidden.status === 403, 'a departed member cannot send messages');
  const unauth = await fetch(api + '/api/convert/storage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fileId: resumed.id, orgId }) });
  ok(unauth.status === 401, 'document conversion requires actual user authentication');
  const unauthEmbed = await fetch(api + '/api/embed', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fileId: resumed.id, orgId, text: 'temporary validation' }) });
  ok(unauthEmbed.status === 401, 'document reanalysis also requires actual user authentication');
  console.log(`LIVE FUNCTIONAL CHECK PASSED: ${assertions} checks`);
} finally {
  const issues = [];
  if (storedKeys.size) { const result = await admin.storage.from('asso-files').remove([...storedKeys]); if (result.error) issues.push(result.error.message); }
  for (const id of organizations.reverse()) {
    // Only organization IDs created by this run are cleaned.
    for (const table of ['chat_room_messages', 'chat_room_members', 'chat_rooms', 'chat_messages', 'chat_conversations', 'file_chunks', 'financial_transactions', 'files', 'events', 'org_memberships']) {
      const result = await admin.from(table).delete().eq('org_id', id); if (result.error) issues.push(`${table}: ${result.error.message}`);
    }
    const result = await admin.from('orgs').delete().eq('id', id); if (result.error) issues.push(result.error.message);
  }
  for (const user of users.reverse()) { const result = await admin.auth.admin.deleteUser(typeof user === 'string' ? user : user.id); if (result.error) issues.push(result.error.message); }
  if (issues.length) { console.error('Temporary fixture cleanup needs attention:', issues.join('; ')); process.exitCode = 1; }
  else console.log('Temporary fixtures removed successfully.');
}
