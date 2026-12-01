const { test } = require('node:test'); // ✅ 수정
const assert = require('node:assert/strict'); // ✅ 수정
const fs = require('node:fs'); // ✅ 수정
const path = require('node:path'); // ✅ 수정
const vm = require('node:vm'); // ✅ 수정
const source = fs.readFileSync(process.env.ASSOAI_CLASSIFY_SOURCE || path.join(__dirname, '../../src/js/render/inbox.js'), 'utf8'); // ✅ 수정
function setup({events = [], fail = false, pending = false} = {}) { // ✅ 수정
  const elements = {}, writes = [], invalidations = []; let finish, org = 'org-a', html = ''; // ✅ 수정
  function node(value = '') { return { value, dataset:{}, disabled:false, textContent:'', tagName:'LABEL', options:[], focus(){this.focused=true;}, classList:{hidden:true,add(){this.hidden=true;},remove(){this.hidden=false;}}, appendChild(option){this.options.push(option);if(option.selected)this.value=option.value;}, set innerHTML(value){this.options=[];this.value='';}, get innerHTML(){return '';} }; } // ✅ 수정
  for (const id of ['classify-year','classify-event','classify-new-event-name','classify-new-event-start','classify-new-event-end','classify-new-event-error','classify-event-feedback','classify-new-event-panel','classify-new-event-save','classify-submit','classify-event-label']) elements[id]=node(); // ✅ 수정
  elements['classify-year'].value='2026';elements['classify-new-event-name'].value='시험기간 간식이벤트'; // ✅ 수정
  const context = {console:{log(){},warn(){},error(){}},EVENTS:events,MOCK_FILES:[{id:'file-a',event_id:events[0]?.id}],MEETING_BOX_SELECT_VALUE:'__meeting_box__', // ✅ 수정
    document:{getElementById:id=>elements[id],createElement:()=>node()}, // ✅ 수정
    getCurrentOrgId:()=>org,filterYearlyRecordEvents:values=>values,isFileClassifiedToMeetingBox:()=>false, // ✅ 수정
    escapeHtml:value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'), // ✅ 수정
    openModal:(title,value)=>{html=value;}, invalidateCache:name=>invalidations.push(name), // ✅ 수정
    createEvent:async data=>{writes.push(data);if(pending)await new Promise(resolve=>{finish=resolve;});if(fail)throw new Error('permission denied');return {id:'new-a',...data};} // ✅ 수정
  }; // ✅ 수정
  context.window=context;vm.createContext(context);vm.runInContext(source,context); // ✅ 수정
  return {api:context,elements,writes,events,invalidations,finish:()=>finish(),setOrg:value=>{org=value;},html:()=>html}; // ✅ 수정
} // ✅ 수정
test('adds an org-scoped event for the selected year and selects its DB id',async()=>{ // ✅ 수정
  const s=setup();s.api.showClassifyEventCreator();const saved=await s.api.createClassifyEventBox(); // ✅ 수정
  assert.equal(s.writes.length,1);assert.equal(s.writes[0].org_id,'org-a');assert.equal(s.writes[0].year,2026);assert.equal(s.writes[0].start_date,null);assert.equal(s.writes[0].end_date,null); // ✅ 수정
  assert.equal(saved.id,'new-a');assert.equal(s.elements['classify-event'].value,'new-a');assert.equal(s.events.length,1); // ✅ 수정
  assert.equal(s.elements['classify-new-event-panel'].classList.hidden,true);assert.deepEqual(s.invalidations,['EVENTS']); // ✅ 수정
}); // ✅ 수정
test('reuses a same-year same-name event but allows the same name in a different year',async()=>{ // ✅ 수정
  const existing={id:'old-a',name:'시험기간  간식이벤트',year:2026,event_type:'OTHER'}; // ✅ 수정
  const s=setup({events:[existing]});await s.api.createClassifyEventBox();assert.equal(s.writes.length,0);assert.equal(s.elements['classify-event'].value,'old-a'); // ✅ 수정
  const previous=setup({events:[{...existing,year:2025}]});await previous.api.createClassifyEventBox();assert.equal(previous.writes.length,1); // ✅ 수정
}); // ✅ 수정
test('invalid name/year and missing org never reach the create API',async()=>{ // ✅ 수정
  for(const [id,value] of [['classify-new-event-name','  '],['classify-new-event-name','x'.repeat(81)],['classify-year','2026.5'],['classify-year','__new_year__']]){ // ✅ 수정
    const s=setup();s.elements[id].value=value;await s.api.createClassifyEventBox();assert.equal(s.writes.length,0);assert.ok(s.elements['classify-new-event-error'].textContent); // ✅ 수정
  } // ✅ 수정
  const s=setup();s.setOrg(null);await s.api.createClassifyEventBox();assert.equal(s.writes.length,0); // ✅ 수정
}); // ✅ 수정
test('cancel restores the previous selection without creating an event',()=>{ // ✅ 수정
  const s=setup();s.elements['classify-event'].value='previous';s.api.showClassifyEventCreator();assert.equal(s.elements['classify-event'].value,'__new_event__'); // ✅ 수정
  s.api.hideClassifyEventCreator();assert.equal(s.elements['classify-event'].value,'previous');assert.equal(s.writes.length,0); // ✅ 수정
}); // ✅ 수정
test('blocks repeated writes and classification while a create request is pending',async()=>{ // ✅ 수정
  const s=setup({pending:true});const first=s.api.createClassifyEventBox();await s.api.createClassifyEventBox(); // ✅ 수정
  assert.equal(s.writes.length,1);assert.equal(s.elements['classify-submit'].disabled,true);assert.equal(s.elements['classify-year'].disabled,true); // ✅ 수정
  s.finish();await first;assert.equal(s.elements['classify-submit'].disabled,false); // ✅ 수정
}); // ✅ 수정
test('a failed create preserves the name for retry and never adds a local event',async()=>{ // ✅ 수정
  const s=setup({fail:true});const result=await s.api.createClassifyEventBox();assert.equal(result,null);assert.equal(s.events.length,0); // ✅ 수정
  assert.equal(s.elements['classify-new-event-name'].value,'시험기간 간식이벤트');assert.match(s.elements['classify-new-event-error'].textContent,/permission denied/);assert.equal(s.elements['classify-new-event-save'].disabled,false); // ✅ 수정
}); // ✅ 수정
test('a response after switching org never enters the new org event list',async()=>{ // ✅ 수정
  const s=setup({pending:true});const job=s.api.createClassifyEventBox();s.setOrg('org-b');s.finish();await job;assert.equal(s.events.length,0);assert.equal(s.invalidations.length,0); // ✅ 수정
}); // ✅ 수정
test('free-text event names are escaped when reopening the classifier',()=>{ // ✅ 수정
  const s=setup({events:[{id:'event-a',name:'<img src=x onerror=alert(1)>',year:2026,event_type:'OTHER'}]}); // ✅ 수정
  s.api.openClassifyFileModal('file-a','sample.txt');assert.ok(s.html().includes('&lt;img'));assert.ok(!s.html().includes('<img src=x')); // ✅ 수정
}); // ✅ 수정

test('classification stores explicit event dates and rejects invalid or reversed ranges',async()=>{ // ✅ 수정
  const s=setup();s.elements['classify-new-event-start'].value='2026-04-04';s.elements['classify-new-event-end'].value='2026-04-05'; // ✅ 수정
  await s.api.createClassifyEventBox();assert.equal(s.writes[0].start_date,'2026-04-04');assert.equal(s.writes[0].end_date,'2026-04-05'); // ✅ 수정
  for(const [start,end] of [['2026-02-30',''],['2025-04-04',''],['2026-04-04','2026-04-03'],['','2026-04-04']]){ // ✅ 수정
    const bad=setup();bad.elements['classify-new-event-start'].value=start;bad.elements['classify-new-event-end'].value=end;await bad.api.createClassifyEventBox();assert.equal(bad.writes.length,0);assert.ok(bad.elements['classify-new-event-error'].textContent); // ✅ 수정
  } // ✅ 수정
}); // ✅ 수정
