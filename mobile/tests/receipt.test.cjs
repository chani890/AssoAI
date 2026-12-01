const { test } = require('node:test'); // ✅ 수정
const assert = require('node:assert/strict'); // ✅ 수정
const fs = require('node:fs'); // ✅ 수정
const path = require('node:path'); // ✅ 수정
const vm = require('node:vm'); // ✅ 수정
const ts = require('typescript'); // ✅ 수정
function load(file, imports = {}, extras = {}) { // ✅ 수정
  const box = { exports: {}, process: { env: { EXPO_PUBLIC_AI_API_URL: 'http://local/api/ai' } }, Error, AbortController, setTimeout, clearTimeout, require: name => imports[name] || (name === '@/lib/apiUrl' ? load('lib/apiUrl.ts', { 'expo-constants': { default: {} } }, { URL }) : {}), ...extras }; // ✅ 수정
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), { fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText, box); // ✅ 수정
  return box.exports; // ✅ 수정
} // ✅ 수정
const calendar = load('lib/calendar.ts'); // ✅ 수정
const receipt = load('lib/receipt.ts', { '@/lib/calendar': calendar }); // ✅ 수정
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/6l8AAAAASUVORK5CYII='; // ✅ 수정
const id = '10000000-0000-4000-8000-000000000001'; // ✅ 수정
const input = { vendor: ' Cafe ', amount: '14,000', date: '2026-10-28', category: '회의비', eventId: null }; // ✅ 수정

test('OCR keeps unreadable values empty and never substitutes today or a guessed total', () => { // ✅ 수정
  const result = receipt.parseReceiptOcr(JSON.stringify({ is_receipt: true, vendor: null, amount: '14000', date: '2026-02-30', currency: 'KRW' })); // ✅ 수정
  assert.equal(result.vendor, null); assert.equal(result.amount, null); assert.equal(result.date, null); // ✅ 수정
  assert.equal(result.warnings.length, 3); // ✅ 수정
  const valid = receipt.parseReceiptOcr(JSON.stringify({ is_receipt: true, vendor: 'Cafe', amount: 14000, date: '2026-10-28', currency: 'KRW', payment_method: '카드' })); // ✅ 수정
  assert.equal(valid.amount, 14000); assert.equal(valid.date, '2026-10-28'); assert.equal(valid.paymentMethod, '카드'); // ✅ 수정
}); // ✅ 수정

test('nonreceipt, foreign currency, invalid JSON and amounts fail conservatively', () => { // ✅ 수정
  assert.equal(receipt.parseReceiptOcr('{"is_receipt":false,"vendor":"made up","amount":5000}').vendor, null); // ✅ 수정
  for (const amount of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) assert.equal(receipt.parseReceiptOcr(JSON.stringify({ is_receipt: true, amount, currency: 'KRW' })).amount, null); // ✅ 수정
  assert.equal(receipt.parseReceiptOcr('{"is_receipt":true,"amount":10,"currency":"USD"}').amount, null); // ✅ 수정
  for (const text of ['not JSON', '[]', 'null']) assert.throws(() => receipt.parseReceiptOcr(text)); // ✅ 수정
}); // ✅ 수정

test('image validation bounds payload size and checks format before API calls', () => { // ✅ 수정
  assert.equal(receipt.receiptImageData(png).mimeType, 'image/png'); // ✅ 수정
  assert.throws(() => receipt.receiptImageData('invalid-data')); // ✅ 수정
  assert.throws(() => receipt.receiptImageData('aGVsbG8=')); // ✅ 수정
  assert.throws(() => receipt.receiptImageData('/9j/' + 'A'.repeat(9 * 1024 * 1024)), /6MB/); // ✅ 수정
}); // ✅ 수정

test('manual verification rejects bad dates, decimals, negative and unsafe amounts', () => { // ✅ 수정
  assert.equal(receipt.validateReceiptExpense(input).amount, 14000); // ✅ 수정
  assert.equal(receipt.validateReceiptExpense(input).vendor, 'Cafe'); // ✅ 수정
  for (const update of [{ amount: '-1' }, { amount: '0' }, { amount: '1.5' }, { amount: '1,00' }, { amount: '9007199254740992' }, { vendor: ' ' }, { date: '2026-02-30' }, { category: 'invented' }]) assert.throws(() => receipt.validateReceiptExpense({ ...input, ...update })); // ✅ 수정
}); // ✅ 수정

