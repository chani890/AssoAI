# 🔒 조직별 데이터 격리 (Multi-tenancy) 가이드

## 📋 개요

AssoAI는 **멀티테넌시(Multi-tenancy)** 아키텍처를 사용하여 여러 학생회 조직이 하나의 시스템을 공유하면서도 **데이터가 완전히 격리**되도록 설계되었습니다.

---

## 🎯 보안 목표

1. ✅ **조직별 완전 격리**: A 학생회는 B 학생회 데이터를 절대 볼 수 없음
2. ✅ **RAG 검색 격리**: AI 챗봇이 다른 조직의 문서를 검색하지 않음
3. ✅ **임베딩 격리**: 파일 청크(file_chunks)도 조직별로 분리
4. ✅ **조직 전환 안전성**: 조직 전환 시 모든 캐시 초기화

---

## 🏗️ 아키텍처

### 1. 데이터베이스 구조

```sql
-- 모든 주요 테이블에 org_id 컬럼 포함
orgs (id, school_name, org_name, ...)
  ↓
├─ org_memberships (org_id, user_id, role, status)
├─ files (org_id, original_name, ...)
├─ file_chunks (org_id, file_id, content, embedding)  -- 🆕 추가됨
├─ events (org_id, name, ...)
├─ financial_transactions (org_id, amount, ...)
└─ chat_messages (org_id, content, ...)
```

### 2. RLS (Row Level Security) 정책

모든 테이블에 **RLS 정책**이 적용되어 있어, 사용자는 자신이 속한 조직의 데이터만 조회/수정 가능합니다.

```sql
-- 예시: files 테이블 RLS 정책
CREATE POLICY "조직별 파일 조회"
ON files FOR SELECT
USING (
  org_id IN (
    SELECT org_id FROM org_memberships 
    WHERE user_id = auth.uid() 
    AND status = 'APPROVED'
  )
);
```

---

## 🔧 구현 세부사항

### 1. 동적 조직 ID 사용

**변경 전 (하드코딩):**
```javascript
// ❌ 나쁜 예
const DEMO_ORG_ID = 'c6d9f806-fb0a-4eb4-a367-5e3a2eda818f';
.eq('org_id', DEMO_ORG_ID)
```

**변경 후 (동적):**
```javascript
// ✅ 좋은 예
let CURRENT_ORG_ID = null;  // 로그인 시 설정

function getCurrentOrgId() {
    return CURRENT_ORG_ID || DEMO_ORG_ID;
}

.eq('org_id', getCurrentOrgId())
```

### 2. file_chunks 테이블에 org_id 추가

**마이그레이션 SQL:**
```sql
-- 1. org_id 컬럼 추가
ALTER TABLE file_chunks ADD COLUMN org_id UUID REFERENCES orgs(id);

-- 2. 기존 데이터 마이그레이션
UPDATE file_chunks fc
SET org_id = f.org_id
FROM files f
WHERE fc.file_id = f.id;

-- 3. NOT NULL 제약
ALTER TABLE file_chunks ALTER COLUMN org_id SET NOT NULL;

-- 4. 인덱스 추가
CREATE INDEX idx_file_chunks_org_id ON file_chunks(org_id);
```

**실행 방법:**
```bash
# Supabase Dashboard → SQL Editor
cat sql/add-org-id-to-file-chunks.sql
# 붙여넣기 → Run
```

### 3. 임베딩 저장 시 org_id 검증

**서버 측 검증 (server/routes/embed.js):**
```javascript
// 🔒 STEP 1: 파일이 실제로 이 조직의 것인지 검증
const { data: file } = await supabase
    .from('files')
    .select('org_id')
    .eq('id', fileId)
    .single();

if (file.org_id !== orgId) {
    return res.status(403).json({ error: '권한 없음' });
}

// 🔒 STEP 2: org_id 포함하여 저장
const records = chunks.map((chunk, i) => ({
    file_id: fileId,
    org_id: orgId,  // ← 명시적으로 저장
    chunk_index: i,
    content: chunk,
    embedding: embeddings[i]
}));
```

### 4. 조직 전환 함수

**organization.js:**
```javascript
async function switchOrganization(newOrgId, orgInfo) {
    // 1. 조직 ID 변경
    CURRENT_ORG_ID = newOrgId;
    CURRENT_ORG = orgInfo;
    
    // 2. 모든 캐시 초기화 (보안 핵심!)
    MOCK_FILES = [];
    EVENTS = [];
    EVENT_RAG_CACHE = {};
    lastUsedDocuments = [];
    chatMessages = [/* 초기 메시지 */];
    
    // 3. 데이터 재로드
    await loadInitialData();
}
```

---

## 📝 개발 가이드

### 새로운 쿼리 작성 시 체크리스트

```javascript
// ✅ 올바른 예시
const { data } = await supabaseClient
    .from('your_table')
    .select('*')
    .eq('org_id', getCurrentOrgId())  // ← 필수!
    .order('created_at', { ascending: false });

// ❌ 잘못된 예시
const { data } = await supabaseClient
    .from('your_table')
    .select('*')
    // org_id 필터 없음! → 모든 조직 데이터 노출 위험
```

