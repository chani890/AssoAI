from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter


ROOT = Path(__file__).resolve().parents[1]
OUTPUT_PATH = ROOT / "docs" / "AssoAI_DB_테이블별_상세명세서.xlsx"


@dataclass
class ColumnSpec:
    name: str
    type: str
    nullable: str
    pk: str = ""
    fk: str = ""
    default: str = ""
    constraints: str = ""
    description: str = ""
    source: str = ""
    confidence: str = "Confirmed"


@dataclass
class TableSpec:
    name: str
    category: str
    status: str
    purpose: str
    source: str
    notes: str
    columns: list[ColumnSpec]


def col(
    name: str,
    type: str,
    nullable: str,
    pk: str = "",
    fk: str = "",
    default: str = "",
    constraints: str = "",
    description: str = "",
    source: str = "",
    confidence: str = "Confirmed",
) -> ColumnSpec:
    return ColumnSpec(
        name=name,
        type=type,
        nullable=nullable,
        pk=pk,
        fk=fk,
        default=default,
        constraints=constraints,
        description=description,
        source=source,
        confidence=confidence,
    )


CURRENT_TABLES: list[TableSpec] = [
    TableSpec(
        name="profiles",
        category="Current",
        status="Active",
        purpose="사용자 프로필 및 플랫폼 관리자 플래그 관리",
        source="sql/create-profiles.sql, sql/add-org-creation-requests.sql",
        notes="Supabase auth.users 와 1:1 관계. is_platform_admin 컬럼이 후속 추가됨.",
        columns=[
            col("user_id", "uuid", "N", pk="Y", fk="auth.users.id", description="프로필 소유 사용자", source="create-profiles"),
            col("display_name", "text", "N", description="표시 이름", source="create-profiles"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="create-profiles"),
            col("updated_at", "timestamptz", "N", default="now()", description="수정 시각", source="create-profiles"),
            col("is_platform_admin", "boolean", "N", default="false", description="플랫폼 관리자 여부", source="add-org-creation-requests"),
        ],
    ),
    TableSpec(
        name="orgs",
        category="Current",
        status="Active",
        purpose="조직 기본 정보와 임기성 메타데이터 통합 관리",
        source="sql/create-organizations.sql, sql/simple-rename-term-to-org.sql",
        notes="초기엔 orgs, 이후 start_date/end_date/status 컬럼이 추가되어 terms 역할 일부를 흡수.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="gen_random_uuid()", description="조직 ID", source="create-organizations"),
            col("school_name", "text", "N", description="학교명", source="create-organizations"),
            col("org_name", "text", "N", description="조직명", source="create-organizations"),
            col("org_type", "text", "N", constraints="TOTAL_COUNCIL, DEPT_COUNCIL, CLUB", description="조직 유형", source="create-organizations"),
            col("term_number", "integer", "Y", description="기수", source="create-organizations"),
            col("created_by", "uuid", "N", fk="auth.users.id", description="조직 생성자", source="create-organizations"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="create-organizations"),
            col("updated_at", "timestamptz", "N", default="now()", description="수정 시각", source="create-organizations"),
            col("start_date", "date", "Y", description="임기 시작일", source="simple-rename-term-to-org"),
            col("end_date", "date", "Y", description="임기 종료일", source="simple-rename-term-to-org"),
            col("status", "text", "Y", default="ACTIVE", constraints="PLANNED, ACTIVE, ARCHIVED", description="조직/임기 상태", source="simple-rename-term-to-org"),
        ],
    ),
    TableSpec(
        name="org_memberships",
        category="Current",
        status="Active",
        purpose="사용자와 조직의 소속 관계 및 승인 상태 관리",
        source="sql/create-organizations.sql",
        notes="조직 생성 플로우와 권한 체크의 핵심 테이블.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="gen_random_uuid()", description="멤버십 ID", source="create-organizations"),
            col("org_id", "uuid", "N", fk="orgs.id", constraints="UNIQUE(org_id, user_id)", description="소속 조직", source="create-organizations"),
            col("user_id", "uuid", "N", fk="auth.users.id", constraints="UNIQUE(org_id, user_id)", description="소속 사용자", source="create-organizations"),
            col("role", "text", "N", constraints="OWNER, ADMIN, MEMBER", description="조직 내 역할", source="create-organizations"),
            col("status", "text", "N", constraints="APPROVED, PENDING, REJECTED", description="가입 상태", source="create-organizations"),
            col("joined_at", "timestamptz", "N", default="now()", description="가입 시각", source="create-organizations"),
        ],
    ),
    TableSpec(
        name="org_creation_requests",
        category="Current",
        status="Active",
        purpose="새 조직 생성 승인 요청 접수 및 검토 기록",
        source="sql/add-org-creation-requests.sql",
        notes="플랫폼 관리자 검토 프로세스용 테이블.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="gen_random_uuid()", description="요청 ID", source="add-org-creation-requests"),
            col("requester_user_id", "uuid", "N", fk="auth.users.id", description="요청자", source="add-org-creation-requests"),
            col("requester_display_name", "text", "Y", description="요청 시점 표시 이름", source="add-org-creation-requests"),
            col("requester_email", "text", "Y", description="요청 시점 이메일", source="add-org-creation-requests"),
            col("school_name", "text", "N", description="학교명", source="add-org-creation-requests"),
            col("org_name", "text", "N", description="생성 희망 조직명", source="add-org-creation-requests"),
            col("org_type", "text", "N", constraints="TOTAL_COUNCIL, DEPT_COUNCIL, CLUB", description="조직 유형", source="add-org-creation-requests"),
            col("term_number", "integer", "Y", description="기수", source="add-org-creation-requests"),
            col("status", "text", "N", default="PENDING", constraints="PENDING, APPROVED, REJECTED", description="검토 상태", source="add-org-creation-requests"),
            col("review_note", "text", "Y", description="검토 메모", source="add-org-creation-requests"),
            col("approved_by", "uuid", "Y", fk="auth.users.id", description="승인/반려 처리자", source="add-org-creation-requests"),
            col("approved_at", "timestamptz", "Y", description="처리 시각", source="add-org-creation-requests"),
            col("approved_org_id", "uuid", "Y", fk="orgs.id", description="승인 후 연결된 조직", source="add-org-creation-requests"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="add-org-creation-requests"),
            col("updated_at", "timestamptz", "N", default="now()", description="수정 시각", source="add-org-creation-requests"),
        ],
    ),
    TableSpec(
        name="platform_announcements",
        category="Current",
        status="Active",
        purpose="플랫폼 공지사항 게시",
        source="sql/add-platform-announcements.sql",
        notes="플랫폼 관리자가 등록/수정하는 공지 테이블.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="gen_random_uuid()", description="공지 ID", source="add-platform-announcements"),
            col("title", "text", "N", description="공지 제목", source="add-platform-announcements"),
            col("content", "text", "N", description="공지 본문", source="add-platform-announcements"),
            col("is_pinned", "boolean", "N", default="false", description="상단 고정 여부", source="add-platform-announcements"),
            col("created_by", "uuid", "Y", fk="auth.users.id", description="작성자", source="add-platform-announcements"),
            col("published_at", "timestamptz", "N", default="now()", description="게시 시각", source="add-platform-announcements"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="add-platform-announcements"),
            col("updated_at", "timestamptz", "N", default="now()", description="수정 시각", source="add-platform-announcements"),
        ],
    ),
    TableSpec(
        name="files",
        category="Current",
        status="Active",
        purpose="업로드 원본 파일 메타데이터",
        source="sql/database-schema.sql, sql/add-events-table.sql, sql/simple-rename-term-to-org.sql",
        notes="기본 스키마의 term_id가 운영 설계에서 org_id로 전환됨. event_id 컬럼이 후속 추가됨.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="uuid_generate_v4()", description="파일 ID", source="database-schema"),
            col("org_id", "uuid", "N", fk="orgs.id", description="소속 조직", source="simple-rename-term-to-org"),
            col("uploaded_by", "uuid", "Y", fk="users.id", description="업로드 사용자", source="database-schema"),
            col("original_name", "text", "N", description="원본 파일명", source="database-schema"),
            col("mime_type", "text", "Y", description="MIME 타입", source="database-schema"),
            col("file_kind", "text", "N", constraints="AUDIO, IMAGE, DOC, PDF, ARCHIVE, TEXT, OTHER", description="파일 분류", source="database-schema"),
            col("storage_key", "text", "N", description="스토리지 경로/키", source="database-schema"),
            col("size_bytes", "bigint", "Y", description="파일 크기", source="database-schema"),
            col("inbox_tag", "text", "Y", description="인박스 분류 태그", source="database-schema"),
            col("status", "text", "N", default="UPLOADED", constraints="UPLOADED, PROCESSING, ANALYZED, FAILED", description="처리 상태", source="database-schema"),
            col("created_at", "timestamptz", "N", default="now()", description="업로드 시각", source="database-schema"),
            col("event_id", "uuid", "Y", fk="events.id", description="연결 행사", source="add-events-table"),
        ],
    ),
    TableSpec(
        name="file_chunks",
        category="Current",
        status="Active",
        purpose="RAG/검색용 문서 청크 및 임베딩 저장",
        source="server/routes/embed.js, server/convert-server.cjs, sql/add-org-id-to-file-chunks.sql",
        notes="생성 SQL 원본은 저장소에 없어서 코드의 insert/select와 후속 마이그레이션 기준으로 복원함.",
        columns=[
            col("id", "uuid", "Y", pk="Likely", description="청크 ID", source="inferred", confidence="Inferred"),
            col("file_id", "uuid", "N", fk="files.id", description="원본 파일", source="embed route", confidence="Inferred"),
            col("org_id", "uuid", "N", fk="orgs.id", description="소속 조직", source="add-org-id-to-file-chunks", confidence="Confirmed"),
            col("chunk_index", "integer", "N", description="파일 내 청크 순번", source="embed route", confidence="Confirmed"),
            col("content", "text", "N", description="청크 텍스트 본문", source="embed route", confidence="Confirmed"),
            col("embedding", "vector(1536)", "Y", description="OpenAI 임베딩 벡터", source="embed route", confidence="Inferred"),
            col("created_at", "timestamptz", "Y", default="now()", description="생성 시각", source="inferred", confidence="Inferred"),
        ],
    ),
    TableSpec(
        name="analyses",
        category="Current",
        status="Active",
        purpose="파일 AI 분석 결과 저장",
        source="sql/database-schema.sql",
        notes="분류, 요약, OCR, 추출 결과 등을 JSONB로 보관.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="uuid_generate_v4()", description="분석 ID", source="database-schema"),
            col("file_id", "uuid", "N", fk="files.id", description="대상 파일", source="database-schema"),
            col("analysis_type", "text", "N", constraints="CLASSIFY, SUMMARY, STT, OCR, EXTRACT", description="분석 유형", source="database-schema"),
            col("model", "text", "Y", description="사용 모델명", source="database-schema"),
            col("summary", "text", "Y", description="요약 텍스트", source="database-schema"),
            col("result_json", "jsonb", "N", description="구조화된 분석 결과", source="database-schema"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="database-schema"),
        ],
    ),
    TableSpec(
        name="events",
        category="Current",
        status="Active",
        purpose="행사/프로젝트 단위 파일 그룹 관리",
        source="sql/add-events-table.sql, sql/simple-rename-term-to-org.sql",
        notes="초기 설계는 term_id 기반이었으나 운영 설계는 org_id 기반으로 전환.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="uuid_generate_v4()", description="행사 ID", source="add-events-table"),
            col("org_id", "uuid", "N", fk="orgs.id", description="소속 조직", source="simple-rename-term-to-org"),
            col("name", "text", "N", description="행사명", source="add-events-table"),
            col("event_type", "text", "N", description="행사 유형", source="add-events-table"),
            col("year", "integer", "N", description="행사 연도", source="add-events-table"),
            col("start_date", "date", "Y", description="시작일", source="add-events-table"),
            col("end_date", "date", "Y", description="종료일", source="add-events-table"),
            col("description", "text", "Y", description="설명", source="add-events-table"),
            col("color", "text", "Y", default="#6366f1", description="UI 색상", source="add-events-table"),
            col("icon", "text", "Y", default="📦", description="UI 아이콘", source="add-events-table"),
            col("file_count", "integer", "Y", default="0", description="연결 파일 수", source="add-events-table"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="add-events-table"),
            col("updated_at", "timestamptz", "N", default="now()", description="수정 시각", source="add-events-table"),
        ],
    ),
    TableSpec(
        name="financial_transactions",
        category="Current",
        status="Active",
        purpose="수입/지출 통합 원장",
        source="sql/create-financial-transactions.sql, sql/simple-rename-term-to-org.sql",
        notes="운영 기준으로는 term_id 제거 방향. receipt_id는 expense_receipts 레거시 참조를 유지할 수 있음.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="gen_random_uuid()", description="거래 ID", source="create-financial-transactions"),
            col("org_id", "uuid", "N", fk="orgs.id", description="소속 조직", source="create-financial-transactions"),
            col("budget_id", "uuid", "Y", fk="budgets.id", description="연결 예산", source="create-financial-transactions"),
            col("event_id", "uuid", "Y", fk="events.id", description="연결 행사", source="create-financial-transactions"),
            col("date", "date", "N", description="거래 일자", source="create-financial-transactions"),
            col("type", "text", "N", constraints="INCOME, EXPENSE", description="거래 유형", source="create-financial-transactions"),
            col("amount", "bigint", "N", constraints="amount >= 0", description="금액", source="create-financial-transactions"),
            col("title", "text", "N", description="거래 제목", source="create-financial-transactions"),
            col("category", "text", "Y", description="카테고리", source="create-financial-transactions"),
            col("dept_name", "text", "Y", description="부서명", source="create-financial-transactions"),
            col("payment_method", "text", "Y", description="결제 수단", source="create-financial-transactions"),
            col("receipt_required", "boolean", "N", default="false", description="증빙 필요 여부", source="create-financial-transactions"),
            col("receipt_id", "uuid", "Y", fk="expense_receipts.id", description="연결 증빙", source="create-financial-transactions"),
            col("tags", "jsonb", "Y", default="[]", description="태그 배열", source="create-financial-transactions"),
            col("created_by", "uuid", "Y", fk="auth.users.id", description="작성자", source="create-financial-transactions"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="create-financial-transactions"),
            col("updated_at", "timestamptz", "Y", description="수정 시각", source="create-financial-transactions"),
        ],
    ),
    TableSpec(
        name="chat_messages",
        category="Current",
        status="Active",
        purpose="AI 채팅 대화 로그 및 컨텍스트 저장",
        source="sql/database-schema.sql, sql/simple-rename-term-to-org.sql",
        notes="운영 방향은 org_id 기반. user_id FK는 원본 스키마상 users 테이블을 참조.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="uuid_generate_v4()", description="메시지 ID", source="database-schema"),
            col("org_id", "uuid", "N", fk="orgs.id", description="소속 조직", source="simple-rename-term-to-org"),
            col("user_id", "uuid", "Y", fk="users.id", description="대화 사용자", source="database-schema"),
            col("context_tab", "text", "N", constraints="HOME, INBOX, MEETING, BUDGET, PROJECTS", description="대화가 발생한 탭", source="database-schema"),
            col("conversation_id", "uuid", "N", description="대화 세션 식별자", source="database-schema"),
            col("role", "text", "N", constraints="user, ai, system", description="메시지 역할", source="database-schema"),
            col("content", "text", "N", description="메시지 본문", source="database-schema"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="database-schema"),
        ],
    ),
    TableSpec(
        name="budgets",
        category="Current",
        status="Planned/Reserved",
        purpose="예산 마스터",
        source="sql/database-schema.sql, sql/simple-rename-term-to-org.sql",
        notes="정리 스크립트에서 보류 테이블로 분류되지만 financial_transactions가 참조 가능.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="uuid_generate_v4()", description="예산 ID", source="database-schema"),
            col("org_id", "uuid", "N", fk="orgs.id", description="소속 조직", source="simple-rename-term-to-org"),
            col("name", "text", "N", description="예산명", source="database-schema"),
            col("currency", "text", "N", default="KRW", description="통화", source="database-schema"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="database-schema"),
        ],
    ),
    TableSpec(
        name="meetings",
        category="Current",
        status="Planned/Reserved",
        purpose="회의록 및 의사결정 JSON 저장",
        source="sql/database-schema.sql, sql/simple-rename-term-to-org.sql",
        notes="minutes_json 안에 agenda, decisions, action_items를 JSONB로 보관.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="uuid_generate_v4()", description="회의 ID", source="database-schema"),
            col("org_id", "uuid", "N", fk="orgs.id", description="소속 조직", source="simple-rename-term-to-org"),
            col("title", "text", "N", description="회의 제목", source="database-schema"),
            col("meeting_at", "timestamptz", "Y", description="회의 시각", source="database-schema"),
            col("duration_minutes", "integer", "Y", description="회의 길이(분)", source="database-schema"),
            col("attendees_count", "integer", "Y", description="참석자 수", source="database-schema"),
            col("absent_count", "integer", "Y", description="결석자 수", source="database-schema"),
            col("source_file_id", "uuid", "Y", fk="files.id", description="연결 원본 파일", source="database-schema"),
            col("minutes_json", "jsonb", "N", default="{}", description="회의록 구조화 JSON", source="database-schema"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="database-schema"),
        ],
    ),
    TableSpec(
        name="projects",
        category="Current",
        status="Planned/Reserved",
        purpose="공약/프로젝트 단위 관리",
        source="sql/database-schema.sql, sql/simple-rename-term-to-org.sql",
        notes="프로젝트 상위 엔터티.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="uuid_generate_v4()", description="프로젝트 ID", source="database-schema"),
            col("org_id", "uuid", "N", fk="orgs.id", description="소속 조직", source="simple-rename-term-to-org"),
            col("title", "text", "N", description="프로젝트 제목", source="database-schema"),
            col("description", "text", "Y", description="설명", source="database-schema"),
            col("status", "text", "N", default="TODO", constraints="TODO, PROGRESS, DONE, ON_HOLD", description="진행 상태", source="database-schema"),
            col("priority", "text", "N", default="MEDIUM", constraints="LOW, MEDIUM, HIGH", description="우선순위", source="database-schema"),
            col("owner_label", "text", "Y", description="담당자 라벨", source="database-schema"),
            col("due_date", "date", "Y", description="마감일", source="database-schema"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="database-schema"),
        ],
    ),
    TableSpec(
        name="tasks",
        category="Current",
        status="Planned/Reserved",
        purpose="프로젝트 하위 액션 아이템 관리",
        source="sql/database-schema.sql, sql/simple-rename-term-to-org.sql",
        notes="projects 하위 엔터티.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="uuid_generate_v4()", description="작업 ID", source="database-schema"),
            col("project_id", "uuid", "N", fk="projects.id", description="상위 프로젝트", source="database-schema"),
            col("org_id", "uuid", "N", fk="orgs.id", description="소속 조직", source="simple-rename-term-to-org"),
            col("title", "text", "N", description="작업 제목", source="database-schema"),
            col("status", "text", "N", default="TODO", constraints="TODO, PROGRESS, DONE, BLOCKED", description="작업 상태", source="database-schema"),
            col("priority", "text", "N", default="MEDIUM", constraints="LOW, MEDIUM, HIGH", description="우선순위", source="database-schema"),
            col("assignee_user_id", "uuid", "Y", fk="users.id", description="담당 사용자", source="database-schema"),
            col("assignee_label", "text", "Y", description="담당자 라벨", source="database-schema"),
            col("due_date", "date", "Y", description="마감일", source="database-schema"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="database-schema"),
        ],
    ),
]


