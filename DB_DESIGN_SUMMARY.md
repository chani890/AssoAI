# AssoAI 데이터베이스 설계

> 학생회 업무 자동화 SaaS 플랫폼 - 최종 DB 구조  
> 최종 수정: 2026-01-06 (terms 제거 후)

---

## 📊 전체 테이블 구조 (13개)

### ✅ 1. 사용자 & 조직 관리 (3개)

#### `profiles` - 사용자 프로필
| 컬럼 | 타입 | 설명 |
|------|------|------|
| user_id (PK) | UUID | auth.users 참조 |
| display_name | TEXT | 표시 이름 |
| created_at | TIMESTAMPTZ | 생성일 |

**용도**: Supabase Auth 사용자의 추가 정보 관리

---

#### `orgs` - 조직 정보 (임기 통합)
| 컬럼 | 타입 | 설명 |
|------|------|------|
| id (PK) | UUID | 조직 고유 ID |
| school_name | TEXT | 학교명 |
| org_name | TEXT | 조직명 (예: 제34대 총학생회) |
| org_type | TEXT | 조직 유형 (TOTAL_COUNCIL/DEPT_COUNCIL/CLUB) |
| term_number | INTEGER | 기수 |
| start_date | DATE | 임기 시작일 |
| end_date | DATE | 임기 종료일 |
| status | TEXT | 상태 (PLANNED/ACTIVE/ARCHIVED) |
| created_by | UUID | 생성자 |

**용도**: 멀티테넌시 (학교/학생회별 독립 공간) + 임기 관리 통합  
**설계 선택**: 임기마다 새 조직 생성 (단순한 구조)

---

#### `org_memberships` - 멤버십 관리
| 컬럼 | 타입 | 설명 |
|------|------|------|
| id (PK) | UUID | 멤버십 ID |
| org_id | UUID | 조직 참조 |
| user_id | UUID | 사용자 참조 |
| role | TEXT | 역할 (OWNER/ADMIN/MEMBER) |
| status | TEXT | 상태 (APPROVED/PENDING/REJECTED) |
| approved_by | UUID | 승인자 |
| approved_at | TIMESTAMPTZ | 승인 시각 |

**용도**: 가입 신청/승인 관리

---

### ✅ 2. 파일 & AI 분석 (3개)

#### `files` - 파일 관리
| 컬럼 | 타입 | 설명 |
|------|------|------|
| id (PK) | UUID | 파일 ID |
| org_id | UUID | 조직 참조 |
| event_id | UUID | 행사 참조 (선택) |
| original_name | TEXT | 원본 파일명 |
| mime_type | TEXT | MIME 타입 |
| file_kind | TEXT | 파일 종류 (AUDIO/IMAGE/DOC/PDF...) |
| storage_key | TEXT | Supabase Storage 경로 |
| inbox_tag | TEXT | 인박스 태그 |
| status | TEXT | 상태 (UPLOADED/PROCESSING/ANALYZED/FAILED) |

**용도**: 인박스 파일 관리 (업무 자료 통합 보관)

---

#### `file_chunks` - RAG 검색용 청크
| 컬럼 | 타입 | 설명 |
|------|------|------|
| id (PK) | UUID | 청크 ID |
| file_id | UUID | 파일 참조 |
| chunk_index | INTEGER | 청크 순서 |
| content | TEXT | 청크 텍스트 |
| embedding | VECTOR | 임베딩 벡터 (선택) |

**용도**: AI 검색 (관련 문서 자동 찾기)

---

#### `analyses` - AI 분석 결과
| 컬럼 | 타입 | 설명 |
|------|------|------|
| id (PK) | UUID | 분석 ID |
| file_id | UUID | 파일 참조 |
| analysis_type | TEXT | 분석 유형 (CLASSIFY/SUMMARY/STT/OCR...) |
| model | TEXT | AI 모델명 |
| summary | TEXT | 요약 |
| result_json | JSONB | 분석 결과 (전체) |

**용도**: AI 자동 분류/요약/추출 결과 저장

---

### ✅ 3. 재무 관리 (1개)

#### `financial_transactions` - 거래 원장
| 컬럼 | 타입 | 설명 |
|------|------|------|
| id (PK) | UUID | 거래 ID |
| org_id | UUID | 조직 참조 |
| budget_id | UUID | 예산 참조 (선택) |
| event_id | UUID | 행사 참조 (선택) |
| date | DATE | 거래일 |
| type | TEXT | 수입/지출 (INCOME/EXPENSE) |
| amount | BIGINT | 금액 |
| title | TEXT | 적요 |
| category | TEXT | 분류 |
| dept_name | TEXT | 부서명 |
| receipt_required | BOOLEAN | 증빙 필요 여부 |
| tags | JSONB | 태그 |

**용도**: 수입/지출 통합 관리 (회계 장부)

---

### ✅ 4. 행사 관리 (1개)

