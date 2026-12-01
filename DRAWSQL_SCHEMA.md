# AssoAI 데이터베이스 스키마 (DrawSQL용)

## 📋 테이블 목록 (13개)

### ✅ 사용 중 (9개)
1. profiles - 사용자 프로필
2. orgs - 조직 (학생회)
3. org_memberships - 멤버십
4. files - 파일
5. file_chunks - 파일 청크 (RAG)
6. analyses - AI 분석
7. financial_transactions - 재무 거래
8. events - 행사
9. chat_messages - AI 채팅

### 🟡 보류 (4개)
10. budgets - 예산
11. meetings - 회의록
12. projects - 프로젝트
13. tasks - 작업

---

## 1. profiles (사용자 프로필)

**용도**: 로그인 사용자 기본 정보

| 컬럼명 | 타입 | 키 | 설명 |
|--------|------|-----|------|
| user_id | UUID | PK | auth.users 참조 |
| display_name | TEXT | | 표시 이름 |
| created_at | TIMESTAMPTZ | | 생성일 |
| updated_at | TIMESTAMPTZ | | 수정일 |

**외래키**: user_id → auth.users(id)

---

## 2. orgs (조직 - 학생회)

**용도**: 조직 정보 (임기 포함)

| 컬럼명 | 타입 | 키 | 설명 |
|--------|------|-----|------|
| id | UUID | PK | 조직 ID |
| school_name | TEXT | | 학교명 |
| org_name | TEXT | | 조직명 (예: 제34대 총학생회) |
| org_type | TEXT | | TOTAL_COUNCIL/DEPT_COUNCIL/CLUB |
| term_number | INTEGER | | 기수 |
| start_date | DATE | | 임기 시작일 |
| end_date | DATE | | 임기 종료일 |
| status | TEXT | | PLANNED/ACTIVE/ARCHIVED |
| created_by | UUID | FK | 생성자 |
| created_at | TIMESTAMPTZ | | 생성일 |
| updated_at | TIMESTAMPTZ | | 수정일 |

**외래키**: created_by → auth.users(id)

---

## 3. org_memberships (멤버십)

**용도**: 사용자 ↔ 조직 관계 (가입 신청/승인)

| 컬럼명 | 타입 | 키 | 설명 |
|--------|------|-----|------|
| id | UUID | PK | 멤버십 ID |
| org_id | UUID | FK | 조직 참조 |
| user_id | UUID | FK | 사용자 참조 |
| role | TEXT | | OWNER/ADMIN/MEMBER |
| status | TEXT | | APPROVED/PENDING/REJECTED |
| approved_by | UUID | FK | 승인자 |
| approved_at | TIMESTAMPTZ | | 승인 시각 |
| joined_at | TIMESTAMPTZ | | 가입일 |

**외래키**:
- org_id → orgs(id)
- user_id → auth.users(id)
- approved_by → auth.users(id)

---

## 4. files (파일)

**용도**: 인박스 파일 관리

| 컬럼명 | 타입 | 키 | 설명 |
|--------|------|-----|------|
| id | UUID | PK | 파일 ID |
| org_id | UUID | FK | 조직 참조 |
| event_id | UUID | FK | 행사 참조 (선택) |
| uploaded_by | UUID | FK | 업로더 |
| original_name | TEXT | | 원본 파일명 |
| mime_type | TEXT | | MIME 타입 |
| file_kind | TEXT | | AUDIO/IMAGE/DOC/PDF... |
| storage_key | TEXT | | Storage 경로 |
| size_bytes | BIGINT | | 파일 크기 |
| inbox_tag | TEXT | | 인박스 태그 |
| status | TEXT | | UPLOADED/PROCESSING/ANALYZED/FAILED |
| created_at | TIMESTAMPTZ | | 생성일 |

**외래키**:
- org_id → orgs(id)
- event_id → events(id)
- uploaded_by → auth.users(id)

---

## 5. file_chunks (파일 청크)

**용도**: RAG 검색용 텍스트 청크

