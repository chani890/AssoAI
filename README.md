<div align="center">

# AssoAI

**학생회와 동아리를 위한 조직 운영 플랫폼**

문서, 일정, 예산, 대화를 한곳에 모아 다음 집행부가 지난 운영 기록을 이어받을 수 있게 합니다.

[주요 기능](#주요-기능) · [시스템 구조](#시스템-구조) · [구현 포인트](#구현-포인트) · [로컬 실행](#로컬-실행)

`Web · Vanilla JS` &nbsp; `Mobile · Expo / React Native` &nbsp; `Backend · Express / Supabase`

</div>

---

## 프로젝트 소개

집행부가 바뀔 때마다 행사 기획서, 집행 내역, 증빙, 대화 기록을 여러 곳에서 다시 찾아야 합니다. AssoAI는 이 기록을 조직 단위로 관리하고, 구성원이 웹과 모바일에서 같은 자료를 확인하거나 AI에 질문할 수 있도록 만든 프로젝트입니다.

> **사용 예시** · 새 집행부가 “작년 축제 준비 자료는 어디 있어?”라고 질문하면, AI가 검색된 조직 문서를 바탕으로 답변하고 확인할 수 있는 문서 출처를 함께 보여줍니다.

## 주요 기능

| 기능 | 할 수 있는 일 |
| --- | --- |
| **문서함** | 운영 문서를 업로드하고, 분석된 문서의 요약과 원본을 확인합니다. |
| **AI 어시스턴트** | 문서와 조직 데이터에 대해 자연어로 질문하고, 답변에 연결된 문서 출처를 확인합니다. |
| **예산과 증빙** | 수입·지출 내역을 조회하고, 모바일에서 영수증 사진으로 증빙 등록을 시작합니다. |
| **일정과 팀 채팅** | 조직 일정을 확인하고, 채팅방에서 팀원과 메시지·첨부파일을 주고받습니다. |
| **조직 관리** | 조직 가입을 요청하고, 관리자가 가입을 승인하거나 멤버 권한을 관리합니다. |

## 시스템 구조

```mermaid
flowchart LR
    Web["웹 앱<br/>Vanilla JavaScript · Tailwind CSS"]
    Mobile["모바일 앱<br/>React Native · Expo Router · TypeScript"]
    API["API 서버<br/>Node.js · Express"]
    Data["Supabase<br/>Auth · PostgreSQL/pgvector · Storage"]
    AI["OpenAI API<br/>답변 생성 · 임베딩"]

    Web --> Data
    Mobile --> Data
    Web --> API
    Mobile --> API
    API --> Data
    API --> AI
```

| 경로 | 역할 |
| --- | --- |
| [`demo.html`](demo.html), [`src/`](src/) | 웹 앱과 조직 운영 화면 |
| [`mobile/`](mobile/) | Expo 모바일 앱, 화면 라우팅, 서비스 모듈 |
| [`server/`](server/) | 문서 변환, 임베딩, AI 요청, 팀 채팅 API |
| [`sql/`](sql/) | PostgreSQL 스키마와 조직별 접근 정책 |
| [`index.html`](index.html) | 제품 소개 랜딩 페이지 |

## 구현 포인트

- **문서 기반 AI 답변** · 문서에서 텍스트를 추출하고 임베딩을 저장합니다. 질문과 관련된 문서·조직 데이터를 답변에 사용하고, 응답 화면에서 문서 출처를 열 수 있게 연결했습니다. [서버 임베딩](server/convert-server.cjs) · [모바일 AI 서비스](mobile/services/ai.ts)
- **조직별 데이터 접근 제어** · Supabase Auth와 PostgreSQL Row Level Security(RLS)를 사용해 조직 멤버십과 승인 상태에 따라 접근 범위를 제한합니다. [접근 정책 SQL](sql/require-approved-org-access.sql)
- **모바일 상태와 실패 처리** · 채팅방을 바꾼 뒤 이전 방의 응답이 도착해도 현재 화면을 덮어쓰지 않도록 방과 요청 순서를 확인합니다. 홈에서 일부 조회가 실패해도 성공한 항목을 유지합니다. [모바일 상태 관리](mobile/context/AssoAIProvider.tsx) · [모바일 기능 점검](docs/mobile-functional-review-2026-11-01.md)

## 로컬 실행

저장소에 접근 권한이 있는 계정으로 클론합니다. 모바일은 [`.node-version`](mobile/.node-version)의 Node.js 버전을 기준으로 실행합니다.

```bash
git clone https://github.com/chani890/AssoAI.git
cd AssoAI
```

<details>
<summary><strong>웹과 API 서버 실행</strong></summary>

1. [`server/.env.example`](server/.env.example)을 `server/.env`로 복사하고 개발용 Supabase와 서버용 OpenAI 환경변수를 설정합니다.
2. 웹 브라우저 설정은 [`config/env.js`](config/env.js)를 참고해 `config/env.local.js`에 개발용 Supabase URL과 공개 클라이언트 키, API 주소를 지정합니다. OpenAI 키는 서버 환경변수에 넣습니다.
3. 저장소 루트에서 아래 두 명령을 각각 별도 터미널로 실행합니다.

```bash
# API 서버
(cd server && npm ci && npm start)

# 웹
python3 -m http.server 8000
```

웹 앱은 [localhost:8000/demo.html](http://localhost:8000/demo.html)에서 열고, API 상태는 [localhost:3001/api/health](http://localhost:3001/api/health)에서 확인합니다.

</details>

<details>
<summary><strong>Expo 모바일 앱 실행</strong></summary>

```bash
cd mobile
cp .env.example .env
npm ci
npm start
```

[`mobile/.env.example`](mobile/.env.example)에 맞춰 개발용 Supabase를 설정합니다. Google 로그인을 테스트할 때는 Supabase Auth에 해당 실행 환경의 리디렉션 주소를 등록합니다. iOS와 Android 네이티브 빌드는 각각 `npm run ios`, `npm run android`로 실행합니다.

</details>

개발 환경의 DB 구성은 [스키마 SQL](sql/database-schema.sql)과 [프로젝트 구조 문서](PROJECT_STRUCTURE.md)를 참고하세요.

## 개발 상태

모바일 회의 메모·회의록 화면은 예시 데이터 기반 프로토타입입니다. 실제 저장과 AI 회의록 생성은 후속 범위입니다. [모바일 기능 점검](docs/mobile-functional-review-2026-11-01.md)

회귀 테스트는 웹·서버의 [`tests/`](tests/)와 [`server/tests/`](server/tests/), 모바일의 [`mobile/tests/`](mobile/tests/)에 있습니다.