LEGACY_TABLES: list[TableSpec] = [
    TableSpec(
        name="organizations",
        category="Legacy",
        status="Deprecated",
        purpose="초기 조직 마스터",
        source="sql/database-schema.sql",
        notes="정리 스크립트에서 orgs로 대체 대상.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="uuid_generate_v4()", description="조직 ID", source="database-schema"),
            col("name", "text", "N", description="조직명", source="database-schema"),
            col("org_type", "text", "N", constraints="UNIVERSITY, STUDENT_COUNCIL, DEPARTMENT_COUNCIL, CLUB_UNION, CLUB, OTHER", description="조직 유형", source="database-schema"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="database-schema"),
        ],
    ),
    TableSpec(
        name="terms",
        category="Legacy",
        status="Deprecated",
        purpose="조직별 임기 정보",
        source="sql/database-schema.sql",
        notes="현재는 orgs에 통합되는 방향.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="uuid_generate_v4()", description="임기 ID", source="database-schema"),
            col("organization_id", "uuid", "N", fk="organizations.id", constraints="UNIQUE(organization_id, year)", description="상위 조직", source="database-schema"),
            col("year", "integer", "N", constraints="UNIQUE(organization_id, year)", description="연도", source="database-schema"),
            col("term_name", "text", "Y", description="임기명", source="database-schema"),
            col("start_date", "date", "Y", description="시작일", source="database-schema"),
            col("end_date", "date", "Y", description="종료일", source="database-schema"),
            col("status", "text", "N", default="ACTIVE", constraints="PLANNED, ACTIVE, ARCHIVED", description="임기 상태", source="database-schema"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="database-schema"),
        ],
    ),
    TableSpec(
        name="users",
        category="Legacy",
        status="Deprecated",
        purpose="초기 사용자 엔터티",
        source="sql/database-schema.sql",
        notes="현재는 auth.users + profiles 조합으로 대체.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="uuid_generate_v4()", description="사용자 ID", source="database-schema"),
            col("email", "text", "Y", constraints="UNIQUE", description="이메일", source="database-schema"),
            col("display_name", "text", "N", description="표시 이름", source="database-schema"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="database-schema"),
        ],
    ),
    TableSpec(
        name="memberships",
        category="Legacy",
        status="Deprecated",
        purpose="초기 조직 멤버십",
        source="sql/database-schema.sql",
        notes="현재는 승인 상태를 포함한 org_memberships로 대체.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="uuid_generate_v4()", description="멤버십 ID", source="database-schema"),
            col("organization_id", "uuid", "N", fk="organizations.id", constraints="UNIQUE(organization_id, user_id)", description="조직 ID", source="database-schema"),
            col("user_id", "uuid", "N", fk="users.id", constraints="UNIQUE(organization_id, user_id)", description="사용자 ID", source="database-schema"),
            col("role", "text", "N", constraints="PRESIDENT, VICE_PRESIDENT, SECRETARY_GENERAL, TREASURER, DEPT_HEAD, MEMBER, AUDITOR, SCHOOL_ADMIN", description="역할", source="database-schema"),
            col("is_active", "boolean", "N", default="true", description="활성 여부", source="database-schema"),
            col("joined_at", "timestamptz", "N", default="now()", description="가입 시각", source="database-schema"),
        ],
    ),
    TableSpec(
        name="expenses",
        category="Legacy",
        status="Deprecated",
        purpose="초기 지출 원장",
        source="sql/database-schema.sql",
        notes="현재는 financial_transactions로 통합되는 방향.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="uuid_generate_v4()", description="지출 ID", source="database-schema"),
            col("budget_id", "uuid", "N", fk="budgets.id", description="예산 ID", source="database-schema"),
            col("dept_name", "text", "Y", description="부서명", source="database-schema"),
            col("category", "text", "Y", description="카테고리", source="database-schema"),
            col("title", "text", "N", description="지출 제목", source="database-schema"),
            col("amount", "bigint", "N", constraints="amount >= 0", description="금액", source="database-schema"),
            col("spent_on", "date", "Y", description="사용일", source="database-schema"),
            col("created_by", "uuid", "Y", fk="users.id", description="작성자", source="database-schema"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="database-schema"),
        ],
    ),
    TableSpec(
        name="expense_receipts",
        category="Legacy",
        status="Deprecated",
        purpose="지출-영수증 연결",
        source="sql/database-schema.sql",
        notes="현재는 미사용 또는 financial_transactions 보조 참조 대상으로만 남아 있을 수 있음.",
        columns=[
            col("id", "uuid", "N", pk="Y", default="uuid_generate_v4()", description="연결 ID", source="database-schema"),
            col("expense_id", "uuid", "N", fk="expenses.id", constraints="UNIQUE(expense_id, file_id)", description="지출 ID", source="database-schema"),
            col("file_id", "uuid", "N", fk="files.id", constraints="UNIQUE(expense_id, file_id)", description="영수증 파일 ID", source="database-schema"),
            col("ocr_json", "jsonb", "Y", description="OCR 결과", source="database-schema"),
            col("created_at", "timestamptz", "N", default="now()", description="생성 시각", source="database-schema"),
        ],
    ),
]


