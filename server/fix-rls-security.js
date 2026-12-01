#!/usr/bin/env node
/**
 * 🔒 RLS 보안 자동 수정 스크립트
 * 
 * 실행: node server/fix-rls-security.js
 */

import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

config({ path: join(__dirname, '.env') });

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ server/.env에 SUPABASE_URL과 SUPABASE_KEY를 설정해주세요');
  process.exit(1);
}

console.log('🔒 AssoAI RLS 보안 자동 수정');
console.log('==========================================');
console.log(`📍 URL: ${SUPABASE_URL}`);
console.log(`🔑 Key: ${SUPABASE_KEY.substring(0, 20)}...`);
console.log('==========================================\n');

// ============================================================
// SQL 실행 함수 (fetch 사용)
// ============================================================

async function executeSQL(sql, description) {
  try {
    console.log(`🔧 ${description}...`);
    
    // Supabase는 직접 SQL 실행을 지원하지 않으므로
    // SQL을 파싱해서 개별 명령으로 실행해야 합니다
    // 하지만 ALTER TABLE은 REST API로 불가능합니다
    
    console.log(`   ⚠️ REST API로는 DDL 명령 실행 불가\n`);
    return false;
    
  } catch (error) {
    console.error(`   ❌ 실패: ${error.message}\n`);
    return false;
  }
}

// ============================================================
// 메인 - 수동 실행 가이드 제공
// ============================================================

async function main() {
  console.log('⚠️ Supabase REST API는 ALTER TABLE 같은 DDL 명령을 지원하지 않습니다.\n');
  console.log('📋 수동 실행 방법:\n');
  console.log('1. Supabase Dashboard 접속');
  console.log('   https://supabase.com/dashboard/project/ovrrozwyuumbcfoegwqs\n');
  console.log('2. 왼쪽 메뉴: SQL Editor 클릭\n');
  console.log('3. sql/emergency-enable-rls.sql 파일 내용 복사해서 실행\n');
  console.log('==========================================\n');
  
  // 대신 현재 RLS 상태만 확인
  console.log('📊 현재 RLS 상태 확인 중...\n');
  
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/pg_tables?schemaname=eq.public&select=tablename,rowsecurity`, {
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`
      }
    });
    
    if (response.ok) {
      const tables = await response.json();
      
      console.log('테이블명\t\tRLS 활성화');
      console.log('----------------------------------');
      
      const unsafe = [];
      tables.forEach(t => {
        const status = t.rowsecurity ? '✅ true' : '🚨 false';
        console.log(`${t.tablename.padEnd(20)}\t${status}`);
        
        if (!t.rowsecurity) {
          unsafe.push(t.tablename);
        }
      });
      
      console.log('\n==========================================');
      console.log(`🚨 RLS 비활성화된 테이블: ${unsafe.length}개`);
      if (unsafe.length > 0) {
        console.log('위험한 테이블:');
        unsafe.forEach(t => console.log(`   - ${t}`));
      }
      console.log('==========================================\n');
      
    } else {
      console.error('❌ RLS 상태 확인 실패');
    }
    
  } catch (error) {
    console.error('❌ 연결 오류:', error.message);
  }
}

main();
