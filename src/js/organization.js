// ==================== ORGANIZATION MANAGEMENT ====================

/**
 * 🏛️ 학생회 조직 생성 및 관리
 * 목적: 조직 생성 + 생성자 자동 OWNER 등록
 * 
 * 🔥 전역 Supabase 클라이언트 사용 (config/supabase-config.js)
 * createClient 중복 호출 방지 → Multiple GoTrueClient 경고 해결
 */

// ==================== 상수 ====================

const ORG_TYPES = {
    TOTAL_COUNCIL: '총학생회',
    DEPT_COUNCIL: '학과 학생회',
    CLUB: '동아리'
};

function isPlatformAdminProfile(profile) {
    return !!profile?.is_platform_admin;
}

function isPlatformRequestsEnabled() { // ✅ 수정
    return !!window.ENV?.PLATFORM_REQUESTS_ENABLED; // ✅ 수정
} // ✅ 수정

function isPlatformAnnouncementsEnabled() { // ✅ 수정
    return !!window.ENV?.PLATFORM_ANNOUNCEMENTS_ENABLED; // ✅ 수정
} // ✅ 수정

async function getCurrentSessionUser() {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    if (!session || !session.user) {
        throw new Error('로그인이 필요합니다');
    }
    return session.user;
}

async function getMyProfileForOrgFlow() {
    const profile = await window.getMyProfile?.();
    return profile || null;
}

async function createOrganizationRequest({ schoolName, orgName, orgType, termNumber }) {
    if (!isPlatformRequestsEnabled()) { // ✅ 수정
        throw new Error('학생회 생성 요청 기능은 아직 설정되지 않았습니다'); // ✅ 수정
    } // ✅ 수정

    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    if (!schoolName || schoolName.trim().length < 2) {
        throw new Error('학교명은 2자 이상이어야 합니다');
    }
    
    if (!orgName || orgName.trim().length < 2) {
        throw new Error('조직명은 2자 이상이어야 합니다');
    }
    
    if (!orgType || !Object.keys(ORG_TYPES).includes(orgType)) {
        throw new Error('유효한 조직 유형을 선택해주세요');
    }
    
    if (termNumber && (termNumber < 1 || termNumber > 999)) {
        throw new Error('기수는 1~999 사이의 숫자여야 합니다');
    }
    
    const user = await getCurrentSessionUser();
    const profile = await getMyProfileForOrgFlow();
    
    const { data: existingRequest, error: requestError } = await window.supabaseClient
        .from('org_creation_requests')
        .select('id, status')
        .eq('requester_user_id', user.id)
        .eq('school_name', schoolName.trim())
        .eq('org_name', orgName.trim())
        .in('status', ['PENDING', 'APPROVED'])
        .maybeSingle();
    
    if (requestError && requestError.code !== 'PGRST116') {
        throw requestError;
    }
    
    if (existingRequest?.status === 'PENDING') {
        throw new Error('이미 같은 학생회 생성 요청이 접수되어 있습니다');
    }
    
    if (existingRequest?.status === 'APPROVED') {
        throw new Error('이미 승인된 학생회 생성 요청입니다');
    }
    
    const { data: existingOrg, error: orgError } = await window.supabaseClient
        .from('orgs')
        .select('id')
        .eq('school_name', schoolName.trim())
        .eq('org_name', orgName.trim())
        .maybeSingle();
    
    if (orgError && orgError.code !== 'PGRST116') {
        throw orgError;
    }
    
    if (existingOrg) {
        throw new Error('이미 같은 이름의 학생회가 존재합니다');
    }
    
    const payload = {
        requester_user_id: user.id,
        requester_display_name: profile?.display_name || user.user_metadata?.full_name || user.email?.split('@')[0] || '이름 미입력',
        requester_email: user.email || null,
        school_name: schoolName.trim(),
        org_name: orgName.trim(),
        org_type: orgType,
        term_number: termNumber || null
    };
    
    const { data, error } = await window.supabaseClient
        .from('org_creation_requests')
        .insert(payload)
        .select()
        .single();
    
    if (error) throw error;
    
    console.log('✅ 학생회 생성 요청 완료:', data);
    return data;
}

async function getOrgCreationRequests(status = '') {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }

    if (!isPlatformRequestsEnabled()) { // ✅ 수정
        return []; // ✅ 수정
    } // ✅ 수정
    
    let query = window.supabaseClient
        .from('org_creation_requests')
        .select('*')
        .order('created_at', { ascending: false });
    
    if (status) {
        query = query.eq('status', status);
    }
    
    const { data, error } = await query;
    if (error) { // ✅ 수정
        if (isMissingRelationError(error)) { // ✅ 수정
            return []; // ✅ 수정
        } // ✅ 수정
        throw error; // ✅ 수정
    } // ✅ 수정
    
    return data || [];
}

