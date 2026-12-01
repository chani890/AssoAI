#!/usr/bin/env node
/**
 * 🔒 RLS 보안 자동 수정 스크립트 (Direct SQL)
 * 
 * 실행: node scripts/fix-rls-direct.js
 */

require('dotenv').config({ path: 'server/.env' });

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ server/.env에 SUPABASE_URL과 SUPABASE_KEY를 설정해주세요');
  process.exit(1);
}

console.log('🔒 AssoAI RLS 보안 자동 수정');
console.log('==========================================');
console.log(`📍 URL: ${SUPABASE_URL}`);
console.log('==========================================\n');

// ============================================================
// SQL 쿼리 실행 함수
// ============================================================

async function executeSQL(sql, description) {
  try {
    console.log(`🔧 ${description}...`);
    
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Prefer': 'return=representation'
      },
      body: JSON.stringify({ sql })
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText}`);
    }
    
    console.log(`   ✅ 완료\n`);
    return true;
  } catch (error) {
    console.error(`   ❌ 실패: ${error.message}\n`);
    return false;
  }
}

// ============================================================
// 테이블별 RLS 활성화 SQL
// ============================================================

function generateRLSSQL(tableName) {
  return `
    -- ${tableName} RLS 활성화
    ALTER TABLE ${tableName} ENABLE ROW LEVEL SECURITY;
    
    -- 기존 정책 제거
    DROP POLICY IF EXISTS "${tableName}_select_policy" ON ${tableName};
    DROP POLICY IF EXISTS "${tableName}_insert_policy" ON ${tableName};
    DROP POLICY IF EXISTS "${tableName}_update_policy" ON ${tableName};
    DROP POLICY IF EXISTS "${tableName}_delete_policy" ON ${tableName};
    
    -- SELECT: 자신의 조직 데이터만 조회
    CREATE POLICY "${tableName}_select_policy" ON ${tableName}
      FOR SELECT
      USING (
        org_id IN (
          SELECT org_id 
          FROM org_memberships 
          WHERE user_id = auth.uid()
        )
      );
    
    -- INSERT: 자신의 조직에만 삽입
    CREATE POLICY "${tableName}_insert_policy" ON ${tableName}
      FOR INSERT
      WITH CHECK (
        org_id IN (
          SELECT org_id 
          FROM org_memberships 
          WHERE user_id = auth.uid()
        )
      );
    
    -- UPDATE: 자신의 조직 데이터만 수정
    CREATE POLICY "${tableName}_update_policy" ON ${tableName}
      FOR UPDATE
      USING (
        org_id IN (
          SELECT org_id 
          FROM org_memberships 
          WHERE user_id = auth.uid()
        )
      );
    
    -- DELETE: 자신의 조직 데이터만 삭제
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
}

// ============================================================
// 메인 실행
// ============================================================

async function main() {
  const unsafeTables = ['meetings', 'projects', 'tasks', 'analyses', 'events'];
  
  console.log('🎯 수정 대상 테이블:');
  unsafeTables.forEach(t => console.log(`   - ${t}`));
  console.log('\n🚀 시작...\n');
  
  let successCount = 0;
  let failCount = 0;
  
  for (const table of unsafeTables) {
    const sql = generateRLSSQL(table);
    const success = await executeSQL(sql, `${table} 테이블 RLS 활성화`);
    
    if (success) {
      successCount++;
    } else {
      failCount++;
    }
    
    // Rate limiting 방지
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  
  console.log('==========================================');
  console.log('📊 실행 결과');
  console.log('==========================================');
  console.log(`✅ 성공: ${successCount}/${unsafeTables.length}개 테이블`);
  console.log(`❌ 실패: ${failCount}/${unsafeTables.length}개 테이블`);
  console.log('==========================================\n');
  
  if (successCount === unsafeTables.length) {
    console.log('🎉 모든 테이블 RLS 활성화 완료!\n');
    console.log('📋 다음 단계:');
    console.log('1. ✅ Supabase Dashboard에서 정책 확인');
    console.log('2. ✅ 앱에서 데이터 접근 테스트');
    console.log('3. 🔒 server/.env에서 SUPABASE_KEY 제거\n');
  } else if (failCount > 0) {
    console.log('⚠️ 일부 테이블 수정 실패\n');
    console.log('대안: Supabase Dashboard SQL Editor에서 수동 실행');
    console.log('파일: sql/emergency-enable-rls.sql\n');
  }
}

main().catch(error => {
  console.error('\n❌ 치명적 오류:', error.message);
  console.error('\n📌 대안 방법:');
  console.error('1. Supabase Dashboard → SQL Editor');
  console.error('2. sql/emergency-enable-rls.sql 파일 내용 복사');
  console.error('3. 수동 실행\n');
  process.exit(1);
});