VIEWS = [
    ("v_inbox_pending_count", "files", "UPLOADED/PROCESSING 상태 개수 집계", "sql/database-schema.sql"),
    ("v_budget_usage", "budgets + expenses", "예산 사용액 집계", "sql/database-schema.sql"),
    ("v_financial_summary", "financial_transactions", "조직/예산 단위 집계", "sql/create-financial-transactions.sql"),
    ("v_financial_monthly", "financial_transactions", "월별 수입/지출 집계", "sql/create-financial-transactions.sql"),
    ("v_financial_by_event", "financial_transactions + events", "행사별 수입/지출 집계", "sql/create-financial-transactions.sql"),
    ("v_missing_receipts", "financial_transactions", "증빙 누락 건 조회", "sql/create-financial-transactions.sql"),
]


def autosize(ws) -> None:
    for col_idx, column_cells in enumerate(ws.columns, start=1):
        max_len = 0
        for cell in column_cells:
            value = "" if cell.value is None else str(cell.value)
            max_len = max(max_len, len(value))
        ws.column_dimensions[get_column_letter(col_idx)].width = min(max(max_len + 2, 12), 42)


def style_header(row) -> None:
    fill = PatternFill("solid", fgColor="1F4E78")
    for cell in row:
        cell.font = Font(color="FFFFFF", bold=True)
        cell.fill = fill
        cell.alignment = Alignment(horizontal="center", vertical="center")


