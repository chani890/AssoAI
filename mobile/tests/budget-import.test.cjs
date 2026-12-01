const { test } = require('node:test'); // ✅ 수정
const assert = require('node:assert/strict'); // ✅ 수정
const fs = require('node:fs'); // ✅ 수정
const path = require('node:path'); // ✅ 수정
const vm = require('node:vm'); // ✅ 수정
const ts = require('typescript'); // ✅ 수정
const XLSX = require('xlsx'); // ✅ 수정

function load(relative, imports) { // ✅ 수정
  const box = { exports: {}, require: name => imports[name], Map, Set, Date, Number, String, Error, JSON, Promise }; // ✅ 수정
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', relative), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText, box); // ✅ 수정
  return box.exports; // ✅ 수정
} // ✅ 수정
const parser = load('lib/budgetImport.ts', { xlsx: XLSX }); // ✅ 수정
const header = ['일자', '거래내역', '금액', '수입지출', '항목', '행사명', '결제수단', '증빙', '태그']; // ✅ 수정
const source = ['2026-03-03', '입학식 안내책자 (75 × 1,800원)', 135000, '지출', '인쇄비', '입학식', '카드', 'Y', '신입생,홍보']; // ✅ 수정
function file(rows, { date1904 = false, extra = null, bookType = 'xlsx' } = {}) { // ✅ 수정
  const book = XLSX.utils.book_new(); // ✅ 수정
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), '거래내역'); // ✅ 수정
  if (extra) XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(extra), '예산 요약'); // ✅ 수정
  if (date1904) book.Workbook = { WBProps: { date1904: true } }; // ✅ 수정
  return XLSX.write(book, { type: 'base64', bookType }); // ✅ 수정
} // ✅ 수정

test('reads standard columns, title rows, numeric money and ignores summary and department', () => { // ✅ 수정
  const [row] = parser.parseBudgetWorkbook(file([['학생회 예산'], [...header, '부서'], [...source, '사무국']], { extra: [['연도', '수입', '지출'], [2026, 1000, 500]] })); // ✅ 수정
  assert.equal(row.date, '2026-03-03'); assert.equal(row.amount, 135000); assert.equal(row.event, '입학식'); // ✅ 수정
  assert.equal(row.type, 'EXPENSE'); assert.equal(row.tags.join(','), '신입생,홍보'); assert.equal(row.department, undefined); // ✅ 수정
}); // ✅ 수정
test('Excel dates preserve day for both date systems and leap day', () => { // ✅ 수정
  assert.equal(parser.parseBudgetWorkbook(file([header, [46084, ...source.slice(1)]]))[0].date, '2026-03-03'); // ✅ 수정
  assert.equal(parser.parseBudgetWorkbook(file([header, [44622, ...source.slice(1)]], { date1904: true }))[0].date, '2026-03-03'); // ✅ 수정
  assert.equal(parser.parseBudgetWorkbook(file([header, ['2024.2.29', ...source.slice(1)]]))[0].date, '2024-02-29'); // ✅ 수정
}); // ✅ 수정
test('legacy .xls and multiple yearly sheets retain every transaction', () => { // ✅ 수정
  const legacy = parser.parseBudgetWorkbook(file([header, source], { bookType: 'biff8' })); // ✅ 수정
  assert.equal(legacy.length, 1); assert.equal(legacy[0].amount, 135000); // ✅ 수정
  const combined = parser.parseBudgetWorkbook(file([header, source], { extra: [header, ['2025-03-03', ...source.slice(1)]] })); // ✅ 수정
  assert.equal(combined.length, 2); assert.equal(combined[1].date, '2025-03-03'); // ✅ 수정
}); // ✅ 수정
test('one invalid row rejects the entire workbook with its row number', () => { // ✅ 수정
  for (const bad of [ ['2026-02-29', ...source.slice(1)], [...source.slice(0, 2), 'abc', ...source.slice(3)], [...source.slice(0, 3), '오류', ...source.slice(4)] ]) { // ✅ 수정
    assert.throws(() => parser.parseBudgetWorkbook(file([header, source, bad])), /거래내역 3행/); // ✅ 수정
  } // ✅ 수정
  assert.throws(() => parser.parseBudgetWorkbook(file([['일자','거래내역','금액'],source])), /수입지출/); // ✅ 수정
}); // ✅ 수정
test('currency-formatted amounts and expense signs normalize without injecting event tags', () => { // ✅ 수정
  const row = [...source]; row[2] = '-135,000원'; row[8] = '#식비|__event:잘못된행사/시험'; // ✅ 수정
  const result = parser.parseBudgetWorkbook(file([header,row]))[0]; // ✅ 수정
  assert.equal(result.amount,135000); assert.equal(result.tags.join(','),'식비,시험'); // ✅ 수정
}); // ✅ 수정
test('duplicate reconciliation preserves the multiplicity of legitimate identical purchases', () => { // ✅ 수정
  const row = parser.parseBudgetWorkbook(file([header, source]))[0]; // ✅ 수정
  assert.equal(parser.excludeExistingBudgetRows([row,row], [row]).length, 1); // ✅ 수정
  assert.equal(parser.excludeExistingBudgetRows([row,row], [row,row]).length, 0); // ✅ 수정
  assert.equal(parser.excludeExistingBudgetRows([{...row, amount: 120000}], [row]).length,1); // ✅ 수정
  assert.equal(parser.excludeExistingBudgetRows([row], [{...row, proof:'N',tags:['추가태그']}]).length,0); // ✅ 수정
}); // ✅ 수정

