# 📊 AssoAI 예산/회계 기능 DB 저장형 리팩토링 가이드

## 개요
AssoAI의 예산/회계 기능을 localStorage 기반에서 **Supabase DB 저장형**으로 전환합니다.
- ✅ 수입/지출 통합 관리 (원장 개념)
- ✅ 증빙 누락 자동 체크
- ✅ 월별/행사별 집계 자동화
- ✅ 멀티테넌시 (org_id/term_id 스코프)
- ✅ RLS 정책으로 조직별 데이터 격리

---

## 1단계: Supabase SQL 실행

### 필수 사전 조건
다음 테이블들이 이미 존재해야 합니다:
- `orgs` (조직)
- `terms` (임기)
- `budgets` (예산 카테고리)
- `events` (행사)
- `expense_receipts` (증빙)
- `org_memberships` (조직 멤버십)

### SQL 실행 순서

**Supabase Dashboard → SQL Editor에서 실행:**

```sql
-- 1) financial_transactions 테이블 생성
-- 파일: sql/create-financial-transactions.sql
-- 전체 내용을 복사해서 실행
```

**예상 결과:**
```
✅ financial_transactions 테이블 및 관련 뷰 생성 완료
📊 기존 expenses 데이터 마이그레이션 완료
🔒 RLS 정책 적용 완료 (org 멤버 기반)
```

### 생성되는 객체

#### 테이블
- `financial_transactions` - 수입/지출 통합 거래 원장

#### 뷰
- `v_financial_summary` - budget별/org별/term별 집계
- `v_financial_monthly` - 월별 집계
- `v_financial_by_event` - 행사별 집계
- `v_missing_receipts` - 증빙 누락 리스트

#### 인덱스 (6개)
- `idx_financial_transactions_org_term_date` - 조회 최적화
- `idx_financial_transactions_org_term_type` - 수입/지출 필터
- `idx_financial_transactions_budget` - 예산 연결
- `idx_financial_transactions_event` - 행사 연결
- `idx_financial_transactions_receipt_missing` - 증빙 누락 조회
- `idx_financial_transactions_created_at` - 최신순 정렬

#### RLS 정책 (4개)
- 읽기/쓰기/수정/삭제 모두 **org 멤버 기반**
- 같은 조직의 승인된 멤버만 접근 가능

---

## 2단계: 프론트엔드 코드 변경 확인

### 새로 추가된 파일
- `src/js/render/budget-supabase.js` - Supabase API 래퍼 함수들

### 수정된 파일
- `src/js/render/budget.js` - localStorage → Supabase 연동
- `demo.html` - 스크립트 추가

### 주요 함수 변경

#### Before (localStorage)
```javascript
function saveBudgetToLocal() {
    localStorage.setItem(`asso_budget_${BUDGET_SELECTED_YEAR}`, JSON.stringify(BUDGET_TXNS));
}

function loadBudgetFromLocal() {
    const data = localStorage.getItem(`asso_budget_${BUDGET_SELECTED_YEAR}`);
    BUDGET_TXNS = data ? JSON.parse(data) : [];
}
```

#### After (Supabase)
```javascript
async function saveBudgetToLocal() {
    localStorage.setItem(`asso_budget_${BUDGET_SELECTED_YEAR}`, JSON.stringify(BUDGET_TXNS));
    await saveBudgetToSupabase(BUDGET_TXNS);  // ← DB 저장
}

async function loadBudgetFromLocal() {
    await loadBudgetFromSupabase();  // ← DB 로드
    localStorage.setItem(`asso_budget_${BUDGET_SELECTED_YEAR}`, JSON.stringify(BUDGET_TXNS));
}
```

---

## 3단계: 테스트

### 1) SQL 실행 확인
```sql
-- financial_transactions 테이블 확인
SELECT COUNT(*) FROM financial_transactions;

-- 뷰 확인
SELECT * FROM v_financial_summary LIMIT 5;
SELECT * FROM v_financial_monthly LIMIT 5;
SELECT * FROM v_missing_receipts LIMIT 5;
```

### 2) 브라우저에서 테스트
1. **브라우저 캐시 클리어**: `Cmd+Shift+R`
2. **AssoAI 로그인**
3. **예산/회계 탭 이동**
4. **엑셀 업로드 테스트**:
   - "템플릿 다운로드" 클릭
   - 샘플 데이터 입력 (수입/지출 혼합)
   - "엑셀 업로드" 클릭
   - 요약 화면에서 "총 수입", "총 지출", "잔액", "증빙 누락" 확인
5. **DB 저장 확인**:
   ```sql
   SELECT * FROM financial_transactions ORDER BY created_at DESC LIMIT 10;
   ```

