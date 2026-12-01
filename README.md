# 🎓 AssoAI - 학생자치 조직 운영 OS

> AI 기반 학생회/동아리 업무 자동화 플랫폼

AssoAI는 학생자치 조직(학생회, 동아리 등)의 문서 관리, 회의록 작성, 예산 관리, 행사 기획 등을 AI로 자동화하여 효율적인 조직 운영을 지원하는 웹 애플리케이션입니다.

---

## 📑 목차

- [주요 기능](#-주요-기능)
- [기술 스택](#-기술-스택)
- [시작하기](#-시작하기)
  - [1. 사전 요구사항](#1-사전-요구사항)
  - [2. 프로젝트 클론](#2-프로젝트-클론)
  - [3. 환경 변수 설정](#3-환경-변수-설정)
  - [4. Supabase 데이터베이스 설정](#4-supabase-데이터베이스-설정)
  - [5. 서버 실행](#5-서버-실행)
- [프로젝트 구조](#-프로젝트-구조)
- [주요 기능 상세](#-주요-기능-상세)
- [개발 가이드](#-개발-가이드)
- [배포](#-배포)
- [문제 해결](#-문제-해결)
- [기여하기](#-기여하기)
- [라이선스](#-라이선스)

---

## ✨ 주요 기능

### 📂 스마트 문서 관리
- **AI 자동 분류**: 업로드된 문서를 행사/부서별로 자동 분류
- **OCR 지원**: PDF, 이미지에서 텍스트 자동 추출
- **파일 형식 지원**:
  - ✅ **텍스트 추출 & AI 분석**: PDF, DOCX
  - 📂 **업로드 & 보관**: PPTX, HWP, 이미지, Excel 등
  - 💡 HWP 파일은 한글에서 PDF로 저장 후 업로드 권장
- **벡터 검색**: 문서 내용 기반 의미론적 검색

### 📝 AI 회의록 작성
- 회의 내용 실시간 기록 및 요약
- 안건별 자동 분류 및 정리
- 회의록 템플릿 자동 생성

### 💰 예산/회계 관리
- Excel/CSV 업로드로 간편 입력
- 행사별/부서별 예산 추적
- 증빙 자료 연동 및 관리
- 실시간 수입/지출 현황 대시보드

### 📅 행사 기획 지원
- AI 기반 행사 기획서 자동 생성
- 과거 행사 데이터 분석 및 추천
- 행사별 문서/예산 통합 관리

### 👥 조직 관리
- 다중 조직/학기 지원
- 회원 권한 관리 (일반/임원/회장)
- 가입 승인 시스템
- **🆕 온보딩 플로우**: Google 로그인 후 자동으로 프로필 & 조직 설정 가이드

---

## 🛠 기술 스택

### Frontend
- **언어**: Vanilla JavaScript (ES6+)
- **스타일링**: Tailwind CSS
- **아키텍처**: SPA (Single Page Application)
- **성능 최적화**: 
  - 로컬 캐싱 (localStorage)
  - Lazy Loading
  - 백그라운드 데이터 페칭

### Backend
- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: Supabase (PostgreSQL)
- **인증**: Supabase Auth
- **파일 스토리지**: Supabase Storage

### AI/ML
- **LLM**: OpenAI GPT-4
- **임베딩**: OpenAI text-embedding-3-small
- **벡터 검색**: pgvector (PostgreSQL extension)

### DevOps
- **호스팅**: Vercel (프론트엔드)
- **서버**: Vercel Serverless Functions (백엔드)
- **버전 관리**: Git/GitHub

---

## 🚀 시작하기

### 1. 사전 요구사항

다음 프로그램들이 설치되어 있어야 합니다:

- **Node.js** v18 이상 ([다운로드](https://nodejs.org/))
- **npm** 또는 **yarn**
- **Git** ([다운로드](https://git-scm.com/))
- **Supabase 계정** ([가입](https://supabase.com/))
- **OpenAI API 키** ([발급](https://platform.openai.com/))

### 2. 프로젝트 클론

```bash
# 저장소 클론
git clone https://github.com/your-username/AssoAI-Landing.git
cd AssoAI-Landing

# 서버 의존성 설치
cd server
npm install
cd ..
```

### 3. 환경 변수 설정

#### 3-1. 프론트엔드 환경 변수

```bash
# config/env.example.js를 복사
cp config/env.example.js config/env.js
```

`config/env.js` 파일을 열고 실제 값을 입력하세요:

```javascript
const ENV = {
  // Supabase 설정
  SUPABASE_URL: 'https://your-project.supabase.co',
  SUPABASE_ANON_KEY: 'your-supabase-anon-key-here',
  
  // OpenAI 설정
  // ⚠️ 보안 경고: 프론트엔드에 API 키 노출 주의!
  // 프로덕션 환경에서는 서버 API 프록시 사용 권장 (SECURITY_TODO.md 참고)
  OPENAI_API_KEY: 'sk-proj-your-openai-api-key-here',
  
  // 서버 URL
  API_BASE_URL: window.location.hostname === 'localhost' 
    ? 'http://localhost:3001'
    : 'https://your-server.vercel.app'
};
```

> **⚠️ 중요 보안 참고사항:**
> 
> 현재 OpenAI API 키가 프론트엔드(`config/env.js`)에 포함되어 있어, 브라우저 개발자 도구에서 노출될 수 있습니다.
> 
> - **개발 환경**: 현재 구조로 사용 가능
> - **프로덕션 환경**: 서버 API 프록시를 통해 호출하도록 변경 권장
> - **자세한 내용**: [SECURITY_TODO.md](SECURITY_TODO.md) 참고

#### 3-2. 백엔드 환경 변수

```bash
# server/.env.example을 복사
cp server/.env.example server/.env
```

`server/.env` 파일을 열고 실제 값을 입력하세요:

```env
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-supabase-anon-key

# OpenAI
OPENAI_API_KEY=sk-proj-your-openai-api-key

# Server
PORT=3001
NODE_ENV=development
```

#### 3-3. API 키 발급 방법

<details>
<summary><b>📌 Supabase 설정 방법</b></summary>

1. [Supabase](https://supabase.com) 로그인
2. 새 프로젝트 생성
3. **Settings** → **API** 메뉴 이동
4. 다음 정보 복사:
   - `Project URL` → `SUPABASE_URL`
   - `anon/public key` → `SUPABASE_ANON_KEY`

</details>

<details>
<summary><b>🤖 OpenAI API 키 발급 방법</b></summary>

1. [OpenAI Platform](https://platform.openai.com/) 로그인
2. **API Keys** 메뉴로 이동
3. **Create new secret key** 클릭
4. 생성된 키를 복사 (한 번만 표시됨!)
5. `OPENAI_API_KEY`에 입력

**💡 참고**: GPT-4 API 사용을 위해서는 유료 플랜이 필요합니다.

</details>

### 4. Google OAuth 설정 (소셜 로그인)

Google 로그인을 사용하려면 Google Cloud Console에서 OAuth 2.0 설정이 필요합니다.

<details>
<summary><strong>📖 Google OAuth 설정 가이드 (클릭하여 펼치기)</strong></summary>

#### 4-1. Google Cloud Console 설정

1. **Google Cloud Console 접속**
   - https://console.cloud.google.com/ 접속
   - 프로젝트 생성 또는 기존 프로젝트 선택

2. **OAuth 동의 화면 구성**
   - 좌측 메뉴: `API 및 서비스` → `OAuth 동의 화면`
   - User Type: `외부` 선택
   - 앱 이름, 사용자 지원 이메일, 개발자 연락처 입력
   - 저장 후 계속

3. **OAuth 2.0 클라이언트 ID 생성**
   - 좌측 메뉴: `API 및 서비스` → `사용자 인증 정보`
   - `+ 사용자 인증 정보 만들기` → `OAuth 클라이언트 ID`
   - 애플리케이션 유형: `웹 애플리케이션`
   - 이름: `AssoAI Web Client` (원하는 이름)
   - **승인된 자바스크립트 원본**:
     ```
     http://localhost:5500
     http://127.0.0.1:5500
     https://your-domain.com
     ```
   - **승인된 리디렉션 URI**:
     ```
     https://your-supabase-project.supabase.co/auth/v1/callback
     ```
     (Supabase 프로젝트 URL 확인: Supabase Dashboard → Settings → API)
   
4. **클라이언트 ID 복사**
   - 생성 완료 후 `클라이언트 ID`와 `클라이언트 보안 비밀번호` 복사

#### 4-2. Supabase에서 Google Provider 활성화

1. **Supabase Dashboard 접속**
   - https://app.supabase.com/ → 프로젝트 선택

2. **Google Provider 설정**
   - 좌측 메뉴: `Authentication` → `Providers`
   - `Google` 찾아서 활성화
   - **Client ID**: Google Cloud Console에서 복사한 클라이언트 ID 입력
   - **Client Secret**: Google Cloud Console에서 복사한 클라이언트 보안 비밀번호 입력
   - `Save` 클릭

3. **Redirect URLs 확인**
   - `Authentication` → `URL Configuration`
   - **Site URL**: `http://localhost:5500` (로컬 개발)
   - **Redirect URLs**: 
     ```
     http://localhost:5500/onboarding.html
     https://your-domain.com/onboarding.html
     ```

</details>

### 5. Supabase 데이터베이스 설정

Supabase SQL Editor에서 다음 순서대로 SQL 파일을 실행하세요:

```bash
# 1. 기본 스키마 생성
sql/database-schema.sql

# 2. 프로필 테이블 생성
sql/create-profiles.sql

# 3. 조직 테이블 생성
sql/create-organizations.sql

# 4. 행사 테이블 생성
sql/add-events-table.sql

# 5. 예산/회계 테이블 생성
sql/create-financial-transactions.sql

# 6. 인덱스 생성 (성능 최적화)
sql/add-indexes.sql

# 7. 회원 승인 시스템
sql/add-membership-approval.sql

# 8. 파일 업데이트 권한 설정
sql/add-files-update-policy.sql
```

#### Supabase Storage 설정

1. Supabase Dashboard → **Storage** 메뉴 이동
2. 다음 버킷(Bucket) 생성:
   - `files` (공개 버킷, 파일 업로드용)
   - `expense_receipts` (비공개 버킷, 영수증 이미지용)

3. Storage 정책(RLS) 설정:

```sql
-- files 버킷: 인증된 사용자만 업로드/조회 가능
CREATE POLICY "인증된 사용자 업로드 가능"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'files');

CREATE POLICY "인증된 사용자 조회 가능"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'files');
```

### 6. 서버 실행

#### 6-1. 개발 모드 (로컬)

```bash
# 백엔드 서버 실행 (터미널 1)
cd server
npm run dev
# → http://localhost:3001 에서 실행됨

# 프론트엔드 실행 (터미널 2)
# HTML 파일을 직접 열거나 Live Server 사용
# 예: VS Code의 Live Server 확장 프로그램 사용
# → http://localhost:5500 (또는 다른 포트)에서 실행됨
```

#### 6-2. 프로덕션 모드

```bash
# 서버 실행
cd server
npm start
```

---

## 🎯 사용 가이드

### 첫 로그인 (온보딩 플로우)

AssoAI는 새로운 사용자를 위한 간편한 온보딩 프로세스를 제공합니다.

#### 1️⃣ Google 로그인

1. `auth.html` 페이지에서 **"Google로 로그인"** 버튼 클릭
2. Google 계정 선택 및 권한 승인
3. 자동으로 `onboarding.html`로 리디렉션

#### 2️⃣ 이름 입력

- Google 계정의 이름이 자동으로 입력됨 (수정 가능)
- 다른 사용자들에게 표시될 이름 설정

#### 3️⃣ 조직 선택

두 가지 옵션 중 선택:

**A. 학생회 만들기** (회장/임원용)
- 학교명, 조직명, 조직 유형 입력
- 자동으로 회장(OWNER) 권한 부여
- 즉시 서비스 이용 가능

**B. 기존 학생회 가입** (일반 회원용)
- 학교명 또는 조직명으로 검색
- 가입 신청 → 관리자 승인 대기
- 승인 후 로그인하여 이용 가능

#### 4️⃣ 메인 페이지 진입

- 온보딩 완료 후 `demo.html`로 자동 이동
- 모든 기능 사용 가능

### 주요 기능 사용법

#### 📂 문서 업로드

1. 좌측 사이드바 → **"자료 관리"** 클릭
2. **"파일 업로드"** 버튼 클릭
3. 파일 선택 (PDF, DOCX, PPTX, HWP, 이미지 등)
4. AI가 자동으로 분류 (행사/부서별)
5. OCR로 텍스트 추출 및 벡터 임베딩 생성

#### 💰 예산 관리

1. 좌측 사이드바 → **"예산/회계"** 클릭
2. **"거래 내역 추가"** 또는 **"Excel 업로드"**
3. 행사별/부서별 수입/지출 현황 확인
4. 증빙 자료 첨부 가능

#### 📅 일정 관리

1. 좌측 사이드바 → **"일정 관리"** 클릭
2. **"일정 추가"** 버튼 클릭
3. 일정 유형 선택 (학사/행사/회의/기타)
4. 캘린더 및 타임라인 뷰로 확인

#### 👥 회원 승인 (임원/회장만)

1. 우측 상단 프로필 클릭 → **"임원 승인 관리"**
2. 가입 신청 목록 확인
3. **승인** 또는 **거절** 버튼 클릭

---

## 📁 프로젝트 구조

```
AssoAI-Landing/
├── config/                 # 설정 파일
│   ├── env.example.js     # 환경 변수 템플릿 (프론트엔드)
│   ├── env.js             # 환경 변수 (Git 제외)
│   ├── supabase-config.js # Supabase 클라이언트 설정
│   ├── openai-config.js   # OpenAI 클라이언트 설정
│   └── gemini-config.js   # Gemini 클라이언트 설정
│
├── server/                 # 백엔드 서버
│   ├── routes/            # API 라우트
│   │   ├── convert.js     # 파일 변환 API
│   │   └── embed.js       # 임베딩 생성 API
│   ├── converters/        # 파일 변환기
│   │   ├── pdf.js
│   │   ├── docx.js
│   │   ├── pptx.js
│   │   └── hwp.js
│   ├── .env.example       # 환경 변수 템플릿 (백엔드)
│   ├── .env               # 환경 변수 (Git 제외)
│   ├── server.js          # Express 서버
│   └── package.json
│
├── src/                    # 프론트엔드 소스
│   ├── js/
│   │   ├── auth.js        # 인증 로직
│   │   ├── main.js        # 메인 앱 로직
│   │   ├── cache.js       # 캐싱 시스템
│   │   ├── state.js       # 전역 상태 관리
│   │   └── render/        # UI 렌더링 모듈
│   │       ├── home.js
│   │       ├── inbox.js
│   │       ├── events.js
│   │       ├── budget.js
│   │       └── ...
│   └── css/
│       └── styles.css     # 커스텀 스타일
│
├── sql/                    # 데이터베이스 마이그레이션
│   ├── database-schema.sql
│   ├── create-profiles.sql
│   ├── create-organizations.sql
│   ├── create-financial-transactions.sql
│   └── ...
│
├── templates/              # AI 프롬프트 템플릿
│   ├── admission_ceremony_official.md
│   ├── festival_booth_official.md
│   └── ...
│
├── demo.html               # 메인 앱 페이지
├── auth.html               # 로그인/회원가입 페이지
├── index.html              # 랜딩 페이지
└── README.md
```

---

## 📚 주요 기능 상세

### 1. 문서 업로드 및 AI 분류

```javascript
// 파일 업로드 → OCR 처리 → 임베딩 생성 → AI 분류
// src/js/render/inbox.js 참고
```

**지원 파일 형식:**
- 📄 PDF (.pdf)
- 📝 Word (.docx)
- 📊 PowerPoint (.pptx)
- 🇰🇷 한글 (.hwp)
- 🖼️ 이미지 (.jpg, .png, .gif)

### 2. 예산 관리

```javascript
// Excel 업로드 → 파싱 → DB 저장 → 대시보드 표시
// src/js/render/budget.js 참고
```

**예산 데이터 구조:**
```javascript
{
  date: '2025-01-15',
  type: 'EXPENSE',  // or 'INCOME'
  amount: 50000,
  title: '행사 물품 구매',
  category: '행사비',
  dept_name: '총무부',
  payment_method: '법인카드',
  receipt_required: true
}
```

### 3. 성능 최적화

- **캐싱 전략**: 5분간 localStorage 캐시 유지 (stale-while-revalidate)
- **백그라운드 페칭**: UI 렌더링 후 데이터 갱신
- **Lazy Loading**: 큰 라이브러리(XLSX, PDF.js)는 필요할 때 로드
- **DB 워밍업**: 초기 로딩 시 Supabase 연결 미리 준비

---

## 👨‍💻 개발 가이드

### 코드 스타일

- **JavaScript**: ES6+ 문법 사용
- **함수명**: camelCase (예: `loadUserProfile`)
- **상수명**: UPPER_SNAKE_CASE (예: `MAX_FILE_SIZE`)
- **주석**: 한글 사용 가능, 핵심 로직에는 영문 주석 병행

### Git 워크플로우

```bash
# 1. 최신 코드 가져오기
git pull origin main

# 2. 새 브랜치 생성
git checkout -b feature/새기능

# 3. 코드 작성 및 커밋
git add .
git commit -m "feat: 새로운 기능 추가"

# 4. 푸시
git push origin feature/새기능

# 5. Pull Request 생성
```

### 커밋 메시지 규칙

```
feat: 새로운 기능 추가
fix: 버그 수정
docs: 문서 수정
style: 코드 포맷팅
refactor: 코드 리팩토링
test: 테스트 코드 추가
chore: 빌드/설정 변경
```

### 주요 파일 수정 시 주의사항

#### `src/js/main.js` 수정 시
- 성능에 영향을 주는 초기화 로직이 많으므로 신중히 수정
- 캐싱 전략 변경 시 `cache.js`도 함께 확인

#### DB 스키마 변경 시
1. `sql/` 폴더에 마이그레이션 파일 추가
2. RLS 정책도 함께 업데이트
3. 프론트엔드 타입 정의 확인

#### 환경 변수 추가 시
1. `config/env.example.js` 업데이트
2. `server/.env.example` 업데이트 (백엔드 필요 시)
3. README의 환경 변수 섹션 업데이트

---

## 🌐 배포

### Vercel 배포 (프론트엔드 + 서버리스)

```bash
# Vercel CLI 설치
npm i -g vercel

# 배포
vercel

# 프로덕션 배포
vercel --prod
```

**환경 변수 설정:**
1. Vercel Dashboard → 프로젝트 → Settings → Environment Variables
2. 모든 `ENV` 변수 추가 (`config/env.js` 참고)
3. 서버 환경 변수도 추가 (`server/.env` 참고)

---

## 🔧 문제 해결

### "Supabase 환경 변수가 설정되지 않았습니다" 오류

```bash
# config/env.js 파일이 있는지 확인
ls -la config/env.js

# 없다면 example에서 복사
cp config/env.example.js config/env.js

# 실제 API 키 입력
vi config/env.js
```

### 파일 업로드 실패

1. **Supabase Storage 버킷 확인**:
   - `files` 버킷이 생성되어 있는지 확인
   - Storage 정책(RLS)이 올바르게 설정되어 있는지 확인

2. **파일 크기 제한**:
   - 기본 최대 파일 크기: 50MB
   - Supabase 무료 플랜: 1GB 스토리지 제한

### "profiles 조회 실패" 또는 RLS 오류

```sql
-- Supabase SQL Editor에서 RLS 정책 확인
SELECT * FROM pg_policies WHERE tablename = 'profiles';

-- 정책이 없다면 sql/create-profiles.sql 다시 실행
```

### 서버 연결 오류 (localhost:3001)

```bash
# 서버가 실행 중인지 확인
cd server
npm run dev

# 포트가 이미 사용 중이라면
# server/.env에서 PORT 변경
PORT=3002
```

### 캐시 문제로 이전 데이터가 보일 때

```javascript
// 브라우저 콘솔에서 캐시 초기화
localStorage.clear();
location.reload();
```

### 브라우저 콘솔에서 Supabase 쿼리 실행하기

브라우저 콘솔에서 데이터를 직접 조회하려면 `async` 함수로 감싸야 합니다:

```javascript
// ✅ 올바른 방법 (async 함수로 감싸기)
(async () => {
  const currentOrg = JSON.parse(localStorage.getItem('current_org'));
  console.log('조직 ID:', currentOrg?.id);
  console.log('조직 이름:', currentOrg?.org_name);
  
  const { data, error } = await window.supabaseClient
    .from('org_memberships')
    .select('*')
    .eq('org_id', currentOrg?.id)
    .eq('status', 'PENDING');
  
  console.log('결과:', { data, error });
})();

// ❌ 잘못된 방법 (Safari 등에서 오류 발생)
// const result = await window.supabaseClient.from('org_memberships')...
// → SyntaxError: Unexpected identifier 'window'
```

**참고**: Chrome DevTools는 top-level `await`를 지원하지만, Safari 등 일부 브라우저는 지원하지 않습니다.

---

## 🤝 기여하기

프로젝트에 기여해주셔서 감사합니다! 다음 절차를 따라주세요:

1. **Fork** 이 저장소
2. **Clone** 본인의 Fork
3. 새로운 **브랜치** 생성 (`git checkout -b feature/amazing-feature`)
4. **커밋** (`git commit -m 'feat: Add amazing feature'`)
5. **푸시** (`git push origin feature/amazing-feature`)
6. **Pull Request** 생성

### 기여 가이드라인

- 코드 작성 전에 이슈를 먼저 등록해주세요
- 커밋 메시지는 [규칙](#커밋-메시지-규칙)을 따라주세요
- PR에는 변경 사항에 대한 명확한 설명을 포함해주세요
- 테스트 가능한 경우 테스트 코드를 함께 작성해주세요

---

## 📞 문의 및 지원

- **이슈 등록**: [GitHub Issues](https://github.com/your-username/AssoAI-Landing/issues)
- **이메일**: your-email@example.com
- **문서**: [프로젝트 Wiki](https://github.com/your-username/AssoAI-Landing/wiki)

---

## 📄 라이선스

이 프로젝트는 MIT 라이선스 하에 배포됩니다. 자세한 내용은 [LICENSE](LICENSE) 파일을 참조하세요.

---

## 🙏 감사의 말

이 프로젝트는 다음 오픈소스 프로젝트들을 사용합니다:

- [Supabase](https://supabase.com/) - 백엔드 인프라
- [OpenAI](https://openai.com/) - AI/LLM 서비스
- [Tailwind CSS](https://tailwindcss.com/) - UI 프레임워크
- [XLSX.js](https://sheetjs.com/) - Excel 파일 처리
- [PDF.js](https://mozilla.github.io/pdf.js/) - PDF 렌더링
- [Mammoth.js](https://github.com/mwilliamson/mammoth.js) - DOCX 변환

---

<div align="center">

**Made with ❤️ by AssoAI Team**

[⬆ 맨 위로 돌아가기](#-assoai---학생자치-조직-운영-os)

</div>