def add_overview_sheet(wb: Workbook, tables: list[TableSpec]) -> None:
    ws = wb.active
    ws.title = "목록"
    ws.append(
        [
            "구분",
            "테이블명",
            "상태",
            "용도",
            "컬럼 수",
            "비고",
            "출처",
        ]
    )
    style_header(ws[1])

    for table in tables:
        ws.append(
            [
                table.category,
                table.name,
                table.status,
                table.purpose,
                len(table.columns),
                table.notes,
                table.source,
            ]
        )

    ws.freeze_panes = "A2"
    autosize(ws)


def add_table_sheet(wb: Workbook, table: TableSpec, order: int) -> None:
    title = f"{order:02d}_{table.name}"[:31]
    ws = wb.create_sheet(title)

    ws["A1"] = "테이블명"
    ws["B1"] = table.name
    ws["A2"] = "구분"
    ws["B2"] = table.category
    ws["A3"] = "상태"
    ws["B3"] = table.status
    ws["A4"] = "용도"
    ws["B4"] = table.purpose
    ws["A5"] = "출처"
    ws["B5"] = table.source
    ws["A6"] = "비고"
    ws["B6"] = table.notes

    for cell in ("A1", "A2", "A3", "A4", "A5", "A6"):
        ws[cell].font = Font(bold=True)
        ws[cell].fill = PatternFill("solid", fgColor="D9EAF7")

    start_row = 8
    headers = [
        "No",
        "컬럼명",
        "타입",
        "NULL 허용",
        "PK",
        "FK",
        "기본값",
        "제약조건",
        "설명",
        "출처",
        "확신도",
    ]
    ws.append([])
    ws.append(headers)
    style_header(ws[start_row])

    for idx, column in enumerate(table.columns, start=1):
        ws.append(
            [
                idx,
                column.name,
                column.type,
                column.nullable,
                column.pk,
                column.fk,
                column.default,
                column.constraints,
                column.description,
                column.source,
                column.confidence,
            ]
        )

    ws.freeze_panes = "A8"
    autosize(ws)
    for row in ws.iter_rows(min_row=1, max_row=ws.max_row):
        for cell in row:
            cell.alignment = Alignment(vertical="top", wrap_text=True)