async function getMyPendingOrgCreationRequest() {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }

    if (!isPlatformRequestsEnabled()) { // ✅ 수정
        return null; // ✅ 수정
    } // ✅ 수정
    
    const user = await getCurrentSessionUser();
    const { data, error } = await window.supabaseClient
        .from('org_creation_requests')
        .select('*')
        .eq('requester_user_id', user.id)
        .eq('status', 'PENDING')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
    
    if (error && error.code !== 'PGRST116') {
        if (isMissingRelationError(error)) { // ✅ 수정
            return null; // ✅ 수정
        } // ✅ 수정
        throw error;
    }
    
    return data || null;
}

function isMissingRelationError(error) { // ✅ 수정
    return error?.code === 'PGRST205' || error?.message?.includes('relation') || error?.message?.includes('does not exist'); // ✅ 수정
} // ✅ 수정

async function getPlatformOrganizationOverview() { // ✅ 수정
    if (!window.supabaseClient) { // ✅ 수정
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다'); // ✅ 수정
    } // ✅ 수정
    
    const adminProfile = await getMyProfileForOrgFlow(); // ✅ 수정
    if (!isPlatformAdminProfile(adminProfile)) { // ✅ 수정
        throw new Error('플랫폼 관리자만 조직 현황을 조회할 수 있습니다'); // ✅ 수정
    } // ✅ 수정
    
    const { data, error } = await window.supabaseClient // ✅ 수정
        .from('orgs') // ✅ 수정
        .select('id, school_name, org_name, org_type, term_number, created_at') // ✅ 수정
        .order('school_name', { ascending: true }) // ✅ 수정
        .order('org_name', { ascending: true }); // ✅ 수정
    
    if (error) throw error; // ✅ 수정
    return data || []; // ✅ 수정
} // ✅ 수정

async function getPlatformAnnouncements() { // ✅ 수정
    if (!window.supabaseClient) { // ✅ 수정
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다'); // ✅ 수정
    } // ✅ 수정

    if (!isPlatformAnnouncementsEnabled()) { // ✅ 수정
        return []; // ✅ 수정
    } // ✅ 수정
    
    const adminProfile = await getMyProfileForOrgFlow(); // ✅ 수정
    if (!isPlatformAdminProfile(adminProfile)) { // ✅ 수정
        throw new Error('플랫폼 관리자만 공지사항을 조회할 수 있습니다'); // ✅ 수정
    } // ✅ 수정
    
    const { data, error } = await window.supabaseClient // ✅ 수정
        .from('platform_announcements') // ✅ 수정
        .select('*') // ✅ 수정
        .order('is_pinned', { ascending: false }) // ✅ 수정
        .order('published_at', { ascending: false }); // ✅ 수정
    
    if (error) { // ✅ 수정
        if (isMissingRelationError(error)) { // ✅ 수정
            return []; // ✅ 수정
        } // ✅ 수정
        throw error; // ✅ 수정
    } // ✅ 수정
    
    return data || []; // ✅ 수정
} // ✅ 수정

async function createPlatformAnnouncement({ title, content, isPinned = false }) { // ✅ 수정
    if (!window.supabaseClient) { // ✅ 수정
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다'); // ✅ 수정
    } // ✅ 수정

    if (!isPlatformAnnouncementsEnabled()) { // ✅ 수정
        throw new Error('플랫폼 공지 기능은 아직 설정되지 않았습니다'); // ✅ 수정
    } // ✅ 수정
    
    if (!title || title.trim().length < 2) { // ✅ 수정
        throw new Error('공지 제목은 2자 이상이어야 합니다'); // ✅ 수정
    } // ✅ 수정
    
    if (!content || content.trim().length < 5) { // ✅ 수정
        throw new Error('공지 내용은 5자 이상이어야 합니다'); // ✅ 수정
    } // ✅ 수정
    
    const adminUser = await getCurrentSessionUser(); // ✅ 수정
    const adminProfile = await getMyProfileForOrgFlow(); // ✅ 수정
    if (!isPlatformAdminProfile(adminProfile)) { // ✅ 수정
        throw new Error('플랫폼 관리자만 공지사항을 작성할 수 있습니다'); // ✅ 수정
    } // ✅ 수정
    
    const { data, error } = await window.supabaseClient // ✅ 수정
        .from('platform_announcements') // ✅ 수정
        .insert({ // ✅ 수정
            title: title.trim(), // ✅ 수정
            content: content.trim(), // ✅ 수정
            is_pinned: !!isPinned, // ✅ 수정
            created_by: adminUser.id, // ✅ 수정
            published_at: new Date().toISOString() // ✅ 수정
        }) // ✅ 수정
        .select() // ✅ 수정
        .single(); // ✅ 수정
    
    if (error) { // ✅ 수정
        if (isMissingRelationError(error)) { // ✅ 수정
            throw new Error('platform_announcements 테이블이 없습니다. SQL 마이그레이션 적용이 필요합니다'); // ✅ 수정
        } // ✅ 수정
        throw error; // ✅ 수정
    } // ✅ 수정
    
    return data; // ✅ 수정
} // ✅ 수정