### 3) 증빙 누락 체크 테스트
- 엑셀에서 "증빙" 컬럼을 'N'으로 설정하고 업로드
- 요약 화면에서 "증빙 누락" 숫자 확인
- 거래내역 탭 → "증빙누락만 보기" 체크박스 확인

### 4) 월별/행사별 집계 테스트
- 여러 달에 걸쳐 데이터 입력
- 요약 화면에서 "행사별 집계" 카드 확인

---

## 4단계: 데이터 마이그레이션 (기존 expenses 있는 경우)

SQL 실행 시 자동으로 기존 `expenses` 테이블의 데이터가 `financial_transactions`로 이관됩니다.

### 확인 방법
```sql
-- 마이그레이션 전 expenses 개수
SELECT COUNT(*) FROM expenses;

-- 마이그레이션 후 financial_transactions 개수 (EXPENSE만)
SELECT COUNT(*) FROM financial_transactions WHERE type = 'EXPENSE';
```

### 중복 방지
마이그레이션 SQL은 `title`, `amount`, `created_at`이 동일한 레코드는 건너뜁니다.
재실행해도 중복 데이터가 생성되지 않습니다.

---

## 5단계: 향후 확장 (Optional)

### 현재 미구현 기능
1. **budget_id 연결**: 특정 예산 카테고리에 거래 연결
2. **event_id 자동 매핑**: 엑셀 "행사명" → events 테이블 자동 매칭
3. **term_id 자동 선택**: 현재는 최신 term 사용, 연도별 term 자동 매핑 필요
4. **수입 입력 UI**: 현재는 엑셀 업로드만 지원, 수기 입력 UI 추가 필요
5. **거래 수정/삭제 UI**: 현재는 전체 초기화만 가능, 개별 거래 수정/삭제 기능 필요

### 구현 우선순위 (추천)
1. **term_id 자동 선택** (높음) - 연도별 데이터 분리
2. **수입 입력 UI** (높음) - 수입 데이터 수기 입력
3. **event_id 자동 매핑** (중간) - 행사별 집계 정확도 향상
4. **거래 수정/삭제 UI** (중간) - 데이터 관리 편의성
5. **budget_id 연결** (낮음) - 예산 대비 실적 분석

---

## 트러블슈팅

### 문제 1: "테이블 없음" 에러
**원인**: terms, orgs, budgets 등 필수 테이블이 없음
**해결**: `sql/create-organizations.sql`, `sql/add-events-table.sql` 먼저 실행

### 문제 2: "조직이 선택되지 않았습니다"
**원인**: `CURRENT_ORG` 전역 변수가 비어있음
**해결**: 로그인 후 조직 선택 확인, `org_memberships`에 APPROVED 멤버십 있는지 확인

### 문제 3: RLS 정책으로 데이터 조회 안 됨
**원인**: 현재 사용자가 해당 조직의 멤버가 아님
**해결**:
```sql
-- 현재 사용자 확인
SELECT auth.uid();

-- 멤버십 확인
SELECT * FROM org_memberships WHERE user_id = auth.uid();

-- 임시로 RLS 비활성화 (테스트용)
ALTER TABLE financial_transactions DISABLE ROW LEVEL SECURITY;
```

### 문제 4: 마이그레이션 시 org_id 찾을 수 없음
**원인**: expenses → budgets → terms → orgs 연결이 끊김
**해결**:
```sql
-- 연결 확인
SELECT 
    e.id,
    e.budget_id,
    b.term_id,
    t.organization_id
FROM expenses e
LEFT JOIN budgets b ON b.id = e.budget_id
LEFT JOIN terms t ON t.id = b.term_id
WHERE t.organization_id IS NULL;
```

---

## 요약

### ✅ 완료된 작업
1. `financial_transactions` 테이블 생성 (수입/지출 통합)
2. 인덱스 6개 추가 (조회 성능 최적화)
3. RLS 정책 4개 추가 (org 멤버 기반 보안)
4. 집계 뷰 4개 추가 (월별/행사별/증빙누락)
5. 기존 expenses 데이터 자동 마이그레이션
6. 프론트엔드 Supabase 연동 (localStorage → DB)
7. 증빙 누락 자동 체크 기능
8. 엑셀 업로드/다운로드 유지

### 🎯 다음 단계
1. Supabase SQL 실행
2. 브라우저 캐시 클리어
3. 예산 탭에서 엑셀 업로드 테스트
4. DB에 데이터 저장 확인
5. 수입 입력 UI 추가 (Optional)
6. 거래 수정/삭제 UI 추가 (Optional)

---

**문의**: 구현 중 문제가 발생하면 콘솔 로그를 확인하세요.
- `✅ Supabase에서 N건의 거래 데이터 로드` - 성공
- `❌ 예산 데이터 로드 실패: ...` - 에러 메시지 확인