function service({ existing = [], eventError = null, insertError = null } = {}) { // ✅ 수정
  const writes=[], scopes=[]; // ✅ 수정
  const db = { // ✅ 수정
    auth: { getSession: async () => ({ data: { session: { user: { id:'member-a' } } }, error:null }) }, // ✅ 수정
    from(table) { // ✅ 수정
      assert.ok(['events','financial_transactions'].includes(table)); // ✅ 수정
      return { // ✅ 수정
        select() { return this; }, // ✅ 수정
        eq(key,value) { scopes.push([table,key,value]); return Promise.resolve({ data: [{ id:'event-2025',name:'입학식',year:2025 }, {id:'event-2026',name:'입학식',year:2026}], error:eventError }); }, // ✅ 수정
        async insert(values) { writes.push(values); return {error:insertError}; } // ✅ 수정
      }; // ✅ 수정
    } // ✅ 수정
  }; // ✅ 수정
  return { writes,scopes, api:load('services/budgetImport.ts', { // ✅ 수정
    '@/lib/supabase': {supabase:db}, '@/lib/budgetImport':parser, // ✅ 수정
    '@/services/assoai': { loadBudgetTransactions: async orgId => { assert.equal(orgId,'org-a'); return existing; } } // ✅ 수정
  }) }; // ✅ 수정
} // ✅ 수정
test('one atomic insert scopes every transaction to the selected org and matches event year', async () => { // ✅ 수정
  const row=parser.parseBudgetWorkbook(file([header,source]))[0]; const s=service(); // ✅ 수정
  const result=await s.api.importBudgetTransactions('org-a',[row]); // ✅ 수정
  assert.equal(result.imported,1); assert.equal(s.writes.length,1); // ✅ 수정
  const payload=s.writes[0][0]; // ✅ 수정
  assert.equal(payload.org_id,'org-a');assert.equal(payload.created_by,'member-a');assert.equal(payload.event_id,'event-2026'); // ✅ 수정
  assert.ok(payload.tags.includes('__event:입학식'));assert.equal(payload.dept_name,undefined);assert.equal(payload.receipt_required,false); // ✅ 수정
  assert.deepEqual(s.scopes,[['events','org_id','org-a']]); // ✅ 수정
}); // ✅ 수정
test('reupload skips already saved rows and a failed insert never returns success', async () => { // ✅ 수정
  const row=parser.parseBudgetWorkbook(file([header,source]))[0]; // ✅ 수정
  const existing=[{...row,dateRaw:row.date,eventId:'event-2026',tags:[...row.tags,'__event:입학식']}]; // ✅ 수정
  const s=service({existing}); const result=await s.api.importBudgetTransactions('org-a',[row]); // ✅ 수정
  assert.equal(result.imported,0);assert.equal(result.skipped,1);assert.equal(s.writes.length,0); // ✅ 수정
  const denied=service({insertError:{message:'permission denied'}}); // ✅ 수정
  await assert.rejects(denied.api.importBudgetTransactions('org-a',[row]),/permission denied/); // ✅ 수정
  const unavailable=service({eventError:{message:'org access denied'}}); // ✅ 수정
  await assert.rejects(unavailable.api.importBudgetTransactions('org-a',[row]),/org access denied/);assert.equal(unavailable.writes.length,0); // ✅ 수정
}); // ✅ 수정
test('generated two-year workbook imports every ledger row and reconciles to the workbook totals', () => { // ✅ 수정
  const dir=path.join(__dirname,'../../outputs/student-budget-2025-2026'); // ✅ 수정
  const parsed=parser.parseBudgetWorkbook(fs.readFileSync(path.join(dir,'2025-2026_학생회_예산원장_가상데이터.xlsx')).toString('base64')); // ✅ 수정
  const expected=JSON.parse(fs.readFileSync(path.join(dir,'validation.json'),'utf8')); // ✅ 수정
  assert.equal(parsed.length,expected.count); // ✅ 수정
  for(const year of ['2025','2026']) { // ✅ 수정
    const rows=parsed.filter(row=>row.date.startsWith(year)); // ✅ 수정
    assert.equal(rows.length,expected.year[year].count); // ✅ 수정
    assert.equal(rows.filter(row=>row.type==='INCOME').reduce((s,r)=>s+r.amount,0),expected.year[year].income); // ✅ 수정
    assert.equal(rows.filter(row=>row.type==='EXPENSE').reduce((s,r)=>s+r.amount,0),expected.year[year].expense); // ✅ 수정
    assert.equal(rows.filter(row=>row.event==='MT' && row.type==='EXPENSE').reduce((s,r)=>s+r.amount,0),4000000); // ✅ 수정
    assert.equal(rows.filter(row=>row.event==='졸업작품전시회' && row.type==='EXPENSE').reduce((s,r)=>s+r.amount,0),3000000); // ✅ 수정
  } // ✅ 수정
  assert.ok(parsed.every(row=>!JSON.stringify(row).includes('사무국') && !JSON.stringify(row).includes('한빛'))); // ✅ 수정
  assert.equal(expected.endingBalance,5540690); // ✅ 수정
}); // ✅ 수정