async function approveOrgCreationRequest(requestId) {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    const adminUser = await getCurrentSessionUser();
    const adminProfile = await getMyProfileForOrgFlow();
    if (!isPlatformAdminProfile(adminProfile)) {
        throw new Error('플랫폼 관리자만 승인할 수 있습니다');
    }
    
    const { data: request, error: requestError } = await window.supabaseClient
        .from('org_creation_requests')
        .select('*')
        .eq('id', requestId)
        .single();
    
    if (requestError) throw requestError;
    if (request.status !== 'PENDING') {
        throw new Error('이미 처리된 요청입니다');
    }
    
    const { data: duplicateOrg, error: duplicateError } = await window.supabaseClient
        .from('orgs')
        .select('id')
        .eq('school_name', request.school_name)
        .eq('org_name', request.org_name)
        .maybeSingle();
    
    if (duplicateError && duplicateError.code !== 'PGRST116') {
        throw duplicateError;
    }
    
    if (duplicateOrg) {
        throw new Error('이미 같은 이름의 학생회가 존재합니다');
    }
    
    const { data: org, error: orgError } = await window.supabaseClient
        .from('orgs')
        .insert({
            school_name: request.school_name,
            org_name: request.org_name,
            org_type: request.org_type,
            term_number: request.term_number || null,
            created_by: request.requester_user_id
        })
        .select()
        .single();
    
    if (orgError) throw orgError;
    
    const { error: membershipError } = await window.supabaseClient
        .from('org_memberships')
        .insert({
            org_id: org.id,
            user_id: request.requester_user_id,
            role: 'OWNER',
            status: 'APPROVED',
            approved_by: adminUser.id,
            approved_at: new Date().toISOString()
        });
    
    if (membershipError) throw membershipError;
    
    const { data: updatedRequest, error: updateError } = await window.supabaseClient
        .from('org_creation_requests')
        .update({
            status: 'APPROVED',
            approved_by: adminUser.id,
            approved_at: new Date().toISOString(),
            approved_org_id: org.id,
            review_note: '학생회 생성 승인'
        })
        .eq('id', requestId)
        .select()
        .single();
    
    if (updateError) throw updateError;
    
    return { request: updatedRequest, org };
}

async function rejectOrgCreationRequest(requestId, reviewNote = '') {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    const adminUser = await getCurrentSessionUser();
    const adminProfile = await getMyProfileForOrgFlow();
    if (!isPlatformAdminProfile(adminProfile)) {
        throw new Error('플랫폼 관리자만 거절할 수 있습니다');
    }
    
    const { data, error } = await window.supabaseClient
        .from('org_creation_requests')
        .update({
            status: 'REJECTED',
            approved_by: adminUser.id,
            approved_at: new Date().toISOString(),
            review_note: reviewNote || '학생회 생성 요청 반려'
        })
        .eq('id', requestId)
        .eq('status', 'PENDING')
        .select()
        .single();
    
    if (error) throw error;
    
    return data;
}

// ==================== API 함수 ====================

/**
 * 조직 생성 (생성자 자동 OWNER 등록)
 */