| 컬럼명 | 타입 | 키 | 설명 |
|--------|------|-----|------|
| id | UUID | PK | 청크 ID |
| file_id | UUID | FK | 파일 참조 |
| chunk_index | INTEGER | | 청크 순서 |
| content | TEXT | | 청크 텍스트 |
| embedding | VECTOR | | 임베딩 벡터 (선택) |
| created_at | TIMESTAMPTZ | | 생성일 |

**외래키**: file_id → files(id)

---

## 6. analyses (AI 분석)

**용도**: AI 파일 분석 결과

| 컬럼명 | 타입 | 키 | 설명 |
|--------|------|-----|------|
| id | UUID | PK | 분석 ID |
| file_id | UUID | FK | 파일 참조 |
| analysis_type | TEXT | | CLASSIFY/SUMMARY/STT/OCR/EXTRACT |
| model | TEXT | | AI 모델명 |
| summary | TEXT | | 요약 |
| result_json | JSONB | | 분석 결과 (전체) |
| created_at | TIMESTAMPTZ | | 생성일 |

**외래키**: file_id → files(id)

---

## 7. financial_transactions (재무 거래)

**용도**: 수입/지출 원장

| 컬럼명 | 타입 | 키 | 설명 |
|--------|------|-----|------|
| id | UUID | PK | 거래 ID |
| org_id | UUID | FK | 조직 참조 |
| budget_id | UUID | FK | 예산 참조 (선택) |
| event_id | UUID | FK | 행사 참조 (선택) |
| date | DATE | | 거래일 |
| type | TEXT | | INCOME/EXPENSE |
| amount | BIGINT | | 금액 |
| title | TEXT | | 적요 |
| category | TEXT | | 분류 |
| dept_name | TEXT | | 부서명 |
| payment_method | TEXT | | 결제 수단 |
| receipt_required | BOOLEAN | | 증빙 필요 여부 |
| receipt_id | UUID | FK | 영수증 참조 |
| tags | JSONB | | 태그 |
| created_by | UUID | FK | 생성자 |
| created_at | TIMESTAMPTZ | | 생성일 |
| updated_at | TIMESTAMPTZ | | 수정일 |

**외래키**:
- org_id → orgs(id)
- budget_id → budgets(id)
- event_id → events(id)
- created_by → auth.users(id)

---

## 8. events (행사)

**용도**: 행사 정보 (파일/거래 그룹화)

| 컬럼명 | 타입 | 키 | 설명 |
|--------|------|-----|------|
| id | UUID | PK | 행사 ID |
| org_id | UUID | FK | 조직 참조 |
| name | TEXT | | 행사명 |
| event_type | TEXT | | ORIENTATION/FESTIVAL... |
| year | INTEGER | | 년도 |
| start_date | DATE | | 시작일 |
| end_date | DATE | | 종료일 |
| description | TEXT | | 설명 |
| color | TEXT | | UI 색상 |
| icon | TEXT | | 아이콘 |
| file_count | INTEGER | | 파일 개수 |
| created_at | TIMESTAMPTZ | | 생성일 |
| updated_at | TIMESTAMPTZ | | 수정일 |

**외래키**: org_id → orgs(id)

---

## 9. chat_messages (AI 채팅)

**용도**: 탭별 컨텍스트 기반 AI 대화

| 컬럼명 | 타입 | 키 | 설명 |
|--------|------|-----|------|
| id | UUID | PK | 메시지 ID |
| org_id | UUID | FK | 조직 참조 |
| user_id | UUID | FK | 사용자 참조 |
| context_tab | TEXT | | HOME/INBOX/MEETING/BUDGET... |
| conversation_id | UUID | | 대화 세션 ID |
| role | TEXT | | user/ai/system |
| content | TEXT | | 메시지 내용 |
| created_at | TIMESTAMPTZ | | 생성일 |

**외래키**:
- org_id → orgs(id)
- user_id → auth.users(id)

---

## 10. budgets (예산) 🟡

**용도**: 예산 계획 (미구현)

