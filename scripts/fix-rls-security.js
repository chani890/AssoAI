#!/usr/bin/env node
/**
 * 🔒 RLS 보안 자동 수정 스크립트
 * 
 * 실행: node scripts/fix-rls-security.js
 * 
 * 기능:
 * 1. RLS 비활성화된 테이블 감지
 * 2. RLS 자동 활성화
 * 3. org_id 기반 보안 정책 추가
 */

require('dotenv').config({ path: 'server/.env' });
const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ server/.env에 SUPABASE_URL과 SUPABASE_KEY를 설정해주세요');
  process.exit(1);
}

console.log('🔗 Supabase 연결 중...');
console.log(`📍 URL: ${SUPABASE_URL}`);

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

// ============================================================
// [1] 현재 RLS 상태 확인
// ============================================================

async function checkRLSStatus() {
  console.log('\n📊 [1단계] RLS 상태 점검 중...\n');
  
  const { data, error } = await supabase.rpc('exec_sql', {
    query: `
      SELECT 
        tablename,
        rowsecurity
      FROM pg_tables 
      WHERE schemaname = 'public'
      ORDER BY tablename;
    `
  });

  if (error) {
    // RPC 함수가 없으면 직접 쿼리
    const { data: tables, error: err2 } = await supabase
      .from('pg_tables')
      .select('tablename, rowsecurity')
      .eq('schemaname', 'public')
      .order('tablename');
    
    if (err2) {
      console.error('❌ RLS 상태 확인 실패:', err2.message);
      return null;
    }
    return tables;
  }
  
  return data;
}

// ============================================================
// [2] RLS 활성화 SQL 실행
// ============================================================

async function enableRLS(tableName) {
  console.log(`   🔧 ${tableName} 테이블 RLS 활성화 중...`);
  
  const sql = `
    -- RLS 활성화
    ALTER TABLE ${tableName} ENABLE ROW LEVEL SECURITY;
    
    -- 기존 정책 제거
    DROP POLICY IF EXISTS "${tableName}_select_policy" ON ${tableName};
    DROP POLICY IF EXISTS "${tableName}_insert_policy" ON ${tableName};
    DROP POLICY IF EXISTS "${tableName}_update_policy" ON ${tableName};
    DROP POLICY IF EXISTS "${tableName}_delete_policy" ON ${tableName};
    
    -- 조회 정책: 자신의 조직 데이터만
    CREATE POLICY "${tableName}_select_policy" ON ${tableName}
      FOR SELECT
      USING (
        org_id IN (
          SELECT org_id 
          FROM org_memberships 
          WHERE user_id = auth.uid()
        )
      );
    
    -- 삽입 정책: 자신의 조직에만
    CREATE POLICY "${tableName}_insert_policy" ON ${tableName}
      FOR INSERT
      WITH CHECK (
        org_id IN (
          SELECT org_id 
          FROM org_memberships 
          WHERE user_id = auth.uid()
        )
      );
    
    -- 수정 정책: 자신의 조직 데이터만
    CREATE POLICY "${tableName}_update_policy" ON ${tableName}
      FOR UPDATE
      USING (
        org_id IN (
          SELECT org_id 
          FROM org_memberships 
          WHERE user_id = auth.uid()
        )
      );
    
    -- 삭제 정책: 자신의 조직 데이터만
    CREATE POLICY "${tableName}_delete_policy" ON ${tableName}
      FOR DELETE
      USING (
        org_id IN (
          SELECT org_id 
          FROM org_memberships 
          WHERE user_id = auth.uid()
        )
      );
  `;
  
  // service_role 키로 직접 SQL 실행
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`
    },
    body: JSON.stringify({ query: sql })
  });
  
  if (!response.ok) {
    const errorText = await response.text();
    console.error(`   ❌ 실패:`, errorText);
    return false;
  }
  
  console.log(`   ✅ ${tableName} 완료`);
  return true;
}

// ============================================================
// [3] PostgreSQL REST API로 직접 실행
// ============================================================

async function executeSQL(sql) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/query`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
      'Prefer': 'params=single-object'
    },
    body: JSON.stringify({ query: sql })
  });
  
  if (!response.ok) {
    throw new Error(`SQL 실행 실패: ${response.status} ${await response.text()}`);
  }
  
  return await response.json();
}

// ============================================================
// [4] 메인 실행
// ============================================================

async function main() {
  console.log('🔒 AssoAI RLS 보안 자동 수정 시작');
  console.log('==========================================\n');
  
  // RLS가 필요한 테이블 목록
  const unsafeTables = ['meetings', 'projects', 'tasks', 'analyses', 'events'];
  
  console.log('🎯 수정 대상 테이블:');
  unsafeTables.forEach(t => console.log(`   - ${t}`));
  console.log('');
  
  let successCount = 0;
  let failCount = 0;
  
  console.log('🔧 [2단계] RLS 활성화 및 정책 추가 중...\n');
  
  for (const table of unsafeTables) {
    const success = await enableRLS(table);
    if (success) {
      successCount++;
    } else {
      failCount++;
    }
    
    // 잠시 대기 (Rate limiting 방지)
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  console.log('\n==========================================');
  console.log('📊 실행 결과');
  console.log('==========================================');
  console.log(`✅ 성공: ${successCount}개 테이블`);
  console.log(`❌ 실패: ${failCount}개 테이블`);
  console.log('==========================================\n');
  
  if (successCount > 0) {
    console.log('✅ RLS 보안 활성화 완료!');
    console.log('');
    console.log('다음 단계:');
    console.log('1. Supabase Dashboard에서 RLS 정책 확인');
    console.log('2. 앱에서 로그인 후 데이터 접근 테스트');
    console.log('3. server/.env에서 SUPABASE_KEY 제거 (보안)');
  }
  
  if (failCount > 0) {
    console.log('\n⚠️ 일부 테이블 수정 실패');
    console.log('수동으로 sql/emergency-enable-rls.sql 실행 필요');
  }
}

main().catch(error => {
  console.error('\n❌ 오류 발생:', error.message);
  console.error('\n대안: Supabase Dashboard에서 수동으로 실행');
  console.error('파일: sql/emergency-enable-rls.sql');
  process.exit(1);
});