async function createOrganization({ schoolName, orgName, orgType, termNumber }) {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    // 유효성 검사
    if (!schoolName || schoolName.trim().length < 2) {
        throw new Error('학교명은 2자 이상이어야 합니다');
    }
    
    if (!orgName || orgName.trim().length < 2) {
        throw new Error('조직명은 2자 이상이어야 합니다');
    }
    
    if (!orgType || !Object.keys(ORG_TYPES).includes(orgType)) {
        throw new Error('유효한 조직 유형을 선택해주세요');
    }
    
    if (termNumber && (termNumber < 1 || termNumber > 999)) {
        throw new Error('기수는 1~999 사이의 숫자여야 합니다');
    }
    
    try {
        // 🔥 getUser() 대신 getSession() 사용 (로컬 캐시, 빠름!)
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        
        if (!session || !session.user) {
            throw new Error('로그인이 필요합니다');
        }
        
        const user = session.user;  // 🔥 편의성을 위해 변수 추출
        
        console.log('📝 조직 생성 시작:', { schoolName, orgName, orgType, termNumber });
        
        // STEP 1: orgs 테이블에 조직 생성
        const { data: org, error: orgError } = await window.supabaseClient
            .from('orgs')
            .insert([{
                school_name: schoolName.trim(),
                org_name: orgName.trim(),
                org_type: orgType,
                term_number: termNumber || null,
                created_by: user.id
            }])
            .select()
            .single();
        
        if (orgError) {
            console.error('조직 생성 실패:', orgError);
            throw orgError;
        }
        
        console.log('✅ 조직 생성 완료:', org);
        
        // STEP 2: org_memberships에 생성자를 OWNER로 자동 등록
        const { data: membership, error: membershipError } = await window.supabaseClient
            .from('org_memberships')
            .insert([{
                org_id: org.id,
                user_id: user.id,
                role: 'OWNER',
                status: 'APPROVED'
            }])
            .select()
            .single();
        
        if (membershipError) {
            console.error('멤버십 생성 실패:', membershipError);
            // 조직은 생성되었으나 멤버십 생성 실패 → 경고만 출력
            console.warn('⚠️ 조직은 생성되었으나 자동 멤버십 등록 실패');
        } else {
            console.log('✅ OWNER 멤버십 생성 완료:', membership);
        }
        
        return { org, membership };
        
    } catch (error) {
        console.error('❌ 조직 생성 실패:', error);
        throw error;
    }
}

/**
 * 내가 속한 조직 목록 조회
 */
async function getMyOrganizations() {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    try {
        // 🔥 getUser() 대신 getSession() 사용 (로컬 캐시, 빠름!)
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        
        if (!session || !session.user) {
            console.warn('⚠️ 로그인되지 않음');
            return [];
        }
        
        const user = session.user;  // 🔥 편의성을 위해 변수 추출
        
        // STEP 1: 내가 속한 조직 ID 조회 (org_memberships)
        const { data: memberships, error: membershipError } = await window.supabaseClient
            .from('org_memberships')
            .select('org_id, role, status')
            .eq('user_id', user.id)
            .eq('status', 'APPROVED');
        
        if (membershipError) {
            console.error('멤버십 조회 실패:', membershipError);
            throw membershipError;
        }
        
        if (!memberships || memberships.length === 0) {
            console.log('📝 소속 조직 없음');
            return [];
        }
        
        const orgIds = memberships.map(m => m.org_id);
        
        // STEP 2: 조직 정보 조회 (orgs)
        const { data: orgs, error: orgsError } = await window.supabaseClient
            .from('orgs')
            .select('*')
            .in('id', orgIds);
        
        if (orgsError) {
            console.error('조직 조회 실패:', orgsError);
            throw orgsError;
        }
        
        // STEP 3: 조직 + 멤버십 정보 결합
        const orgsWithRole = orgs.map(org => {
            const membership = memberships.find(m => m.org_id === org.id);
            return {
                ...org,
                my_role: membership?.role,
                my_status: membership?.status
            };
        });
        
        console.log(`✅ 소속 조직 ${orgsWithRole.length}개 조회 완료`);
        return orgsWithRole;
        
    } catch (error) {
        console.error('❌ 조직 목록 조회 실패:', error);
        return [];
    }
}

/**
 * 조직 상세 정보 조회
 */
async function getOrganizationById(orgId) {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    try {
        const { data, error } = await window.supabaseClient
            .from('orgs')
            .select('*')
            .eq('id', orgId)
            .single();
        
        if (error) throw error;
        
        console.log('✅ 조직 상세 조회 완료:', data);
        return data;
        
    } catch (error) {
        console.error('❌ 조직 상세 조회 실패:', error);
        throw error;
    }
}

/**
 * 🆕 조직 검색 (school_name 또는 org_name)
 */
async function searchOrganizations(searchText) {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    if (!searchText || searchText.trim().length < 2) {
        throw new Error('검색어는 2자 이상이어야 합니다');
    }
    
    try {
        const { data, error } = await window.supabaseClient
            .from('orgs')
            .select('id, school_name, org_name, org_type, term_number')
            .or(`school_name.ilike.%${searchText}%,org_name.ilike.%${searchText}%`)
            .limit(20);
        
        if (error) throw error;
        
        console.log(`✅ 조직 검색 완료: ${data.length}개`);
        return data;
        
    } catch (error) {
        console.error('❌ 조직 검색 실패:', error);
        throw error;
    }
}

/**
 * 🆕 조직 가입 신청
 */