#### `events` - 행사 정보
| 컬럼 | 타입 | 설명 |
|------|------|------|
| id (PK) | UUID | 행사 ID |
| org_id | UUID | 조직 참조 |
| name | TEXT | 행사명 (예: 신입생오티) |
| event_type | TEXT | 유형 (ORIENTATION/FESTIVAL...) |
| year | INTEGER | 년도 |
| start_date / end_date | DATE | 행사 기간 |
| file_count | INTEGER | 연결된 파일 수 |

**용도**: 행사별 파일/거래 그룹화

---

### ✅ 5. AI 채팅 (1개)

#### `chat_messages` - AI 대화 기록
| 컬럼 | 타입 | 설명 |
|------|------|------|
| id (PK) | UUID | 메시지 ID |
| org_id | UUID | 조직 참조 |
| user_id | UUID | 사용자 참조 |
| context_tab | TEXT | 탭 컨텍스트 (HOME/INBOX/MEETING...) |
| conversation_id | UUID | 대화 세션 ID |
| role | TEXT | 역할 (user/ai/system) |
| content | TEXT | 메시지 내용 |

**용도**: 탭별 컨텍스트 기반 AI 어시스턴트

---

### 🟡 6. 미구현 기능 (4개 - 보류)

| 테이블 | 용도 | 상태 |
|--------|------|------|
| `budgets` | 예산 계획 | 🟡 향후 구현 예정 |
| `meetings` | 회의록 (JSONB) | 🟡 향후 구현 예정 |
| `projects` | 공약/프로젝트 | 🟡 향후 구현 예정 |
| `tasks` | 업무/태스크 | 🟡 향후 구현 예정 |

---

## ❌ 삭제된 테이블 (6개)

| 테이블 | 삭제 이유 |
|--------|-----------|
| `users` | `profiles` + `auth.users`로 대체 |
| `memberships` | `org_memberships`로 대체 |
| `expenses` | `financial_transactions`로 통합 |
| `expense_receipts` | 영수증 기능 미사용 |
| `organizations` | 하드코딩, `orgs`로 대체 |
| `terms` | `orgs`에 통합 (설계 단순화) |

**삭제 SQL**: 
- 1단계: `sql/cleanup-unused-tables.sql` (5개)
- 2단계: `sql/migrate-remove-terms-table.sql` (terms 마이그레이션 + 삭제)

---

## 🔒 보안 (RLS)

모든 테이블에 **Row Level Security** 적용:
- ✅ 조직 멤버만 자신의 조직 데이터 접근
- ✅ 본인 프로필만 수정 가능
- ✅ OWNER/ADMIN만 멤버 승인 가능

---

## 📈 현재 데이터 현황 (2026-01-06 기준)

| 테이블 | 레코드 수 | 상태 |
|--------|-----------|------|
| chat_messages | 82 | ✅ 활발 |
| file_chunks | 71 | ✅ 활발 |
| events | 35 | ✅ 사용 중 |
| financial_transactions | 29 | ✅ 사용 중 |
| analyses | 22 | ✅ 사용 중 |
| files | 15 | ✅ 사용 중 |
| profiles | 6 | ✅ 사용 중 |
| org_memberships | 4 | ✅ 사용 중 |
| orgs | 1 | ✅ 사용 중 (임기 정보 포함) |

---

## 🎯 설계 특징

### 1. **멀티테넌시 (Multi-tenancy)**
- `orgs` → 각 기능 테이블 (단순한 구조)
- 학교/학생회별 완전 독립 데이터 공간

### 2. **조직 = 임기 통합 설계** (설계 B 선택)
- 임기마다 새 조직 생성 (예: "제34대 총학생회")
- `orgs` 테이블에 임기 정보 포함 (start_date, end_date, term_number)
- 단순하고 직관적인 구조

### 3. **JSONB 활용**
- `analyses.result_json`: AI 분석 결과
- `financial_transactions.tags`: 유연한 태그 관리
- 스키마 변경 없이 확장 가능

### 4. **RAG 검색 최적화**
- `file_chunks`: 청크 단위 저장
- 임베딩 벡터 지원 (향후 확장)

---

## 📁 관련 SQL 파일

| 파일 | 용도 |
|------|------|
| `sql/database-schema.sql` | 전체 스키마 (초기 설계) |
| `sql/create-profiles.sql` | 프로필 테이블 |
| `sql/create-organizations.sql` | 조직/멤버십 |
| `sql/create-financial-transactions.sql` | 재무 관리 |
| `sql/add-events-table.sql` | 행사 관리 |
| `sql/cleanup-unused-tables.sql` | 불필요한 테이블 5개 삭제 ✨ |
| `sql/migrate-remove-terms-table.sql` | terms 마이그레이션 + 삭제 ✨ |

---

## 🚀 향후 확장 계획

1. **회의록 AI 자동화** (`meetings` 활성화)
   - 녹음 → STT → 요약 → 액션아이템 추출

2. **예산 관리 고도화** (`budgets` 활성화)
   - 예산 대비 집행률
   - 부서별/행사별 예산 배정

3. **프로젝트 관리** (`projects`, `tasks` 활성화)
   - 공약 진행률 추적
   - 간트 차트

4. **벡터 검색 강화**
   - `file_chunks.embedding` 활용
   - pgvector 확장 설치

