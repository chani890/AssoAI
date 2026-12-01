# 📁 AssoAI 프로젝트 구조

```
AssoAI-Landing/
│
├── 📄 index.html              # 랜딩 페이지
├── 📄 auth.html               # 로그인/회원가입
├── 📄 onboarding.html         # 온보딩 (이름/조직)
├── 📄 pending.html            # 승인 대기
├── 📄 demo.html               # 메인 애플리케이션
│
├── 🎨 config/                 # 설정 파일
│   ├── env.js                 # 환경 변수 (Git 제외)
│   ├── env.example.js         # 환경 변수 예시
│   ├── supabase-config.js     # Supabase 초기화
│   ├── openai-config.js       # OpenAI 설정
│   └── gemini-config.js       # Gemini 설정
│
├── 💻 src/                    # 프론트엔드 소스
│   ├── js/
│   │   ├── main.js            # 메인 로직 (라우팅, 온보딩)
│   │   ├── auth.js            # 인증 (Google OAuth, 이메일)
│   │   ├── onboarding.js      # 온보딩 플로우
│   │   ├── organization.js    # 조직 관리 (승인, 멤버)
│   │   ├── api.js             # API 호출 (파일 변환 등)
│   │   ├── utils.js           # 유틸리티 함수
│   │   ├── cache.js           # 캐싱 로직
│   │   └── render/            # UI 렌더링
│   │       ├── navigation.js  # 사이드바 메뉴
│   │       ├── home.js        # 홈 대시보드
│   │       ├── inbox.js       # 인박스 (파일 업로드)
│   │       ├── approval.js    # 승인 관리
│   │       ├── members.js     # 조직원 관리
│   │       ├── organization-info.js  # 조직 정보
│   │       ├── budget.js      # 예산 관리
│   │       ├── calendar.js    # 연도별 기록
│   │       ├── events.js      # 행사 관리
│   │       └── chat.js        # AI 챗봇
│   │
│   └── css/
│       └── styles.css         # 커스텀 스타일
│
├── 🗄️ sql/                    # Supabase 스키마
│   ├── database-schema.sql    # 전체 스키마
│   ├── create-profiles.sql    # 프로필 테이블
│   ├── create-organizations.sql  # 조직/멤버십
│   ├── add-events-table.sql   # 행사 테이블
│   └── fix-membership-rls.sql # RLS 수정 (실무용)
│
├── 🐳 server/                 # 변환 서버 (Docker)
│   ├── Dockerfile             # ✅ LibreOffice + Node.js
│   ├── .dockerignore          # Docker 빌드 최적화
│   ├── railway.json           # Railway 배포 설정
│   ├── convert-server.cjs     # Express 서버
│   ├── package.json           # 의존성
│   ├── converters/            # 변환 로직
│   │   ├── pdf.js
│   │   ├── docx.js
│   │   ├── pptx.js
│   │   ├── hwp.js
│   │   └── sofficeConverter.js
│   └── uploads/               # 임시 파일 (동적 생성)
│
├── ⚡ worker/                 # Cloudflare Worker
│   ├── index.js               # ✅ API 프록시
│   └── wrangler.toml          # Worker 설정
│
├── 📚 docs/                   # 배포 가이드
│   ├── DEPLOY_PRODUCTION.md   # ✅ 실무 배포 가이드
│   ├── DEPLOY_CLOUDFLARE.md   # Cloudflare Pages
│   └── README.md              # 프로젝트 개요
│
├── 🔧 scripts/                # 개발 도구
│   ├── start-dev.sh           # ✅ 로컬 개발 환경 실행
│   └── stop-dev.sh            # ✅ 개발 환경 종료
│
├── .gitignore                 # Git 제외 파일
├── .dockerignore              # Docker 제외 파일
└── README.md                  # 프로젝트 README

```

---

## 🎯 핵심 파일 설명

### 프론트엔드 (Cloudflare Pages)
- **index.html**: 랜딩 페이지, SEO 최적화
- **auth.html**: Google OAuth + 이메일 로그인
- **demo.html**: SPA 메인 애플리케이션
- **src/js/main.js**: 라우팅, 온보딩 체크, 세션 관리
- **src/js/render/***: 각 기능별 UI 렌더링

### 백엔드 (Railway Container)
- **server/Dockerfile**: LibreOffice + Node.js + 한글 폰트
- **server/convert-server.cjs**: 파일 변환 API
- **server/converters/***: PDF/DOCX/PPTX/HWP 변환 로직

### 인프라 (Cloudflare Worker)
- **worker/index.js**: API 프록시, CORS, 타임아웃 처리
- **worker/wrangler.toml**: Worker 배포 설정

### 데이터베이스 (Supabase)
- **sql/database-schema.sql**: 전체 스키마 (profiles, orgs, org_memberships, events, budgets)
- **sql/fix-membership-rls.sql**: RLS 정책 (실무 보안)

---

## 🔐 환경 변수 관리

### config/env.js (프론트엔드)
```javascript
const ENV = {
    SUPABASE_URL: 'https://xxx.supabase.co',
    SUPABASE_ANON_KEY: 'eyJxxx...',
    API_BASE_URL: 'https://api.assoai.workers.dev',  // Worker URL
    OPENAI_API_KEY: 'sk-...',
    GEMINI_API_KEY: '...'
};
```

### Cloudflare Worker (Dashboard)
```
CONTAINER_URL = https://your-railway-app.railway.app
```

### Railway (자동 주입)
```
PORT=3001
HOST=0.0.0.0
```

---

## 🚀 배포 흐름

### 개발 환경
```bash
./start-dev.sh
# → Docker: http://localhost:3001
# → Frontend: http://localhost:8000
```

### 프로덕션 배포
```bash
# 1. Container (Railway)
cd server && railway up

# 2. Worker (Cloudflare)
cd worker && wrangler deploy

# 3. Frontend (Cloudflare Pages)
git push  # 자동 배포
```

---

## 📊 성능 최적화

### 캐싱 전략
- **프론트엔드**: localStorage 캐싱 (1시간 TTL)
- **Worker**: Cloudflare CDN (자동)
- **Supabase**: Connection pooling (기본)

### 번들 크기
- **현재**: Vanilla JS (No build)
- **미래**: Vite 번들링 고려

### 이미지 최적화
- Cloudflare Image Resizing (Workers 연동 가능)

---

## 🔒 보안 체크리스트

- [x] Supabase RLS 활성화
- [x] Google OAuth HTTPS 리다이렉트
- [x] Worker CORS 설정
- [x] env.js Git 제외
- [ ] Worker 레이트리밋 (TODO)
- [ ] Supabase Row-level 암호화 (선택)

---

## 📞 문의

- GitHub Issues: [AssoAI/issues](https://github.com/...)
- Email: support@assoai.com