async function applyToOrganization(orgId) {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    try {
        // 🔥 getUser() 대신 getSession() 사용 (로컬 캐시, 빠름!)
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        
        if (!session || !session.user) {
            throw new Error('로그인이 필요합니다');
        }
        
        const user = session.user;  // 🔥 편의성을 위해 변수 추출
        
        console.log('📝 가입 신청 시작:', orgId);
        
        // 중복 신청 확인
        const { data: existing } = await window.supabaseClient
            .from('org_memberships')
            .select('*')
            .eq('org_id', orgId)
            .eq('user_id', user.id)
            .single();
        
        if (existing) {
            if (existing.status === 'APPROVED') {
                throw new Error('이미 가입된 조직입니다');
            } else if (existing.status === 'PENDING') {
                throw new Error('이미 가입 신청한 조직입니다');
            } else if (existing.status === 'REJECTED') {
                throw new Error('가입이 거절된 조직입니다');
            }
        }
        
        // 가입 신청 (PENDING)
        const { data, error } = await window.supabaseClient
            .from('org_memberships')
            .insert([{
                org_id: orgId,
                user_id: user.id,
                role: 'MEMBER',
                status: 'PENDING'
            }])
            .select()
            .single();
        
        if (error) throw error;
        
        console.log('✅ 가입 신청 완료:', data);
        return data;
        
    } catch (error) {
        console.error('❌ 가입 신청 실패:', error);
        throw error;
    }
}

/**
 * 🆕 승인 대기 목록 조회 (OWNER/ADMIN만)
 * 
 * ⚠️ 스키마 캐시 문제 우회: JOIN 대신 별도 조회 후 수동 매핑
 */
async function getPendingApplications(orgId) {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    try {
        console.log('🔍 승인 대기 목록 조회 시작:', { orgId });
        
        // 1. 승인 대기 멤버십 조회
        const { data: memberships, error: membershipError } = await window.supabaseClient
            .from('org_memberships')
            .select('*')
            .eq('org_id', orgId)
            .eq('status', 'PENDING')
            .order('joined_at', { ascending: false });
        
        console.log('🔍 조회 결과:', { 
            memberships, 
            membershipError,
            count: memberships?.length || 0 
        });
        
        if (membershipError) throw membershipError;
        
        if (!memberships || memberships.length === 0) {
            console.log('✅ 승인 대기 0개');
            return [];
        }
        
        // 2. user_id 목록 추출
        const userIds = memberships.map(m => m.user_id);
        
        // 3. profiles 조회
        const { data: profiles, error: profileError } = await window.supabaseClient
            .from('profiles')
            .select('user_id, display_name')
            .in('user_id', userIds);
        
        if (profileError) {
            console.warn('⚠️ 프로필 조회 실패, display_name 없이 진행:', profileError);
        }
        
        // 4. 수동으로 매핑
        const profileMap = {};
        if (profiles) {
            profiles.forEach(p => {
                profileMap[p.user_id] = p;
            });
        }
        
        const result = memberships.map(m => ({
            ...m,
            profiles: profileMap[m.user_id] || { display_name: '(이름 미입력)' }
        }));
        
        console.log(`✅ 승인 대기 ${result.length}개 조회`);
        return result;
        
    } catch (error) {
        console.error('❌ 승인 대기 목록 조회 실패:', error);
        throw error;
    }
}

/**
 * 🆕 멤버십 승인
 */
async function approveMembership(membershipId) {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    try {
        // 🔥 getUser() 대신 getSession() 사용 (로컬 캐시, 빠름!)
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        
        if (!session || !session.user) {
            throw new Error('로그인이 필요합니다');
        }
        
        const user = session.user;  // 🔥 편의성을 위해 변수 추출
        
        console.log('✅ 승인 처리 시작:', membershipId);
        
        const { data, error } = await window.supabaseClient
            .from('org_memberships')
            .update({
                status: 'APPROVED',
                approved_by: user.id,
                approved_at: new Date().toISOString()
            })
            .eq('id', membershipId)
            .select()
            .single();
        
        if (error) throw error;
        
        console.log('✅ 승인 완료:', data);
        return data;
        
    } catch (error) {
        console.error('❌ 승인 실패:', error);
        throw error;
    }
}

/**
 * 🆕 멤버십 거절
 */
async function rejectMembership(membershipId) {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    try {
        // 🔥 getUser() 대신 getSession() 사용 (로컬 캐시, 빠름!)
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        
        if (!session || !session.user) {
            throw new Error('로그인이 필요합니다');
        }
        
        const user = session.user;  // 🔥 편의성을 위해 변수 추출
        
        console.log('❌ 거절 처리 시작:', membershipId);
        
        const { data, error } = await window.supabaseClient
            .from('org_memberships')
            .update({
                status: 'REJECTED',
                approved_by: user.id,
                approved_at: new Date().toISOString()
            })
            .eq('id', membershipId)
            .select()
            .single();
        
        if (error) throw error;
        
        console.log('✅ 거절 완료:', data);
        return data;
        
    } catch (error) {
        console.error('❌ 거절 실패:', error);
        throw error;
    }
}

/**
 * 🆕 내 멤버십 상태 확인
 */