### 파일 업로드 시

```javascript
// files 테이블에 삽입
const { data: fileRecord } = await supabaseClient
    .from('files')
    .insert({
        org_id: getCurrentOrgId(),  // ← 필수!
        original_name: file.name,
        // ...
    });

// 임베딩 생성 시
await fetch('/api/embed', {
    method: 'POST',
    body: JSON.stringify({
        fileId: fileRecord.id,
        orgId: getCurrentOrgId(),  // ← 필수!
        text: extractedText
    })
});
```

### RAG 검색 시

```javascript
// file_chunks와 files 조인
let query = supabaseClient
    .from('file_chunks')
    .select(`
        content,
        files!inner(original_name, event_id)
    `)
    .eq('files.org_id', getCurrentOrgId())  // ← 필수!
    .limit(50);
```

---

## 🧪 테스트 방법

### 1. 조직별 격리 테스트

```javascript
// 1. A 조직으로 로그인
await switchOrganization(orgA_id);

// 2. 파일 업로드
await uploadFile('test.pdf');

// 3. B 조직으로 전환
await switchOrganization(orgB_id);

// 4. 파일 목록 확인 → A 조직 파일이 보이면 안 됨!
const files = await loadFilesFromDB();
console.assert(files.every(f => f.org_id === orgB_id));
```

### 2. RAG 검색 격리 테스트

```javascript
// 1. A 조직에서 "OT 준비물" 문서 업로드
await switchOrganization(orgA_id);
await uploadFile('OT준비물.pdf');

// 2. B 조직으로 전환
await switchOrganization(orgB_id);

// 3. "OT 준비물" 검색 → A 조직 문서가 나오면 안 됨!
const result = await searchRelevantDocuments('OT 준비물');
console.assert(result.docs.length === 0);
```

### 3. 캐시 초기화 테스트

```javascript
// 1. A 조직에서 데이터 로드
await switchOrganization(orgA_id);
await loadInitialData();
console.log(MOCK_FILES.length);  // 예: 10개

// 2. B 조직으로 전환
await switchOrganization(orgB_id);

// 3. 캐시가 초기화되었는지 확인
console.assert(MOCK_FILES.length === 0);  // ← 초기화됨!
```

---

## 🚨 보안 체크리스트

### 배포 전 필수 확인사항

- [ ] `sql/add-org-id-to-file-chunks.sql` 실행 완료
- [ ] 모든 쿼리에 `.eq('org_id', getCurrentOrgId())` 포함
- [ ] 임베딩 API에 org_id 검증 로직 추가
- [ ] RLS 정책이 모든 테이블에 적용됨
- [ ] 조직 전환 시 캐시 초기화 동작 확인
- [ ] 프로덕션 DB에서 조직 격리 테스트 완료

### 코드 리뷰 시 확인사항

```javascript
// ❌ 위험한 패턴
.from('files').select('*')  // org_id 필터 없음!

// ✅ 안전한 패턴
.from('files').select('*').eq('org_id', getCurrentOrgId())
```

---

## 📊 성능 최적화

### 인덱스 확인

```sql
-- file_chunks 테이블 인덱스
CREATE INDEX idx_file_chunks_org_id ON file_chunks(org_id);
CREATE INDEX idx_file_chunks_file_org ON file_chunks(file_id, org_id);

-- files 테이블 인덱스
CREATE INDEX idx_files_org_id ON files(org_id);
CREATE INDEX idx_files_org_event ON files(org_id, event_id);
```

### 쿼리 성능 모니터링

```sql
-- 느린 쿼리 확인 (Supabase Dashboard → Database → Query Performance)
EXPLAIN ANALYZE
SELECT * FROM file_chunks
WHERE org_id = 'c6d9f806-fb0a-4eb4-a367-5e3a2eda818f'
LIMIT 50;
```

---

## 🔗 관련 파일

| 파일 | 역할 |
|------|------|
| `sql/add-org-id-to-file-chunks.sql` | file_chunks 마이그레이션 SQL |
| `src/js/state.js` | CURRENT_ORG_ID 정의 |
| `src/js/organization.js` | switchOrganization() 함수 |
| `src/js/api.js` | 모든 DB 쿼리 (getCurrentOrgId 사용) |
| `server/routes/embed.js` | 임베딩 API (org_id 검증) |
| `server/convert-server.cjs` | 임베딩 API (백업 서버) |

---

## 📚 참고 자료

- [Supabase RLS 가이드](https://supabase.com/docs/guides/auth/row-level-security)
- [멀티테넌시 패턴](https://docs.microsoft.com/en-us/azure/architecture/patterns/multitenancy)
- [OWASP 데이터 격리](https://owasp.org/www-community/vulnerabilities/Insecure_Direct_Object_References)

---

## ✅ 완료!

이제 AssoAI는 **조직별 완전한 데이터 격리**를 제공합니다. 🎉

각 학생회는 자신의 데이터만 보고, AI도 자신의 조직 문서만 검색합니다.



