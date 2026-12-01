// ==================== ONBOARDING LOGIC ====================

let currentUser = null;
let allOrganizations = [];

// ==================== 온보딩 완료 확인 ====================

async function checkIfOnboardingCompleted() {
    try {
        console.log('🔍 온보딩 완료 여부 확인 중...');
        
        // 1. 프로필 확인
        const { data: profile, error: profileError } = await window.supabaseClient
            .from('profiles')
            .select('display_name, is_platform_admin')
            .eq('user_id', currentUser.id)
            .maybeSingle();
        
        console.log('📋 프로필 조회:', profile, profileError);
        
        // 2. 조직 멤버십 확인 (모든 상태)
        const { data: allMemberships, error: membershipError } = await window.supabaseClient
            .from('org_memberships')
            .select('status')
            .eq('user_id', currentUser.id);
        
        console.log('🏢 멤버십 조회:', allMemberships, membershipError);
        
        // 멤버십 상태 확인
        const hasProfile = profile && profile.display_name;
        const hasMemberships = allMemberships && allMemberships.length > 0;
        
        if (!hasProfile) {
            // 프로필 없음 → 온보딩 계속 (이름 입력 필요)
            console.log('⚠️ 프로필 없음 → 온보딩 계속 (이름 입력 필요)');
            return null;
        }
        
        if (profile?.is_platform_admin) {
            console.log('✅ 플랫폼 관리자 계정 → demo.html로 이동');
            return 'demo.html';
        }
        
        if (!hasMemberships) {
            const { data: pendingOrgRequests, error: requestError } = await window.supabaseClient
                .from('org_creation_requests')
                .select('id')
                .eq('requester_user_id', currentUser.id)
                .eq('status', 'PENDING')
                .limit(1);
            
            if (!requestError && pendingOrgRequests && pendingOrgRequests.length > 0) {
                console.log('⏳ 학생회 생성 요청 승인 대기 → pending.html로 이동');
                return 'pending.html';
            }
            
            // 프로필 있지만 조직 없음 → 온보딩 계속 (조직 선택 필요)
            console.log('⚠️ 멤버십 없음 → 온보딩 계속 (조직 선택 필요)');
            return null;
        }
        
        // PENDING 상태가 있으면 승인 대기 페이지로
        const pending = allMemberships.find(m => m.status === 'PENDING');
        if (pending) {
            console.log('⏳ PENDING 상태 발견 → pending.html로 이동');
            return 'pending.html';
        }
        
        // APPROVED 멤버십 확인
        const approved = allMemberships.filter(m => m.status === 'APPROVED');
        
        if (approved && approved.length > 0) {
            // 프로필과 승인된 멤버십 둘 다 있으면 완료
            console.log(`✅ 온보딩 완료! 프로필="${profile.display_name}", 승인된멤버십=${approved.length}개`);
            return 'demo.html';
        }
        
        // 그 외: 온보딩 필요
        console.log('⚠️ 온보딩 계속 필요');
        return null;
        
    } catch (error) {
        console.error('❌ 온보딩 체크 실패:', error);
        return null; // 오류 시 온보딩 진행
    }
}

// ==================== 유틸리티: 세션 대기 ====================

/**
 * Supabase 세션이 생성될 때까지 기다립니다
 * @param {number} timeout - 최대 대기 시간 (ms)
 * @returns {Promise<Session|null>}
 */
async function waitForSession(timeout = 10000) {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        
        if (session) {
            console.log(`✅ 세션 발견! (${Date.now() - startTime}ms 소요)`);
            return session;
        }
        
        // 500ms마다 체크
        await new Promise(resolve => setTimeout(resolve, 500));
    }
    
    return null;
}

// ==================== OAuth Callback 처리 ====================

/**
 * OAuth callback URL의 hash fragment 또는 code를 처리합니다.
 * Google OAuth 로그인 후 돌아올 때 세션을 확실히 설정하기 위함
 */