def add_relationships_sheet(wb: Workbook, tables: list[TableSpec]) -> None:
    ws = wb.create_sheet("관계도")
    ws.append(["출발 테이블", "출발 컬럼", "참조 테이블", "참조 컬럼", "확신도"])
    style_header(ws[1])

    for table in tables:
        for column in table.columns:
            if not column.fk:
                continue
            if "." in column.fk:
                to_table, to_column = column.fk.split(".", 1)
            else:
                to_table, to_column = column.fk, ""
            ws.append([table.name, column.name, to_table, to_column, column.confidence])

    ws.freeze_panes = "A2"
    autosize(ws)


def add_views_sheet(wb: Workbook) -> None:
    ws = wb.create_sheet("뷰")
    ws.append(["뷰명", "기반 테이블", "용도", "출처"])
    style_header(ws[1])
    for row in VIEWS:
        ws.append(list(row))
    ws.freeze_panes = "A2"
    autosize(ws)


def build_workbook() -> Workbook:
    wb = Workbook()
    all_tables = CURRENT_TABLES + LEGACY_TABLES
    add_overview_sheet(wb, all_tables)
    for order, table in enumerate(all_tables, start=1):
        add_table_sheet(wb, table, order)
    add_relationships_sheet(wb, all_tables)
    add_views_sheet(wb)
    return wb


def main() -> None:
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    wb = build_workbook()
    wb.save(OUTPUT_PATH)
    print(f"Created: {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
