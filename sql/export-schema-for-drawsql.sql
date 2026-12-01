-- ==================== DrawSQL용 스키마 추출 ====================
-- 목적: 테이블명, 컬럼명, 컬럼 설명을 GPT가 이해하기 쉽게 추출
-- 용도: DrawSQL 다이어그램 생성

-- ==================== [1] 테이블 목록 ====================

SELECT '=== 전체 테이블 목록 ===' as info;
SELECT 
    tablename as "테이블명",
    obj_description((schemaname||'.'||tablename)::regclass, 'pg_class') as "테이블 설명"
FROM pg_tables 
WHERE schemaname = 'public'
    AND tablename NOT LIKE 'v_%'  -- 뷰 제외
ORDER BY tablename;

-- ==================== [2] 각 테이블의 컬럼 정보 (상세) ====================

SELECT '=== 전체 테이블 스키마 (DrawSQL용) ===' as info;

SELECT 
    c.table_name as "테이블명",
    c.ordinal_position as "순서",
    c.column_name as "컬럼명",
    c.data_type as "데이터타입",
    CASE 
        WHEN c.character_maximum_length IS NOT NULL 
        THEN c.data_type || '(' || c.character_maximum_length || ')'
        ELSE c.data_type 
    END as "타입상세",
    c.is_nullable as "NULL허용",
    c.column_default as "기본값",
    CASE 
        WHEN pk.column_name IS NOT NULL THEN '🔑 PK'
        ELSE ''
    END as "PK",
    CASE 
        WHEN fk.column_name IS NOT NULL 
        THEN '🔗 FK → ' || fk.foreign_table_name || '.' || fk.foreign_column_name
        ELSE ''
    END as "FK",
    pgd.description as "컬럼설명"
FROM information_schema.columns c
LEFT JOIN (
    -- Primary Key 확인
    SELECT ku.table_name, ku.column_name
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage ku
        ON tc.constraint_name = ku.constraint_name
        AND tc.table_schema = ku.table_schema
    WHERE tc.constraint_type = 'PRIMARY KEY'
        AND tc.table_schema = 'public'
) pk ON c.table_name = pk.table_name AND c.column_name = pk.column_name
LEFT JOIN (
    -- Foreign Key 확인
    SELECT
        kcu.table_name,
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name
    FROM information_schema.table_constraints AS tc
    JOIN information_schema.key_column_usage AS kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
    JOIN information_schema.constraint_column_usage AS ccu
        ON ccu.constraint_name = tc.constraint_name
        AND ccu.table_schema = tc.table_schema
    WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_schema = 'public'
) fk ON c.table_name = fk.table_name AND c.column_name = fk.column_name
LEFT JOIN pg_catalog.pg_statio_all_tables st
    ON st.schemaname = c.table_schema
    AND st.relname = c.table_name
LEFT JOIN pg_catalog.pg_description pgd
    ON pgd.objoid = st.relid
    AND pgd.objsubid = c.ordinal_position
WHERE c.table_schema = 'public'
    AND c.table_name NOT LIKE 'v_%'  -- 뷰 제외
ORDER BY c.table_name, c.ordinal_position;

-- ==================== [3] 외래키 관계 (간단 버전) ====================

SELECT '=== 외래키 관계 (테이블 연결) ===' as info;

SELECT
    tc.table_name as "참조하는 테이블",
    kcu.column_name as "컬럼",
    ccu.table_name AS "참조되는 테이블",
    ccu.column_name AS "참조 컬럼"
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY' 
    AND tc.table_schema = 'public'
    AND tc.table_name NOT LIKE 'v_%'
ORDER BY tc.table_name, kcu.column_name;

-- ==================== [4] GPT용 간단 포맷 (Markdown) ====================

SELECT '=== GPT용 Markdown 포맷 ===' as info;

DO $$
DECLARE
    tbl RECORD;
    col RECORD;
