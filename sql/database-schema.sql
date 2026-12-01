-- ===========================================
-- Asso AI MVP Optimized Schema (PostgreSQL)
-- 12 tables + indexes + views
-- Optimized for: 임기 중심 관리, 인박스 UX, JSONB 활용
-- ===========================================

create extension if not exists "uuid-ossp";

-- -------------------------------------------
-- 1) Organization / Term / User / Membership
-- -------------------------------------------

create table organizations (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  org_type text not null check (org_type in (
    'UNIVERSITY','STUDENT_COUNCIL','DEPARTMENT_COUNCIL','CLUB_UNION','CLUB','OTHER'
  )),
  created_at timestamptz not null default now()
);

-- 임기(대수) 단위로 데이터가 끊기지 않게 묶는 핵심 테이블
create table terms (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references organizations(id) on delete cascade,
  year int not null,                 -- ex) 2025
  term_name text,                    -- ex) 제34대
  start_date date,
  end_date date,
  status text not null default 'ACTIVE' check (status in ('PLANNED','ACTIVE','ARCHIVED')),
  created_at timestamptz not null default now(),
  unique (organization_id, year)
);

create table users (
  id uuid primary key default uuid_generate_v4(),
  email text unique,
  display_name text not null,
  created_at timestamptz not null default now()
);

-- 한 유저가 여러 조직에 소속될 수 있게 분리(중요)
create table memberships (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role text not null check (role in (
    'PRESIDENT','VICE_PRESIDENT','SECRETARY_GENERAL','TREASURER','DEPT_HEAD','MEMBER','AUDITOR','SCHOOL_ADMIN'
  )),
  is_active boolean not null default true,
  joined_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create index idx_memberships_org on memberships(organization_id);
create index idx_memberships_user on memberships(user_id);

-- -------------------------------------------
-- 2) Inbox Files (원본) + AI Analyses
-- -------------------------------------------

-- 데모의 "자료를 던져넣는 인박스"를 시스템의 중심으로 둠
create table files (
  id uuid primary key default uuid_generate_v4(),
  term_id uuid not null references terms(id) on delete cascade,
  uploaded_by uuid references users(id) on delete set null,

  original_name text not null,
  mime_type text,
  file_kind text not null check (file_kind in ('AUDIO','IMAGE','DOC','PDF','ARCHIVE','TEXT','OTHER')),

  storage_key text not null,         -- S3 key or storage path
  size_bytes bigint,

  inbox_tag text,                    -- 예: "회의록 후보", "예산·영수증", "공문 후보"
  status text not null default 'UPLOADED'
    check (status in ('UPLOADED','PROCESSING','ANALYZED','FAILED')),

  created_at timestamptz not null default now()
);

create index idx_files_term_created on files(term_id, created_at desc);
create index idx_files_term_status on files(term_id, status);
create index idx_files_tag on files(inbox_tag);

-- AI 분석 결과(분류/요약/STT/OCR 등). 재분석/버전 관리 대비
create table analyses (
  id uuid primary key default uuid_generate_v4(),
  file_id uuid not null references files(id) on delete cascade,

  analysis_type text not null check (analysis_type in ('CLASSIFY','SUMMARY','STT','OCR','EXTRACT')),
  model text,                         -- ex) gpt-4o, whisper, clova-ocr
  summary text,                       -- 빠른 리스트용 요약
  result_json jsonb not null,         -- 원문/추출키/신뢰도/라벨 등

  created_at timestamptz not null default now()
);

create index idx_analyses_file_created on analyses(file_id, created_at desc);

-- -------------------------------------------
-- 3) Meetings (회의록: MVP 최적화를 위해 JSONB 1테이블)
-- -------------------------------------------

