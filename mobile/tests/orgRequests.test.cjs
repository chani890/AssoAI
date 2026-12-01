// ✅ 수정: 실제 계정이나 조직을 변경하지 않는 신청·승인 경계 테스트.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'); // ✅ 수정
const { test } = require('node:test'); // ✅ 수정
const path = require('node:path'); // ✅ 수정
const ts=require('typescript'); // ✅ 수정
const js=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../services/orgRequests.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText; // ✅ 수정
const request={id:'request-id',requester_user_id:'applicant-id',requester_email:'applicant@example.test',school_name:'테스트 학교',org_name:'테스트 학생회',org_type:'DEPT_COUNCIL',term_number:25,status:'PENDING',approved_org_id:null}; // ✅ 수정
function setup(plan,admin=true){ // ✅ 수정
 const ops=[];let pos=0; // ✅ 수정
 const client={auth:{getUser:async()=>({data:{user:{id:'reviewer-id',email:'reviewer@example.test',user_metadata:{display_name:'사용자'}}},error:null})},from(table){ // ✅ 수정
  const op={table,calls:[]};ops.push(op); // ✅ 수정
  const query=new Proxy({}, {get(_target,key){if(key==='then')return (resolve,reject)=>{const item=plan[pos++];if(!item)throw new Error('Unexpected query '+table);assert.equal(table,item.table);return Promise.resolve({data:item.data??null,error:item.error??null}).then(resolve,reject)};return (...args)=>{op.calls.push([key,...args]);return query}}});return query; // ✅ 수정
 }}; // ✅ 수정
 const ctx={exports:{},require:()=>({supabase:client}),Date,Error};vm.createContext(ctx);vm.runInContext(js,ctx);return {api:ctx.exports,ops,done(){assert.equal(pos,plan.length)}}; // ✅ 수정
} // ✅ 수정
const auth={table:'profiles',data:{is_platform_admin:true}}; // ✅ 수정
async function check(name,fn){ await test(name, fn); } // ✅ 수정
(async()=>{ // ✅ 수정
 await check('ordinary users cannot review applications',async()=>{const t=setup([{table:'profiles',data:{is_platform_admin:false}}]);await assert.rejects(t.api.reviewOrgCreationRequest('x','APPROVED',''),/관리자/);t.done()}); // ✅ 수정
 await check('applicants can read only their own requests',async()=>{const t=setup([{table:'org_creation_requests',data:[]}]);await t.api.loadOrgCreationRequests(false);assert.ok(t.ops[0].calls.some(c=>c[0]==='eq'&&c[1]==='requester_user_id'&&c[2]==='reviewer-id'));t.done()}); // ✅ 수정
 await check('invalid form input never creates requests',async()=>{const t=setup([]);for(const term of ['0','1.5','abc','1000'])await assert.rejects(t.api.submitOrgCreationRequest({school:'테스트 학교',name:'테스트 학생회',type:'DEPT_COUNCIL',term}),/기수/);t.done()}); // ✅ 수정
 await check('duplicate pending applications are rejected',async()=>{const t=setup([{table:'org_creation_requests',data:[{id:'old'}]}]);await assert.rejects(t.api.submitOrgCreationRequest({school:'테스트 학교',name:'테스트 학생회',type:'DEPT_COUNCIL',term:'1'}),/이미 승인|대기/);t.done()}); // ✅ 수정
 await check('submissions derive applicant identity from authenticated user',async()=>{const t=setup([{table:'org_creation_requests',data:[]},{table:'org_creation_requests',data:{...request,status:'PENDING'}}]);await t.api.submitOrgCreationRequest({school:' 테스트 학교 ',name:' 테스트 학생회 ',type:'DEPT_COUNCIL',term:'25'});const payload=t.ops[1].calls.find(c=>c[0]==='insert')[1];assert.equal(payload.requester_user_id,'reviewer-id');assert.equal(payload.status,'PENDING');assert.equal(payload.school_name,'테스트 학교');t.done()}); // ✅ 수정
 await check('rejection requires a reason',async()=>{const t=setup([auth]);await assert.rejects(t.api.reviewOrgCreationRequest('x','REJECTED',' '),/반려 사유/);t.done()}); // ✅ 수정
 await check('rejection does not create organizations or memberships',async()=>{const t=setup([auth,{table:'org_creation_requests',data:request},{table:'org_creation_requests',data:{...request,status:'REJECTED'}}]);await t.api.reviewOrgCreationRequest('request-id','REJECTED','학교명 확인 필요');assert.ok(t.ops.every(o=>!['orgs','org_memberships'].includes(o.table)));assert.ok(t.ops.at(-1).calls.some(c=>c[0]==='eq'&&c[1]==='status'&&c[2]==='PENDING'));t.done()}); // ✅ 수정
 await check('already processed requests cannot be approved twice',async()=>{const t=setup([auth,{table:'org_creation_requests',data:{...request,status:'APPROVED'}}]);await assert.rejects(t.api.reviewOrgCreationRequest('request-id','APPROVED',''),/이미 처리/);t.done()}); // ✅ 수정
 await check('approval creates organization and approved owner before marking request approved',async()=>{const t=setup([auth,{table:'org_creation_requests',data:request},{table:'orgs',data:[]},{table:'orgs'},{table:'org_creation_requests',data:{id:'request-id'}},{table:'org_memberships',data:null},{table:'org_memberships'},{table:'org_creation_requests',data:{...request,status:'APPROVED'}}]);await t.api.reviewOrgCreationRequest('request-id','APPROVED','');const org=t.ops.find(o=>o.table==='orgs'&&o.calls.some(c=>c[0]==='insert')).calls.find(c=>c[0]==='insert')[1];const member=t.ops.find(o=>o.table==='org_memberships'&&o.calls.some(c=>c[0]==='insert')).calls.find(c=>c[0]==='insert')[1];assert.equal(org.id,'request-id');assert.equal(member.user_id,'applicant-id');assert.equal(member.role,'OWNER');assert.equal(member.status,'APPROVED');t.done()}); // ✅ 수정
 await check('retry after interrupted approval reuses existing organization and owner',async()=>{const t=setup([auth,{table:'org_creation_requests',data:{...request,approved_org_id:'request-id'}},{table:'orgs',data:[{id:'request-id',created_by:'applicant-id'}]},{table:'org_creation_requests',data:{id:'request-id'}},{table:'org_memberships',data:{role:'OWNER',status:'APPROVED'}},{table:'org_creation_requests',data:{...request,status:'APPROVED'}}]);await t.api.reviewOrgCreationRequest('request-id','APPROVED','');assert.ok(t.ops.every(o=>!o.calls.some(c=>c[0]==='insert')));t.done()}); // ✅ 수정
 await check('different organization with same name blocks approval',async()=>{const t=setup([auth,{table:'org_creation_requests',data:request},{table:'orgs',data:[{id:'other-org',created_by:'other-user'}]}]);await assert.rejects(t.api.reviewOrgCreationRequest('request-id','APPROVED',''),/같은 이름/);t.done()}); // ✅ 수정

})().catch(e=>{console.error(e);process.exit(1)}); // ✅ 수정
