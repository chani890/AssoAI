<div align="center">

# AssoAI

**학생회와 동아리의 운영 기록을 다음 집행부로 잇는 웹·모바일 플랫폼**

[사용 흐름](#사용-흐름) · [주요 기능](#주요-기능) · [구현 포인트](#구현-포인트) · [기술 스택](#기술-스택) · [로컬 실행](#로컬-실행)

</div>

---

## 사용 흐름

집행부가 바뀌면 행사 기획서, 일정, 예산 기록을 여러 곳에서 다시 찾아야 합니다. AssoAI는 운영 자료를 조직에 남기고, 새 집행부가 **질문에서 답변을 거쳐 원본 문서까지** 찾아갈 수 있게 합니다.

> **인수인계에서 이렇게 씁니다** · 새 집행부가 “작년 축제 준비 자료는 어디 있어?”라고 물으면, AI가 관련 기록을 찾아 답변합니다. 답변에 연결된 문서 출처를 열어 기획서 원본을 확인할 수 있습니다.

```mermaid
flowchart LR
    Record["이전 집행부<br/>운영 자료 등록"]
    Ask["새 집행부<br/>AI에 질문"]
    Answer["AI 어시스턴트<br/>조직 자료 기반 답변"]
    Verify["새 집행부<br/>출처 문서 확인"]

    Record --> Ask --> Answer --> Verify
```

| 단계 | 화면에서 일어나는 일 |
| --- | --- |
| **01 · 기록 남기기** | 운영 문서를 조직 문서함에 올리고 일정과 예산 내역을 기록합니다. |
| **02 · 질문하기** | 웹이나 모바일의 AI 어시스턴트에 지난 행사 자료나 조직 운영 내역을 묻습니다. |
| **03 · 답변 확인하기** | 질문과 관련된 문서 근거를 찾아 답변에 사용합니다. 모바일은 달력과 예산 원장도 함께 조회합니다. |
| **04 · 원본 열기** | 답변에 연결된 문서 출처에서 문서 상세 화면과 원본을 확인합니다. |

## 주요 기능

| 기능 | 제공 범위 |
| --- | --- |
| **문서함과 AI 검색** | 문서 업로드, 분석 결과와 원본 조회, 조직 자료에 대한 자연어 질문 |
| **일정과 예산** | 조직 일정 확인, 수입·지출 원장 조회, 모바일 영수증 등록 |
| **팀 채팅** | 채팅방에서 메시지와 첨부파일 공유 |
| **조직 관리** | 가입 요청·승인, 멤버 권한 관리 |

## 구현 포인트

- **질문에 필요한 조직 자료를 모아 답변** · 모바일은 질문에 파일명이 들어 있으면 해당 문서를 먼저 찾습니다. 일반 질문은 조직 문서에서 관련 구간을 고르고, 달력과 예산 원장을 함께 조회해 답변 맥락을 만듭니다. [문서 검색](mobile/services/assoai.ts) · [AI 요청 흐름](mobile/context/AssoAIProvider.tsx)
- **답변에서 출처 확인** · 모바일 답변에 표시된 문서명이 조직 문서와 일치하면 해당 문서 상세로 이동할 수 있습니다. [출처 표시와 화면 이동](mobile/components/ChatBubble.tsx)
- **조직별 접근 제어와 화면 상태 관리** · Supabase Auth와 PostgreSQL RLS로 멤버십과 승인 상태에 따라 데이터 접근을 제한합니다. 모바일에서 채팅방을 바꾼 뒤 늦게 도착한 이전 응답이 화면을 덮어쓰지 않도록 현재 방과 요청 순서를 확인합니다. [접근 정책](sql/require-approved-org-access.sql) · [모바일 기능 점검](docs/mobile-functional-review-2026-11-01.md)

## 기술 스택

| 구분 | 기술 | 적용한 곳 |
| --- | --- | --- |
| 웹 | Vanilla JavaScript, HTML, Tailwind CSS | [랜딩 페이지](index.html), [웹 앱](demo.html), [화면 로직](src/) |
| 모바일 | React Native, Expo Router, TypeScript | [Expo 앱](mobile/)과 모바일 서비스 |
| 서버 | Node.js, Express | [문서 변환, 임베딩, AI 및 팀 채팅 API](server/) |
| 인증·데이터 | Supabase Auth, PostgreSQL, Storage | [조직 데이터와 접근 정책](sql/), 원본 문서와 증빙 저장 |
| AI | OpenAI API | 문서 임베딩 생성과 조직 자료를 바탕으로 한 답변 |

## 로컬 실행

모바일은 [`.node-version`](mobile/.node-version)에 지정된 Node.js 버전을 기준으로 실행합니다.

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