BEGIN
    RAISE NOTICE '# AssoAI 데이터베이스 스키마';
    RAISE NOTICE '';
    
    FOR tbl IN 
        SELECT tablename 
        FROM pg_tables 
        WHERE schemaname = 'public' 
            AND tablename NOT LIKE 'v_%'
        ORDER BY tablename
    LOOP
        RAISE NOTICE '## %', tbl.tablename;
        RAISE NOTICE '';
        RAISE NOTICE '| 컬럼명 | 타입 | NULL | 키 | 설명 |';
        RAISE NOTICE '|--------|------|------|-----|------|';
        
        FOR col IN
            SELECT 
                c.column_name,
                c.data_type,
                c.is_nullable,
                CASE 
                    WHEN pk.column_name IS NOT NULL THEN 'PK'
                    WHEN fk.column_name IS NOT NULL THEN 'FK'
                    ELSE ''
                END as key_type,
                COALESCE(pgd.description, '') as description
            FROM information_schema.columns c
            LEFT JOIN (
                SELECT ku.table_name, ku.column_name
                FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage ku
                    ON tc.constraint_name = ku.constraint_name
                WHERE tc.constraint_type = 'PRIMARY KEY'
                    AND tc.table_schema = 'public'
            ) pk ON c.table_name = pk.table_name AND c.column_name = pk.column_name
            LEFT JOIN (
                SELECT kcu.table_name, kcu.column_name
                FROM information_schema.table_constraints AS tc
                JOIN information_schema.key_column_usage AS kcu
                    ON tc.constraint_name = kcu.constraint_name
                WHERE tc.constraint_type = 'FOREIGN KEY'
                    AND tc.table_schema = 'public'
            ) fk ON c.table_name = fk.table_name AND c.column_name = fk.column_name
            LEFT JOIN pg_catalog.pg_statio_all_tables st
                ON st.schemaname = c.table_schema
                AND st.relname = c.table_name
            LEFT JOIN pg_catalog.pg_description pgd
                ON pgd.objoid = st.relid
                AND pgd.objsubid = c.ordinal_position
            WHERE c.table_schema = 'public'
                AND c.table_name = tbl.tablename
            ORDER BY c.ordinal_position
        LOOP
            RAISE NOTICE '| % | % | % | % | % |', 
                col.column_name, 
                col.data_type, 
                col.is_nullable,
                col.key_type,
                col.description;
        END LOOP;
        
        RAISE NOTICE '';
    END LOOP;
END $$;

-- ==================== [5] JSON 포맷 (프로그래밍용) ====================

SELECT '=== JSON 포맷 (선택) ===' as info;

SELECT json_agg(
    json_build_object(
        'table_name', table_name,
        'columns', columns
    )
) as schema_json
FROM (
    SELECT 
        c.table_name,
        json_agg(
            json_build_object(
                'column_name', c.column_name,
                'data_type', c.data_type,
                'is_nullable', c.is_nullable,
                'is_primary_key', CASE WHEN pk.column_name IS NOT NULL THEN true ELSE false END,
                'foreign_key', CASE 
                    WHEN fk.column_name IS NOT NULL 
                    THEN json_build_object(
                        'table', fk.foreign_table_name,
                        'column', fk.foreign_column_name
                    )
                    ELSE NULL
                END
            ) ORDER BY c.ordinal_position
        ) as columns
    FROM information_schema.columns c
    LEFT JOIN (
        SELECT ku.table_name, ku.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage ku
            ON tc.constraint_name = ku.constraint_name
        WHERE tc.constraint_type = 'PRIMARY KEY'
            AND tc.table_schema = 'public'
    ) pk ON c.table_name = pk.table_name AND c.column_name = pk.column_name
    LEFT JOIN (
        SELECT
            kcu.table_name,
            kcu.column_name,
            ccu.table_name AS foreign_table_name,
            ccu.column_name AS foreign_column_name
        FROM information_schema.table_constraints AS tc
        JOIN information_schema.key_column_usage AS kcu
            ON tc.constraint_name = kcu.constraint_name
        JOIN information_schema.constraint_column_usage AS ccu
            ON ccu.constraint_name = tc.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY'
            AND tc.table_schema = 'public'
    ) fk ON c.table_name = fk.table_name AND c.column_name = fk.column_name
    WHERE c.table_schema = 'public'
        AND c.table_name NOT LIKE 'v_%'
    GROUP BY c.table_name
    ORDER BY c.table_name
) t;