create table meetings (
  id uuid primary key default uuid_generate_v4(),
  term_id uuid not null references terms(id) on delete cascade,

  title text not null,
  meeting_at timestamptz,
  duration_minutes int,
  attendees_count int,
  absent_count int,

  -- 연결된 원본(녹음/녹취/메모 파일 등)
  source_file_id uuid references files(id) on delete set null,

  -- MVP: 안건/결정/액션아이템을 JSONB로 통합 (조인 최소화)
  -- 예시:
  -- {
  --   "decisions":[...],
  --   "agenda":[{"title":"...", "content":"..."}],
  --   "action_items":[{"title":"...", "owner":"...", "due_date":"2025-03-25", "status":"TODO"}]
  -- }
  minutes_json jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now()
);

create index idx_meetings_term_date on meetings(term_id, meeting_at desc);

-- 결정/액션아이템을 JSONB로 저장할 때 자주 쓰는 키 검색을 위한 GIN 인덱스(선택이지만 추천)
create index idx_meetings_minutes_gin on meetings using gin (minutes_json);

-- -------------------------------------------
-- 4) Budget + Expenses + Receipt Links
-- -------------------------------------------

-- 예산(임기 단위 1개 또는 여러 개 가능)
create table budgets (
  id uuid primary key default uuid_generate_v4(),
  term_id uuid not null references terms(id) on delete cascade,
  name text not null,                 -- ex) 2025 학생회 예산
  currency text not null default 'KRW',
  created_at timestamptz not null default now()
);

create index idx_budgets_term on budgets(term_id);

-- 지출(원장). "spent_amount" 같은 집계 컬럼은 두지 않고, 필요 시 집계/뷰로 계산
create table expenses (
  id uuid primary key default uuid_generate_v4(),
  budget_id uuid not null references budgets(id) on delete cascade,

  dept_name text,                     -- MVP: 부서 테이블 생략하고 텍스트로(원하면 나중에 department로 승격)
  category text,                      -- ex) 홍보비/행사비/운영비
  title text not null,                -- ex) 대동제 포스터 인쇄
  amount bigint not null check (amount >= 0),
  spent_on date,

  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index idx_expenses_budget_date on expenses(budget_id, spent_on desc);
create index idx_expenses_budget_created on expenses(budget_id, created_at desc);

-- 영수증/증빙은 "files"에 원본이 있고, expense와 연결만 해줌
create table expense_receipts (
  id uuid primary key default uuid_generate_v4(),
  expense_id uuid not null references expenses(id) on delete cascade,
  file_id uuid not null references files(id) on delete cascade,

  -- OCR 결과를 여기에 저장해도 되고(간단), analyses(OCR)로만 관리해도 됨
  ocr_json jsonb,

  created_at timestamptz not null default now(),
  unique (expense_id, file_id)
);

create index idx_expense_receipts_expense on expense_receipts(expense_id);

-- -------------------------------------------
-- 5) Projects (공약/프로젝트) + Tasks
-- -------------------------------------------

create table projects (
  id uuid primary key default uuid_generate_v4(),
  term_id uuid not null references terms(id) on delete cascade,

  title text not null,
  description text,

  status text not null default 'TODO' check (status in ('TODO','PROGRESS','DONE','ON_HOLD')),
  priority text not null default 'MEDIUM' check (priority in ('LOW','MEDIUM','HIGH')),

  owner_label text,                   -- ex) "회장", "기획국장"
  due_date date,

  created_at timestamptz not null default now()
);

create index idx_projects_term_status on projects(term_id, status);
create index idx_projects_term_due on projects(term_id, due_date);

create table tasks (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references projects(id) on delete cascade,
  term_id uuid not null references terms(id) on delete cascade,

  title text not null,
  status text not null default 'TODO' check (status in ('TODO','PROGRESS','DONE','BLOCKED')),
  priority text not null default 'MEDIUM' check (priority in ('LOW','MEDIUM','HIGH')),

  assignee_user_id uuid references users(id) on delete set null,
  assignee_label text,                -- ex) "복지국장"

  due_date date,
  created_at timestamptz not null default now()
);

create index idx_tasks_term_status_due on tasks(term_id, status, due_date);
create index idx_tasks_project on tasks(project_id);

-- -------------------------------------------
-- 6) Asso AI Chat (컨텍스트 포함)
-- -------------------------------------------