async function getMyMembershipStatus() {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    try {
        // 🔥 getUser() 대신 getSession() 사용 (로컬 캐시, 빠름!)
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        
        if (!session || !session.user) {
            return { hasApprovedOrg: false, hasPendingOrg: false };
        }
        
        const user = session.user;  // 🔥 편의성을 위해 변수 추출
        
        const { data, error } = await window.supabaseClient
            .from('org_memberships')
            .select('*')
            .eq('user_id', user.id);
        
        if (error) throw error;
        
        const hasApprovedOrg = data.some(m => m.status === 'APPROVED');
        const hasPendingOrg = data.some(m => m.status === 'PENDING');
        
        return { hasApprovedOrg, hasPendingOrg, memberships: data };
        
    } catch (error) {
        console.error('❌ 멤버십 상태 확인 실패:', error);
        return { hasApprovedOrg: false, hasPendingOrg: false };
    }
}

// ==================== UI 함수 ====================

/**
 * 조직 생성 모달 표시
 */
function showCreateOrgModal() {
    const modal = document.getElementById('create-org-modal');
    if (modal) {
        modal.classList.remove('hidden');
        
        // 입력 필드 초기화
        document.getElementById('org-school-name').value = '';
        document.getElementById('org-name').value = '';
        document.getElementById('org-type').value = 'TOTAL_COUNCIL';
        document.getElementById('org-term-number').value = '';
        
        // 첫 번째 필드 포커스
        document.getElementById('org-school-name')?.focus();
    }
}

/**
 * 조직 생성 모달 숨김
 */
function hideCreateOrgModal() {
    const modal = document.getElementById('create-org-modal');
    if (modal) {
        modal.classList.add('hidden');
    }
}

/**
 * 조직 메시지 표시
 */
function showOrgMessage(text, type = 'error') {
    const messageEl = document.getElementById('org-message');
    if (!messageEl) return;
    
    messageEl.textContent = text;
    messageEl.className = `p-4 rounded-xl text-sm font-medium mb-4 ${
        type === 'error' 
            ? 'bg-red-50 text-red-700 border border-red-200' 
            : 'bg-green-50 text-green-700 border border-green-200'
    }`;
    messageEl.classList.remove('hidden');
    
    if (type === 'success') {
        setTimeout(() => {
            messageEl.classList.add('hidden');
        }, 3000);
    }
}

/**
 * 조직 생성 폼 제출 처리
 */
async function handleCreateOrganization(e) {
    e.preventDefault();
    
    const schoolName = document.getElementById('org-school-name')?.value.trim();
    const orgName = document.getElementById('org-name')?.value.trim();
    const orgType = document.getElementById('org-type')?.value;
    const termNumber = document.getElementById('org-term-number')?.value;
    
    const btn = e.target.querySelector('button[type="submit"]');
    
    if (btn) {
        btn.disabled = true;
        btn.textContent = '요청 중...';
    }
    
    try {
        await createOrganizationRequest({
            schoolName,
            orgName,
            orgType,
            termNumber: termNumber ? parseInt(termNumber) : null
        });
        
        showOrgMessage('학생회 생성 요청이 접수되었습니다. 관리자 승인 후 학생회가 개설됩니다.', 'success');
        
        setTimeout(() => {
            window.location.href = 'pending.html';
        }, 1500);
        
    } catch (error) {
        console.error('학생회 생성 요청 실패:', error);
        
        let errorMsg = '학생회 생성 요청에 실패했습니다';
        if (error.message) {
            errorMsg = error.message;
        }
        
        showOrgMessage(errorMsg, 'error');
        
        if (btn) {
            btn.disabled = false;
            btn.textContent = '요청하기';
        }
    }
}

// ==================== 초기화 ====================

/**
 * demo.html에서 조직 모듈 초기화
 */
function initOrganizationModule() {
    // 🔥 전역 Supabase 클라이언트 확인
    if (!window.supabaseClient) {
        console.error('❌ Supabase 클라이언트가 로드되지 않았습니다');
        return;
    }
    
    const form = document.getElementById('create-org-form');
    if (form) {
        form.addEventListener('submit', handleCreateOrganization);
    }
    
    console.log('✅ 조직 모듈 초기화 완료');
}

// ==================== 전역 노출 ====================