async function handleOAuthCallback() {
    const url = new URL(window.location.href);
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const accessToken = hashParams.get('access_token');
    const code = url.searchParams.get('code');
    
    // 1) Implicit flow (hash fragment에 access_token이 있는 경우)
    if (accessToken) {
        console.log('🔑 OAuth callback 감지 (implicit flow): hash에 access_token 있음');
        console.log('⏳ Supabase 세션 생성 대기 중...');
        
        try {
            // 세션이 생성될 때까지 기다리기 (최대 10초)
            const session = await waitForSession(10000);
            
            if (!session) {
                console.error('❌ 세션 생성 시간 초과 (10초)');
                return false;
            }
            
            console.log('✅ 세션 생성 확인:', session.user.email);
            console.log('✅ User ID:', session.user.id);
            
            // URL에서 hash 제거
            const cleanUrl = `${window.location.origin}${window.location.pathname}`;
            window.history.replaceState({}, document.title, cleanUrl);
            console.log('✅ URL 정리 완료 (hash 제거됨)');
            
            return true;
            
        } catch (error) {
            console.error('❌ OAuth callback 처리 중 오류:', error);
            return false;
        }
    }
    
    // 2) PKCE flow (query parameter에 code가 있는 경우)
    if (code) {
        console.log('🔑 OAuth callback 감지 (PKCE flow): code 파라미터 있음');
        
        try {
            // Supabase가 code를 세션으로 교환
            const { data, error } = await window.supabaseClient.auth.exchangeCodeForSession(code);
            
            if (error) {
                console.error('❌ Code 교환 실패:', error);
                return false;
            }
            
            console.log('✅ Code → 세션 교환 성공:', data.session.user.email);
            
            // URL에서 code 제거
            const cleanUrl = `${window.location.origin}${window.location.pathname}`;
            window.history.replaceState({}, document.title, cleanUrl);
            
            return true;
            
        } catch (error) {
            console.error('❌ Code 교환 중 오류:', error);
            return false;
        }
    }
    
    // OAuth callback이 아님
    return null; // ✅ 수정
}

// ==================== 초기화 ====================

document.addEventListener('DOMContentLoaded', async () => {
    if (!window.supabaseClient) {
        console.error('❌ Supabase 클라이언트가 로드되지 않았습니다');
        alert('시스템 초기화 오류');
        window.location.href = 'auth.html';
        return;
    }
    
    console.log('🚀 온보딩 페이지 초기화 시작...');
    console.log('📍 현재 URL:', window.location.href);
    console.log('🌐 Origin:', window.location.origin);
    
    // 🆕 OAuth callback 처리 (Google 로그인 후 돌아온 경우)
    const oauthCallbackResult = await handleOAuthCallback(); // ✅ 수정
    if (oauthCallbackResult === false) {
        // OAuth callback 처리 실패
        console.error('❌ OAuth callback 처리 실패 - 로그인 페이지로 이동');
        alert('Google 로그인 처리 중 오류가 발생했습니다. 다시 시도해주세요.');
        window.location.href = 'auth.html';
        return;
    }
    
    if (oauthCallbackResult === true) { // ✅ 수정
        console.log('✅ OAuth callback 처리 완료 (세션 이미 확인됨)');
    } else { // ✅ 수정
        console.log('ℹ️ 일반 온보딩 진입 - OAuth callback 아님'); // ✅ 수정
    }
    
    // 로그인 확인
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    
    if (!session) {
        console.log('⚠️ 로그인되지 않음, auth.html로 이동');
        window.location.href = 'auth.html';
        return;
    }
    
    currentUser = session.user;
    console.log('✅ 로그인 확인:', currentUser.email);
    
    // 🆕 온보딩 상태 재확인 (이미 완료된 사용자는 메인으로)
    const redirectUrl = await checkIfOnboardingCompleted();
    if (redirectUrl) {
        console.log(`✅ 리디렉션: ${redirectUrl}`);
        window.location.href = redirectUrl;
        return;
    }
    
    console.log('✅ 온보딩 진행 필요 - 현재 페이지 유지');
    
    // Google 로그인인 경우 이름 자동 입력
    if (currentUser.user_metadata?.full_name) {
        document.getElementById('display-name').value = currentUser.user_metadata.full_name;
    }
    
    // 이벤트 리스너 등록
    document.getElementById('name-form').addEventListener('submit', handleNameSubmit);
    document.getElementById('create-org-form').addEventListener('submit', handleCreateOrg);
});