| 컬럼명 | 타입 | 키 | 설명 |
|--------|------|-----|------|
| id | UUID | PK | 예산 ID |
| org_id | UUID | FK | 조직 참조 |
| name | TEXT | | 예산명 |
| currency | TEXT | | 통화 (KRW) |
| created_at | TIMESTAMPTZ | | 생성일 |

**외래키**: org_id → orgs(id)

---

## 11. meetings (회의록) 🟡

**용도**: 회의록 (JSONB, 미구현)

| 컬럼명 | 타입 | 키 | 설명 |
|--------|------|-----|------|
| id | UUID | PK | 회의 ID |
| org_id | UUID | FK | 조직 참조 |
| title | TEXT | | 회의 제목 |
| meeting_at | TIMESTAMPTZ | | 회의 시각 |
| duration_minutes | INTEGER | | 소요 시간 |
| attendees_count | INTEGER | | 참석자 수 |
| absent_count | INTEGER | | 불참자 수 |
| source_file_id | UUID | FK | 원본 파일 |
| minutes_json | JSONB | | 회의록 내용 |
| created_at | TIMESTAMPTZ | | 생성일 |

**외래키**:
- org_id → orgs(id)
- source_file_id → files(id)

---

## 12. projects (프로젝트) 🟡

**용도**: 공약/프로젝트 관리 (미구현)

| 컬럼명 | 타입 | 키 | 설명 |
|--------|------|-----|------|
| id | UUID | PK | 프로젝트 ID |
| org_id | UUID | FK | 조직 참조 |
| title | TEXT | | 제목 |
| description | TEXT | | 설명 |
| status | TEXT | | TODO/PROGRESS/DONE/ON_HOLD |
| priority | TEXT | | LOW/MEDIUM/HIGH |
| owner_label | TEXT | | 담당자 (직책) |
| due_date | DATE | | 마감일 |
| created_at | TIMESTAMPTZ | | 생성일 |

**외래키**: org_id → orgs(id)

---

## 13. tasks (작업) 🟡

**용도**: 프로젝트 하위 작업 (미구현)

| 컬럼명 | 타입 | 키 | 설명 |
|--------|------|-----|------|
| id | UUID | PK | 작업 ID |
| project_id | UUID | FK | 프로젝트 참조 |
| org_id | UUID | FK | 조직 참조 |
| title | TEXT | | 제목 |
| status | TEXT | | TODO/PROGRESS/DONE/BLOCKED |
| priority | TEXT | | LOW/MEDIUM/HIGH |
| assignee_user_id | UUID | FK | 담당자 |
| assignee_label | TEXT | | 담당자 (직책) |
| due_date | DATE | | 마감일 |
| created_at | TIMESTAMPTZ | | 생성일 |

**외래키**:
- project_id → projects(id)
- org_id → orgs(id)
- assignee_user_id → auth.users(id)

---

## 🔗 주요 관계 정리

```
auth.users (Supabase 기본)
  ↓
├─ profiles (1:1)
├─ org_memberships (1:N)
├─ files.uploaded_by (1:N)
└─ chat_messages (1:N)

orgs (조직)
  ↓
├─ org_memberships (1:N)
├─ files (1:N)
├─ events (1:N)
├─ financial_transactions (1:N)
├─ chat_messages (1:N)
├─ budgets (1:N)
├─ meetings (1:N)
├─ projects (1:N)
└─ tasks (1:N)

files (파일)
  ↓
├─ file_chunks (1:N)
└─ analyses (1:N)

events (행사)
  ↓
└─ financial_transactions (1:N)
```

---

## 📝 DrawSQL 입력 팁

1. **테이블 먼저 생성**: 위 순서대로 테이블 생성
2. **외래키 연결**: 각 테이블의 "외래키" 섹션 참고
3. **색상 구분**: 
   - 핵심 테이블 (orgs, files, financial_transactions): 파란색
   - 관계 테이블 (org_memberships, file_chunks): 녹색
   - 미구현 (budgets, meetings, projects, tasks): 회색