if (typeof window !== 'undefined') {
    window.createOrganization = createOrganization;
    window.createOrganizationRequest = createOrganizationRequest;
    window.getMyOrganizations = getMyOrganizations;
    window.getOrganizationById = getOrganizationById;
    window.searchOrganizations = searchOrganizations;
    window.applyToOrganization = applyToOrganization;
    window.getOrgCreationRequests = getOrgCreationRequests;
    window.getPlatformOrganizationOverview = getPlatformOrganizationOverview; // ✅ 수정
    window.getPlatformAnnouncements = getPlatformAnnouncements; // ✅ 수정
    window.createPlatformAnnouncement = createPlatformAnnouncement; // ✅ 수정
    window.getMyPendingOrgCreationRequest = getMyPendingOrgCreationRequest;
    window.approveOrgCreationRequest = approveOrgCreationRequest;
    window.rejectOrgCreationRequest = rejectOrgCreationRequest;
    window.getPendingApplications = getPendingApplications;
    window.approveMembership = approveMembership;
    window.rejectMembership = rejectMembership;
    window.getMyMembershipStatus = getMyMembershipStatus;
    window.showCreateOrgModal = showCreateOrgModal;
    window.hideCreateOrgModal = hideCreateOrgModal;
    window.getAllMembers = getAllMembers;
    window.changeMemberRole = changeMemberRole;
    window.removeMember = removeMember;
    window.switchOrganization = switchOrganization;  // 🆕 조직 전환
    window.updateCurrentOrgDisplay = updateCurrentOrgDisplay;  // 🆕 UI 업데이트
    window.initOrganizationModule = initOrganizationModule;
    window.ORG_TYPES = ORG_TYPES;
}

/**
 * 🆕 조직의 모든 멤버 조회 (APPROVED만) - 캐싱 적용
 */
async function getAllMembers(orgId) {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    try {
        console.log('🔍 조직원 목록 조회 시작:', { orgId });
        
        // 1. APPROVED 멤버십 조회
        const { data: memberships, error: membershipError } = await window.supabaseClient
            .from('org_memberships')
            .select('*')
            .eq('org_id', orgId)
            .eq('status', 'APPROVED')
            .order('joined_at', { ascending: true });
        
        if (membershipError) throw membershipError;
        
        if (!memberships || memberships.length === 0) {
            console.log('✅ 조직원 0명');
            return [];
        }
        
        // 2. user_id 목록 추출
        const userIds = memberships.map(m => m.user_id);
        
        // 3. profiles 조회
        const { data: profiles, error: profileError } = await window.supabaseClient
            .from('profiles')
            .select('user_id, display_name')
            .in('user_id', userIds);
        
        if (profileError) {
            console.warn('⚠️ 프로필 조회 실패:', profileError);
        }
        
        // 4. 수동으로 매핑
        const profileMap = {};
        if (profiles) {
            profiles.forEach(p => {
                profileMap[p.user_id] = p;
            });
        }
        
        const result = memberships.map(m => ({
            ...m,
            profiles: profileMap[m.user_id] || { display_name: '(이름 미입력)' }
        }));
        
        console.log(`✅ 조직원 ${result.length}명 조회`);
        return result;
        
    } catch (error) {
        console.error('❌ 조직원 목록 조회 실패:', error);
        return [];  // 에러 시 빈 배열 반환
    }
}

/**
 * 🆕 멤버 권한 변경
 */
async function changeMemberRole(membershipId, newRole) {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    try {
        console.log('✅ 권한 변경 시작:', { membershipId, newRole });
        
        const { data, error } = await window.supabaseClient
            .from('org_memberships')
            .update({ role: newRole })
            .eq('id', membershipId)
            .select()
            .single();
        
        if (error) throw error;
        
        console.log('✅ 권한 변경 완료:', data);
        return data;
        
    } catch (error) {
        console.error('❌ 권한 변경 실패:', error);
        throw error;
    }
}

/**
 * 🆕 조직원 제거 (멤버십 삭제)
 */
async function removeMember(membershipId) {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    try {
        console.log('✅ 조직원 제거 시작:', membershipId);
        
        const { error } = await window.supabaseClient
            .from('org_memberships')
            .delete()
            .eq('id', membershipId);
        
        if (error) throw error;
        
        console.log('✅ 조직원 제거 완료');
        
    } catch (error) {
        console.error('❌ 조직원 제거 실패:', error);
        throw error;
    }
}

// ==================== 조직 전환 ====================

/**
 * 🔄 조직 전환 (조직별 데이터 격리 핵심 함수)
 * 
 * 다른 조직으로 전환할 때:
 * 1. CURRENT_ORG_ID 변경
 * 2. 모든 캐시 초기화 (보안 중요!)
 * 3. 데이터 재로드
 * 
 * @param {string} newOrgId - 전환할 조직 ID
 * @param {Object} orgInfo - 조직 정보 (선택)
 */