function resetService({ loggedIn = true, error = null, silentDenial = false } = {}) { // ✅ 수정
  let records=[{id:'a',org_id:'org-a'},{id:'b',org_id:'org-b'}]; const calls=[]; // ✅ 수정
  const api=load('services/budgetImport.ts',{ // ✅ 수정
    '@/lib/budgetImport':parser, // ✅ 수정
    '@/lib/supabase':{supabase:{ // ✅ 수정
      auth:{getSession:async()=>({data:{session:loggedIn?{user:{id:'member-a'}}:null}})}, // ✅ 수정
      from(table){assert.equal(table,'financial_transactions');return{delete(){return{async eq(key,orgId){ // ✅ 수정
        assert.equal(key,'org_id');calls.push(orgId); // ✅ 수정
        if(!error && !silentDenial) records=records.filter(row=>row.org_id!==orgId); // ✅ 수정
        return{error}; // ✅ 수정
      }}}};} // ✅ 수정
    }}, // ✅ 수정
    '@/services/assoai':{loadBudgetTransactions:async orgId=>records.filter(row=>row.org_id===orgId)} // ✅ 수정
  }); // ✅ 수정
  return {api,calls,records:()=>records}; // ✅ 수정
} // ✅ 수정
test('reset deletes only the selected org ledger and never touches files',async()=>{ // ✅ 수정
  const s=resetService();await s.api.resetBudgetTransactions('org-a'); // ✅ 수정
  assert.deepEqual(s.calls,['org-a']);assert.equal(s.records().length,1);assert.equal(s.records()[0].org_id,'org-b'); // ✅ 수정
}); // ✅ 수정
test('reset rejects missing org, logged-out users, denied deletes and silent RLS filtering',async()=>{ // ✅ 수정
  const s=resetService();await assert.rejects(s.api.resetBudgetTransactions(''),/조직/);assert.equal(s.calls.length,0); // ✅ 수정
  const guest=resetService({loggedIn:false});await assert.rejects(guest.api.resetBudgetTransactions('org-a'),/로그인/);assert.equal(guest.calls.length,0); // ✅ 수정
  const denied=resetService({error:{message:'permission denied'}});await assert.rejects(denied.api.resetBudgetTransactions('org-a'),/permission denied/);assert.equal(denied.records().length,2); // ✅ 수정
  const silent=resetService({silentDenial:true});await assert.rejects(silent.api.resetBudgetTransactions('org-a'),/비워지지/); // ✅ 수정
}); // ✅ 수정