test('vision request uses actual image, JSON mode, extraction prompt and no fallback upload', async () => { // ✅ 수정
  const requests = []; // ✅ 수정
  const ai = load('services/ai.ts', { '@/lib/receipt': receipt }, { fetch: async (url, options) => { requests.push({ url, body: JSON.parse(options.body) }); return { ok: true, json: async () => ({ choices: [{ message: { content: '{"is_receipt":true,"vendor":"Cafe","amount":14000,"date":"2026-10-28","currency":"KRW"}' } }] }) }; } }); // ✅ 수정
  const result = await ai.recognizeReceipt(png); // ✅ 수정
  assert.equal(result.amount, 14000); assert.equal(requests.length, 1); // ✅ 수정
  assert.equal(requests[0].body.response_format.type, 'json_object'); // ✅ 수정
  assert.equal(requests[0].body.messages[1].content[1].image_url.url, 'data:image/png;base64,' + png); // ✅ 수정
  assert.match(requests[0].body.messages[0].content, /推測|추측하지/); // ✅ 수정
  let attempts = 0; // ✅ 수정
  const failed = load('services/ai.ts', { '@/lib/receipt': receipt }, { fetch: async () => { attempts++; throw Error('offline'); } }); // ✅ 수정
  await assert.rejects(failed.recognizeReceipt(png), /offline/); assert.equal(attempts, 1); // ✅ 수정
}); // ✅ 수정

function database({ transactionFailure = false, fileFailure = false, commitThenFail = false, deniedEvent = false, loggedOut = false } = {}) { // ✅ 수정
  const calls = [], transactions = new Map(), files = new Map(), images = new Map(); // ✅ 수정
  let failedTxn = false, failedFile = false; // ✅ 수정
  const db = { // ✅ 수정
    auth: { getSession: async () => ({ data: { session: loggedOut ? null : { user: { id: 'user-a' } } } }) }, // ✅ 수정
    storage: { from(bucket) { return { upload: async (key, body, opts) => { calls.push({ kind: 'upload', bucket, key, opts }); if (images.has(key)) return { error: { statusCode: '409', message: 'exists' } }; images.set(key, body); return { error: null }; }, createSignedUrl: async (key) => ({ data: { signedUrl: 'https://private.test/' + key }, error: null }) }; } }, // ✅ 수정
    from(table) { // ✅ 수정
      const call = { table, filters: [], operation: 'select' }; calls.push(call); // ✅ 수정
      const q = { // ✅ 수정
        select() { return q; }, eq(key, value) { call.filters.push([key, value]); return q; }, // ✅ 수정
        insert(value) { call.operation = 'insert'; call.value = value; return q; }, // ✅ 수정
        update(value) { call.operation = 'update'; call.value = value; return q; }, // ✅ 수정
        single() { return execute(); }, maybeSingle() { return execute(); }, then(resolve, reject) { return execute().then(resolve, reject); } // ✅ 수정
      }; // ✅ 수정
      async function execute() { // ✅ 수정
        if (table === 'events') return deniedEvent ? { data: null, error: { message: 'event denied' } } : { data: { id: 'event-a' }, error: null }; // ✅ 수정
        const collection = table === 'files' ? files : transactions; // ✅ 수정
        if (call.operation === 'insert') { // ✅ 수정
          if (table === 'files' && fileFailure && !failedFile) { failedFile = true; return { error: { message: 'file failed' } }; } // ✅ 수정
          if (table === 'financial_transactions' && transactionFailure && !failedTxn) { failedTxn = true; return { error: { message: 'transaction failed' } }; } // ✅ 수정
          collection.set(call.value.id, call.value); // ✅ 수정
          if (table === 'financial_transactions' && commitThenFail) return { error: { message: 'response lost' } }; // ✅ 수정
          return { error: null }; // ✅ 수정
        } // ✅ 수정
        const key = call.filters.find(([k]) => k === 'id')?.[1]; // ✅ 수정
        if (call.operation === 'update') { Object.assign(collection.get(key), call.value); return { error: null }; } // ✅ 수정
        const found = collection.get(key); // ✅ 수정
        const org = call.filters.find(([k]) => k === 'org_id')?.[1]; // ✅ 수정
        return { data: found && found.org_id === org ? found : null, error: null }; // ✅ 수정
      } // ✅ 수정
      return q; // ✅ 수정
    } // ✅ 수정
  }; // ✅ 수정
  return { db, calls, transactions, files, images }; // ✅ 수정
} // ✅ 수정
function service(db) { return load('services/assoai.ts', { '@/lib/receipt': receipt, '@/lib/supabase': { supabase: db } }); } // ✅ 수정