// ==================== Step 1: 이름 입력 ====================

async function handleNameSubmit(e) {
    e.preventDefault();
    
    const displayName = document.getElementById('display-name').value.trim();
    
    if (displayName.length < 2) {
        alert('이름은 2자 이상 입력해주세요');
        return;
    }
    
    showLoading(true);
    
    try {
        // profiles 테이블에 이름 저장
        const { data, error } = await window.supabaseClient
            .from('profiles')
            .upsert({
                user_id: currentUser.id,
                display_name: displayName
            }, {
                onConflict: 'user_id'
            })
            .select();
        
        if (error) throw error;
        
        console.log('✅ 프로필 저장 완료:', data);
        
        showLoading(false);
        
        // Step 2로 이동 (조직 선택)
        showStep('step-organization');
        
    } catch (error) {
        console.error('❌ 프로필 저장 실패:', error);
        alert('프로필 저장에 실패했습니다: ' + error.message);
        showLoading(false);
    }
}

// ==================== Step 2: 조직 선택 ====================

function showCreateOrgForm() {
    showStep('step-create-org');
}

async function showJoinOrgForm() {
    showStep('step-join-org');
    await loadOrganizations();
}

function backToOrgSelection() {
    showStep('step-organization');
}

// ==================== Step 3: 학생회 만들기 ====================

async function handleCreateOrg(e) {
    e.preventDefault();
    
    const schoolName = document.getElementById('school-name').value.trim();
    const orgName = document.getElementById('org-name').value.trim();
    const orgType = document.getElementById('org-type').value;
    const termNumber = document.getElementById('term-number').value;
    
    if (!schoolName || !orgName || !orgType) {
        alert('모든 필수 항목을 입력해주세요');
        return;
    }
    
    showLoading(true);
    
    try {
        await window.createOrganizationRequest({
            schoolName,
            orgName,
            orgType,
            termNumber: termNumber ? parseInt(termNumber) : null
        });
        
        alert(`✅ "${orgName}" 학생회 생성 요청이 접수되었습니다!\n\n플랫폼 관리자 승인 후 학생회가 개설됩니다.`);
        window.location.href = 'pending.html';
        
    } catch (error) {
        console.error('❌ 조직 생성 요청 실패:', error);
        alert('조직 생성 요청에 실패했습니다: ' + error.message);
    } finally {
        showLoading(false);
    }
}

// ==================== Step 4: 가입 신청 ====================

async function loadOrganizations() {
    showLoading(true);
    
    try {
        // 모든 조직 조회 (공개)
        const { data, error } = await window.supabaseClient
            .from('orgs')
            .select('*')
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        
        allOrganizations = data || [];
        console.log(`✅ 조직 ${allOrganizations.length}개 조회`);
        
        renderOrganizations(allOrganizations);
        
    } catch (error) {
        console.error('❌ 조직 조회 실패:', error);
        document.getElementById('org-list').innerHTML = `
            <div class="text-center py-8 text-gray-500">
                <p>조직을 불러오지 못했습니다</p>
                <p class="text-sm mt-2">${error.message}</p>
            </div>
        `;
    } finally {
        showLoading(false);
    }
}

function searchOrganizations() {
    const searchTerm = document.getElementById('search-org').value.toLowerCase().trim();
    
    if (!searchTerm) {
        renderOrganizations(allOrganizations);
        return;
    }
    
    const filtered = allOrganizations.filter(org => 
        org.school_name.toLowerCase().includes(searchTerm) ||
        org.org_name.toLowerCase().includes(searchTerm)
    );
    
    renderOrganizations(filtered);
}