function resetScreen({ pending = false } = {}) { // ✅ 수정
  const alerts=[],writes=[],refs=[];let finish; // ✅ 수정
  const jsx=(type,props)=>({type,props}); // ✅ 수정
  const component=load('app/(tabs)/budget.tsx',{ // ✅ 수정
    'react/jsx-runtime':{jsx,jsxs:jsx}, // ✅ 수정
    react:{useState:value=>[value,()=>{}],useMemo:fn=>fn(),useRef:value=>{const ref={current:value};refs.push(ref);return ref;}}, // ✅ 수정
    'react-native':{StyleSheet:{create:value=>value},Platform:{OS:'ios'},Alert:{alert:(...args)=>alerts.push(args)},Pressable:'Pressable',View:'View',Text:'Text',ScrollView:'ScrollView',TextInput:'TextInput',Modal:'Modal'}, // ✅ 수정
    'expo-router':{useRouter:()=>({push(){}})},'@expo/vector-icons':{Ionicons:'Icon'},'expo-file-system/legacy':{}, // ✅ 수정
    '@/components/Screen':{Screen:'Screen'},'@/constants/theme':load('constants/theme.ts',{}),'@/lib/budgetImport':parser, // ✅ 수정
    '@/context/AssoAIProvider':{useAssoAI:()=>({currentOrg:{id:'org-a',name:'학생회'},events:[],budgetTransactions:[{id:'a',type:'EXPENSE',amount:1000,tags:[],category:'식비',proof:'Y',dateRaw:'2026-03-03',date:'2026-03-03',title:'간식'}],refresh:async()=>{}})}, // ✅ 수정
    '@/services/budgetImport':{resetBudgetTransactions:async orgId=>{writes.push(orgId);if(pending)await new Promise(resolve=>{finish=resolve;});}} // ✅ 수정
  }); // ✅ 수정
  function find(node){if(!node||typeof node!=='object')return;if(Array.isArray(node)){for(const child of node){const result=find(child);if(result)return result;}return;}if(node.props?.accessibilityLabel==='현재 조직 예산 초기화')return node;return find(node.props?.children);} // ✅ 수정
  const button=find(component.default());assert.ok(button); // ✅ 수정
  return{button,alerts,writes,refs,finish:()=>finish()}; // ✅ 수정
} // ✅ 수정
test('reset screen requires confirmation, blocks repeat taps, and rejects a changed org',async()=>{ // ✅ 수정
  const screen=resetScreen({pending:true});screen.button.props.onPress();assert.equal(screen.writes.length,0); // ✅ 수정
  const confirm=screen.alerts[0][2].find(action=>action.style==='destructive');assert.ok(confirm); // ✅ 수정
  const first=confirm.onPress();const second=confirm.onPress();assert.equal(screen.writes.length,1);screen.finish();await Promise.all([first,second]); // ✅ 수정
  const changed=resetScreen();changed.button.props.onPress();changed.refs[0].current='org-b'; // ✅ 수정
  await changed.alerts[0][2].find(action=>action.style==='destructive').onPress();assert.equal(changed.writes.length,0); // ✅ 수정
}); // ✅ 수정