test('receipt saves original proof and expense once, and retries reuse the same ID', async () => { // ✅ 수정
  const mock = database(); const api = service(mock.db); // ✅ 수정
  assert.equal(await api.saveReceiptExpense('org-a', id, png, input), id); // ✅ 수정
  assert.equal(await api.saveReceiptExpense('org-a', id, png, input), id); // ✅ 수정
  assert.equal(mock.transactions.size, 1); assert.equal(mock.files.size, 1); assert.equal(mock.images.size, 1); // ✅ 수정
  assert.equal(mock.transactions.get(id).receipt_id, id); // ✅ 수정
  assert.equal(mock.transactions.get(id).amount, 14000); // ✅ 수정
  assert.equal(mock.transactions.get(id).type, 'EXPENSE'); // ✅ 수정
  assert.equal(mock.transactions.get(id).created_by, 'user-a'); // ✅ 수정
  for (const call of mock.calls.filter(call => call.table && call.operation === 'select')) assert.ok(call.filters.some(([key, value]) => key === 'org_id' && value === 'org-a')); // ✅ 수정
  assert.match(await api.loadReceiptImage('org-a', id), /^https:\/\/private.test\//); // ✅ 수정
  await assert.rejects(api.loadReceiptImage('other-org', id)); // ✅ 수정
}); // ✅ 수정

test('failed transaction preserves proof and retry completes without a second upload', async () => { // ✅ 수정
  const mock = database({ transactionFailure: true }); const api = service(mock.db); // ✅ 수정
  await assert.rejects(api.saveReceiptExpense('org-a', id, png, input), /transaction failed/); // ✅ 수정
  await api.saveReceiptExpense('org-a', id, png, input); // ✅ 수정
  assert.equal(mock.transactions.size, 1); assert.equal(mock.files.size, 1); // ✅ 수정
  assert.equal(mock.calls.filter(call => call.kind === 'upload').length, 1); // ✅ 수정
}); // ✅ 수정

test('orphaned upload is recovered after metadata failure and uncertain commit is not duplicated', async () => { // ✅ 수정
  const mock = database({ fileFailure: true }); const api = service(mock.db); // ✅ 수정
  await assert.rejects(api.saveReceiptExpense('org-a', id, png, input), /file failed/); // ✅ 수정
  await api.saveReceiptExpense('org-a', id, png, input); // ✅ 수정
  assert.equal(mock.images.size, 1); assert.equal(mock.transactions.size, 1); // ✅ 수정
  const uncertain = database({ commitThenFail: true }); // ✅ 수정
  assert.equal(await service(uncertain.db).saveReceiptExpense('org-a', id, png, input), id); // ✅ 수정
  assert.equal(uncertain.transactions.size, 1); // ✅ 수정
}); // ✅ 수정

test('invalid fields, logged out users and cross-org events never upload or insert', async () => { // ✅ 수정
  const mock = database(); // ✅ 수정
  await assert.rejects(service(mock.db).saveReceiptExpense('org-a', id, png, { ...input, amount: '-1' })); // ✅ 수정
  assert.equal(mock.calls.length, 0); // ✅ 수정
  const loggedOut = database({ loggedOut: true }); await assert.rejects(service(loggedOut.db).saveReceiptExpense('org-a', id, png, input)); assert.equal(loggedOut.calls.length, 0); // ✅ 수정
  const denied = database({ deniedEvent: true }); await assert.rejects(service(denied.db).saveReceiptExpense('org-a', id, png, { ...input, eventId: 'other-org-event' }), /event denied/); // ✅ 수정
  assert.equal(denied.images.size, 0); assert.equal(denied.transactions.size, 0); // ✅ 수정
}); // ✅ 수정

function screenForm({ confirmed = false, photo = true, amount = '14000', pending = false } = {}) { // ✅ 수정
  const alerts = [], writes = [], routes = []; // ✅ 수정
  let hook = 0, finish; // ✅ 수정
  const seeds = { 0: photo ? { uri: 'file://receipt.png', base64: png } : null, 5: 'Cafe', 6: amount, 7: '2026-10-28', 8: '회의비', 11: confirmed }; // ✅ 수정
  const jsx = (type, props) => ({ type, props }); // ✅ 수정
  const component = load('app/budget/receipt.tsx', { // ✅ 수정
    react: { useState(initial) { const i = hook++; return [Object.hasOwn(seeds, i) ? seeds[i] : typeof initial === 'function' ? initial() : initial, () => {}]; }, useRef: current => ({ current }), useEffect() {} }, // ✅ 수정
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' }, // ✅ 수정
    'react-native': { StyleSheet: { create: value => value }, Platform: { OS: 'ios' }, Alert: { alert: (...args) => alerts.push(args) }, Pressable: 'Pressable', View: 'View', Text: 'Text' }, // ✅ 수정
    'expo-router': { useRouter: () => ({ replace: route => routes.push(route) }), useLocalSearchParams: () => ({}) }, // ✅ 수정
    '@expo/vector-icons': { Ionicons: 'Icon' }, '@/components/Screen': { Screen: 'Screen' }, // ✅ 수정
    '@/context/AssoAIProvider': { useAssoAI: () => ({ currentOrg: { id: 'org-a' }, session: { user: { id: 'user-a' } }, events: [], refresh: async () => {} }) }, // ✅ 수정
    '@/lib/receipt': receipt, // ✅ 수정
    '@/services/assoai': { saveReceiptExpense: async (...args) => { writes.push(args); if (pending) await new Promise(resolve => { finish = resolve; }); return id; } } // ✅ 수정
  }); // ✅ 수정
  const tree = component.default(); // ✅ 수정
  function find(node) { // ✅ 수정
    if (!node || typeof node !== 'object') return; // ✅ 수정
    if (Array.isArray(node)) { for (const item of node) { const found = find(item); if (found) return found; } return; } // ✅ 수정
    if (node.type === 'Pressable' && Array.isArray(node.props.children) && node.props.children.some(child => child?.props?.children === '지출로 등록')) return node; // ✅ 수정
    return find(node.props?.children); // ✅ 수정
  } // ✅ 수정
  const button = find(tree); assert.ok(button); // ✅ 수정
  return { button, alerts, writes, routes, finish: () => finish() }; // ✅ 수정
} // ✅ 수정

test('receipt screen requires photo and explicit confirmation before saving', async () => { // ✅ 수정
  for (const props of [{ confirmed: false }, { confirmed: true, photo: false }]) { // ✅ 수정
    const form = screenForm(props); assert.equal(form.button.props.disabled, true); // ✅ 수정
    await form.button.props.onPress(); assert.equal(form.writes.length, 0); // ✅ 수정
  } // ✅ 수정
  const invalid = screenForm({ confirmed: true, amount: '-1' }); // ✅ 수정
  await invalid.button.props.onPress(); assert.equal(invalid.writes.length, 0); assert.equal(invalid.alerts.length, 1); // ✅ 수정
}); // ✅ 수정

test('receipt screen blocks duplicate taps while persistence is pending', async () => { // ✅ 수정
  const form = screenForm({ confirmed: true, pending: true }); // ✅ 수정
  const first = form.button.props.onPress(); // ✅ 수정
  const second = form.button.props.onPress(); // ✅ 수정
  assert.equal(form.writes.length, 1); form.finish(); await Promise.all([first, second]); // ✅ 수정
  assert.equal(form.routes[0], '/budget'); // ✅ 수정
}); // ✅ 수정

test('OCR timeout is actionable without retrying another server', async () => { // ✅ 수정
  let calls = 0; // ✅ 수정
  const ai = load('services/ai.ts', {}, { fetch: async (_url, options) => { calls++; return await new Promise((_resolve, reject) => options.signal.addEventListener('abort', () => { const error = new Error('aborted'); error.name = 'AbortError'; reject(error); })); } }); // ✅ 수정
  await assert.rejects(ai.requestAi([], { allowFallback: false, timeoutMs: 5 }), /초과/); // ✅ 수정
  assert.equal(calls, 1); // ✅ 수정
}); // ✅ 수정