function renderOrganizations(orgs) {
    const orgList = document.getElementById('org-list');
    
    if (orgs.length === 0) {
        orgList.innerHTML = `
            <div class="text-center py-8 text-gray-500">
                <svg class="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
                </svg>
                <p>검색 결과가 없습니다</p>
            </div>
        `;
        return;
    }
    
    const orgTypeLabels = {
        'TOTAL_COUNCIL': '총학생회',
        'DEPT_COUNCIL': '학과 학생회',
        'CLUB': '동아리'
    };
    
    orgList.innerHTML = orgs.map(org => `
        <div class="border border-gray-200 rounded-xl p-4 hover:border-primary hover:bg-primary-50 transition-all">
            <div class="flex items-start justify-between gap-4">
                <div class="flex-1">
                    <div class="flex items-center gap-2 mb-1">
                        <span class="px-2 py-1 bg-primary-100 text-primary text-xs font-bold rounded">${orgTypeLabels[org.org_type] || org.org_type}</span>
                        ${org.term_number ? `<span class="text-xs text-gray-500">${org.term_number}기</span>` : ''}
                    </div>
                    <h3 class="font-bold text-gray-900">${org.org_name}</h3>
                    <p class="text-sm text-gray-600">${org.school_name}</p>
                </div>
                <button 
                    onclick="applyToOrganization('${org.id}', '${org.org_name}')"
                    class="px-4 py-2 bg-primary text-white font-medium rounded-lg hover:bg-primary-dark transition-all text-sm whitespace-nowrap">
                    가입 신청
                </button>
            </div>
        </div>
    `).join('');
}

async function applyToOrganization(orgId, orgName) {
    if (!confirm(`"${orgName}"에 가입 신청하시겠습니까?`)) {
        return;
    }
    
    showLoading(true);
    
    try {
        // 이미 신청했는지 확인
        const { data: existing, error: checkError } = await window.supabaseClient
            .from('org_memberships')
            .select('*')
            .eq('org_id', orgId)
            .eq('user_id', currentUser.id)
            .maybeSingle();
        
        if (checkError) throw checkError;
        
        if (existing) {
            if (existing.status === 'APPROVED') {
                alert('이미 승인된 멤버입니다');
                window.location.href = 'demo.html';
                return;
            } else if (existing.status === 'PENDING') {
                alert('이미 가입 신청한 조직입니다\n승인을 기다려주세요');
                return;
            } else if (existing.status === 'REJECTED') {
                alert('가입이 거절된 조직입니다\n관리자에게 문의하세요');
                return;
            }
        }
        
        // 가입 신청 (PENDING 상태로, 임원으로 신청)
        const { data: membership, error: membershipError } = await window.supabaseClient
            .from('org_memberships')
            .insert({
                org_id: orgId,
                user_id: currentUser.id,
                role: 'ADMIN',  // 임원(일반 사용자)으로 가입
                status: 'PENDING'
            })
            .select()
            .single();
        
        if (membershipError) throw membershipError;
        
        console.log('✅ 가입 신청 완료:', membership);
        
        alert(`✅ "${orgName}"에 가입 신청이 완료되었습니다!\n\n관리자의 승인을 기다려주세요.`);
        
        // 승인 대기 페이지로 이동
        window.location.href = 'pending.html';
        
    } catch (error) {
        console.error('❌ 가입 신청 실패:', error);
        alert('가입 신청에 실패했습니다: ' + error.message);
    } finally {
        showLoading(false);
    }
}

// ==================== 유틸리티 ====================

function showStep(stepId) {
    // 모든 step 숨기기
    document.querySelectorAll('[id^="step-"]').forEach(step => {
        step.classList.add('hidden');
    });
    
    // 선택한 step만 표시
    document.getElementById(stepId).classList.remove('hidden');
}

function showLoading(show) {
    const overlay = document.getElementById('loading-overlay');
    if (show) {
        overlay.classList.remove('hidden');
    } else {
        overlay.classList.add('hidden');
    }
}

// 전역 함수로 노출
window.showCreateOrgForm = showCreateOrgForm;
window.showJoinOrgForm = showJoinOrgForm;
window.backToOrgSelection = backToOrgSelection;
window.searchOrganizations = searchOrganizations;
window.applyToOrganization = applyToOrganization;