async function switchOrganization(newOrgId, orgInfo = null) {
    if (!newOrgId) {
        console.error('❌ 조직 ID가 없습니다');
        return;
    }
    
    console.log('🔄 조직 전환 시작:', { from: CURRENT_ORG_ID, to: newOrgId });
    
    try {
        // STEP 1: 조직 정보 조회 (없으면)
        if (!orgInfo) {
            orgInfo = await getOrganizationById(newOrgId);
        }
        
        // STEP 2: 전역 상태 업데이트
        CURRENT_ORG_ID = newOrgId;
        window.CURRENT_ORG_ID = CURRENT_ORG_ID; // ✅ 수정
        CURRENT_ORG = orgInfo;
        
        // STEP 3: 모든 캐시 초기화 (보안 핵심!)
        console.log('🗑️ 캐시 초기화 중...');
        
        // 파일 & 이벤트 캐시
        MOCK_FILES = [];
        EVENTS = [];
        if (typeof invalidateCache === 'function') { // ✅ 수정
            invalidateCache('FILES'); // ✅ 수정
            invalidateCache('EVENTS'); // ✅ 수정
        } // ✅ 수정
        selectedEventId = null;
        selectedYearFilter = null;
        
        // RAG 캐시
        Object.keys(EVENT_RAG_CACHE).forEach(key => delete EVENT_RAG_CACHE[key]); // ✅ 수정
        lastUsedDocuments = [];
        
        // 텍스트 캐시
        Object.keys(TEXT_CACHE).forEach(key => delete TEXT_CACHE[key]);
        Object.keys(REFINED_TEXT_CACHE).forEach(key => delete REFINED_TEXT_CACHE[key]);
        Object.keys(REFINING_IN_PROGRESS).forEach(key => delete REFINING_IN_PROGRESS[key]);
        Object.keys(FILE_OBJECTS).forEach(key => delete FILE_OBJECTS[key]);
        Object.keys(PDF_VISION_JOBS).forEach(key => delete PDF_VISION_JOBS[key]);
        
        // 채팅 기록 초기화
        chatMessages = [ // ✅ 수정
            { role: 'ai', text: `${orgInfo.org_name}으로 전환되었습니다.` } // ✅ 수정
        ]; // ✅ 수정
        
        // 예산 상태 초기화
        BUDGET_TXNS = [];
        BUDGET_SELECTED_YEAR = new Date().getFullYear();
        
        // 회의록 상태 초기화
        MEETING_FILES = [];
        MEETING_SELECTED_YEAR = new Date().getFullYear();
        MEETING_LOADED_YEAR = null;
        
        // 인박스 상태 초기화
        INBOX_CURRENT_PAGE = 1;
        INBOX_TOTAL_FILES = 0;
        INBOX_HAS_MORE = true;
        
        // 캘린더 캐시 초기화
        CALENDAR_EVENTS = [];
        CALENDAR_EVENTS_CACHE = {};
        
        console.log('✅ 캐시 초기화 완료');
        
        // STEP 4: UI 업데이트
        updateCurrentOrgDisplay(orgInfo);
        
        // STEP 5: 데이터 재로드
        if (typeof loadInitialData === 'function') {
            console.log('📂 데이터 재로드 시작...');
            await loadInitialData();
        } else { // ✅ 수정
            console.log('📂 조직 데이터 재로드 시작...'); // ✅ 수정
            IS_LOADING_DATA = false; // ✅ 수정
            await Promise.all([ // ✅ 수정
                typeof loadEventsWithCache === 'function' ? loadEventsWithCache() : Promise.resolve(), // ✅ 수정
                typeof loadFilesWithCache === 'function' ? loadFilesWithCache(100, 0) : Promise.resolve() // ✅ 수정
            ]); // ✅ 수정
            if (typeof updateInboxTotalCount === 'function') updateInboxTotalCount(); // ✅ 수정
        }
        
        // STEP 6: 현재 탭 렌더링
        if (typeof renderMainContent === 'function') {
            renderMainContent();
        }
        
        if (typeof renderChatMessages === 'function') {
            renderChatMessages();
        }
        
        console.log('✅ 조직 전환 완료:', orgInfo.org_name);
        
        // 성공 알림
        if (typeof showToast === 'function') {
            showToast(`${orgInfo.org_name}으로 전환되었습니다`, 'success');
        }
        
    } catch (error) {
        console.error('❌ 조직 전환 실패:', error);
        
        // 롤백
        CURRENT_ORG_ID = null;
        window.CURRENT_ORG_ID = null; // ✅ 수정
        CURRENT_ORG = null;
        
        throw error;
    }
}

/**
 * 🎨 현재 조직 표시 UI 업데이트
 */
function updateCurrentOrgDisplay(orgInfo) {
    const nameEl = document.getElementById('current-org-name');
    const schoolEl = document.getElementById('current-org-school');
    
    if (nameEl && orgInfo) {
        nameEl.textContent = orgInfo.org_name;
    }
    
    if (schoolEl && orgInfo) {
        schoolEl.textContent = orgInfo.school_name;
    }
}