create table chat_messages (
  id uuid primary key default uuid_generate_v4(),
  term_id uuid not null references terms(id) on delete cascade,
  user_id uuid references users(id) on delete set null,

  context_tab text not null check (context_tab in ('HOME','INBOX','MEETING','BUDGET','PROJECTS')),
  conversation_id uuid not null,      -- 세션 테이블 없이 이 값으로 묶음(테이블 수 절감)

  role text not null check (role in ('user','ai','system')),
  content text not null,

  created_at timestamptz not null default now()
);

create index idx_chat_term_conv_created on chat_messages(term_id, conversation_id, created_at);

-- -------------------------------------------
-- 7) Performance Views (대시보드 최적화)
-- -------------------------------------------

-- 홈 대시보드에서 자주 쓰는 값: 미처리 인박스 건수
create view v_inbox_pending_count as
select term_id, count(*) as pending_count
from files
where status in ('UPLOADED','PROCESSING')
group by term_id;

-- 예산 소진(간단 집계)
create view v_budget_usage as
select b.id as budget_id,
       b.term_id,
       coalesce(sum(e.amount), 0) as spent_amount
from budgets b
left join expenses e on e.budget_id = b.id
group by b.id, b.term_id;

-- -------------------------------------------
-- 8) Row Level Security (RLS) 설정
-- -------------------------------------------

-- RLS 활성화
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE files ENABLE ROW LEVEL SECURITY;
ALTER TABLE analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;

-- RLS 정책: 같은 조직 멤버만 접근 가능

-- Organizations: 멤버십이 있는 조직만 조회
CREATE POLICY "Members can view their organizations"
  ON organizations FOR SELECT
  USING (
    id IN (
      SELECT organization_id FROM memberships WHERE user_id = auth.uid()
    )
  );

-- Terms: 소속 조직의 임기만 접근
CREATE POLICY "Members can access their organization terms"
  ON terms FOR ALL
  USING (
    organization_id IN (
      SELECT organization_id FROM memberships WHERE user_id = auth.uid()
    )
  );

-- Files: 같은 조직 임기의 파일만 접근
CREATE POLICY "Members can access term files"
  ON files FOR ALL
  USING (
    term_id IN (
      SELECT t.id FROM terms t
      JOIN memberships m ON m.organization_id = t.organization_id
      WHERE m.user_id = auth.uid()
    )
  );

-- Meetings: 같은 조직 임기의 회의만 접근
CREATE POLICY "Members can access term meetings"
  ON meetings FOR ALL
  USING (
    term_id IN (
      SELECT t.id FROM terms t
      JOIN memberships m ON m.organization_id = t.organization_id
      WHERE m.user_id = auth.uid()
    )
  );

-- Budgets: 같은 조직 임기의 예산만 접근
CREATE POLICY "Members can access term budgets"
  ON budgets FOR ALL
  USING (
    term_id IN (
      SELECT t.id FROM terms t
      JOIN memberships m ON m.organization_id = t.organization_id
      WHERE m.user_id = auth.uid()
    )
  );

-- Projects: 같은 조직 임기의 프로젝트만 접근
CREATE POLICY "Members can access term projects"
  ON projects FOR ALL
  USING (
    term_id IN (
      SELECT t.id FROM terms t
      JOIN memberships m ON m.organization_id = t.organization_id
      WHERE m.user_id = auth.uid()
    )
  );

-- Chat Messages: 같은 조직 임기의 채팅만 접근
CREATE POLICY "Members can access term chats"
  ON chat_messages FOR ALL
  USING (
    term_id IN (
      SELECT t.id FROM terms t
      JOIN memberships m ON m.organization_id = t.organization_id
      WHERE m.user_id = auth.uid()
    )
  );

-- -------------------------------------------
-- 9) Storage 버킷 (Supabase Dashboard에서 수동 생성)
-- -------------------------------------------

-- 필요한 버킷:
-- 1. asso-files: 범용 파일 (회의 녹음, 문서 등)
-- 2. receipts: 영수증 이미지
-- 3. profile-images: 프로필 사진 (선택)

