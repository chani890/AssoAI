// ✅ 수정: 모바일 답변 형식 일치, HTML 안전성, 주요 메뉴 연결 검증.
const {test}=require('node:test'); // ✅ 수정
const assert=require('node:assert/strict'); // ✅ 수정
const fs=require('node:fs'); // ✅ 수정
const path=require('node:path'); // ✅ 수정
const vm=require('node:vm'); // ✅ 수정
const root=path.join(__dirname,'..'); // ✅ 수정
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c])); // ✅ 수정
function load(){ // ✅ 수정
 const box={window:{},escapeHtml:escape,icon:()=>'<svg></svg>'}; // ✅ 수정
 vm.createContext(box);vm.runInContext(fs.readFileSync(path.join(root,'src/js/ai-answer.js'),'utf8'),box); // ✅ 수정
 const chat=fs.readFileSync(path.join(root,'src/js/render/chat.js'),'utf8'); // ✅ 수정
 vm.runInContext(chat.slice(0,chat.indexOf('window.openChatSource')),box);return box; // ✅ 수정
} // ✅ 수정
test('structured answer renders headings, Markdown tables, numbered steps and inline emphasis',()=>{ // ✅ 수정
 const b=load();const out=b.renderMessageBody('## 준비 현황\n\n**확정**된 항목입니다.\n\n|항목|금액|\n|---|---:|\n|물품|10,000원|\n\n1. 자료 확인\n2. 담당자 공유\n\n- `예산` 점검'); // ✅ 수정
 for(const token of ['<h4>준비 현황','<table','<th scope="col">항목','10,000원','<ol','asso-answer-step','<strong>확정</strong>','<code>예산</code>'])assert.ok(out.includes(token),token); // ✅ 수정
}); // ✅ 수정
test('plain and legacy source labels are extracted and deduplicated',()=>{ // ✅ 수정
 const b=load();const out=b.parseChatMessageSources('답변\n출처: 회의록.pdf, 예산.xlsx\n📄 출처: 회의록.pdf\n💰 출처: 예산 관리 DB'); // ✅ 수정
 assert.equal(out.body,'답변');assert.deepEqual(Array.from(out.sources),['회의록.pdf','예산.xlsx','예산 관리 DB']); // ✅ 수정
}); // ✅ 수정
test('untrusted HTML in AI prose and table cells remains text',()=>{ // ✅ 수정
 const b=load();const out=b.renderMessageBody('## <img src=x onerror=alert(1)>\n|항목|값|\n|---|---|\n|<script>alert(1)</script>|**안전**|'); // ✅ 수정
 assert.ok(!out.includes('<script>'));assert.ok(!out.includes('<img '));assert.ok(out.includes('&lt;script&gt;')); // ✅ 수정
}); // ✅ 수정
test('user messages never interpret Markdown or HTML as assistant UI',()=>{ // ✅ 수정
 const b=load();const out=b.renderChatMessageContent({role:'user',text:'**텍스트** <img src=x>'});assert.ok(out.includes('**텍스트**'));assert.ok(!out.includes('<img'));assert.ok(!out.includes('<strong>')); // ✅ 수정
}); // ✅ 수정
test('system data source is a label while document sources open the document',()=>{ // ✅ 수정
 const b=load();const out=b.renderSourceCards(['예산 관리 DB','회의록.pdf']);assert.ok(out.includes('<span>'));assert.ok(out.includes('data-source-name="회의록.pdf"'));assert.ok(!out.includes('data-source-name="예산 관리 DB"')); // ✅ 수정
}); // ✅ 수정
test('empty and simple assistant answers do not invent headings',()=>{ // ✅ 수정
 const b=load();assert.equal(b.renderMessageBody(''),'');assert.equal(b.renderMessageBody('안녕하세요.'),'<p>안녕하세요.</p>'); // ✅ 수정
}); // ✅ 수정
test('mobile navigation preserves five primary routes and admin access remains separate',()=>{ // ✅ 수정
 const elements={app:{dataset:{}},'web-bottom-nav':{innerHTML:''}}; // ✅ 수정
 const box={window:{isPlatformOnlyMode:()=>false},document:{getElementById:id=>elements[id],addEventListener(){}},activeTab:'ai-assistant',icon:()=>'<svg></svg>'}; // ✅ 수정
 vm.createContext(box);vm.runInContext(fs.readFileSync(path.join(root,'src/js/render/mobile-shell.js'),'utf8'),box);box.renderMobileBottomNav(); // ✅ 수정
 assert.equal((elements['web-bottom-nav'].innerHTML.match(/<button/g)||[]).length,5);assert.ok(elements['web-bottom-nav'].innerHTML.includes('aria-current="page"'));assert.ok(!elements['web-bottom-nav'].innerHTML.includes('platform-admin')); // ✅ 수정
 box.window.isPlatformOnlyMode=()=>true;box.renderMobileBottomNav();assert.ok(elements['web-bottom-nav'].innerHTML.includes('platform-requests'));assert.ok(!elements['web-bottom-nav'].innerHTML.includes("switchTab('inbox')")); // ✅ 수정
}); // ✅ 수정
test('AI request uses the mobile-style table/steps guide and retains grounding rules', async()=>{ // ✅ 수정
    const b=load(); b.window.location={hostname:'localhost'}; b.window.ENV={}; // ✅ 수정
    vm.runInContext(fs.readFileSync(path.join(root,'config/openai-config.js'),'utf8'),b); // ✅ 수정
    const client=new b.window.AssoAIClient(); let request; // ✅ 수정
    client.request=async(route,payload)=>{request=payload;return {choices:[{message:{content:'검사 완료'}}]};}; // ✅ 수정
    await client.chat('지출을 정리해줘','BUDGET',[]); // ✅ 수정
    assert.ok(request.messages[0].content.includes('Markdown 표')); // ✅ 수정
    assert.ok(request.messages[0].content.includes('번호 단계')); // ✅ 수정
    assert.ok(request.messages[0].content.includes('파일명, 제목, 태그만 보고')); // ✅ 수정
    assert.equal(request.temperature,0.35); // ✅ 수정
}); // ✅ 수정
