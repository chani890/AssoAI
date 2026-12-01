// ==================== MAIN ENTRY POINT & ORCHESTRATION ====================

// ==================== 🔒 AUTH: 세션 체크 ====================

/**
 * 🆕 온보딩 상태 확인
 * - 프로필(이름)이 없으면 온보딩 필요
 * - 조직이 없으면 온보딩 필요
 */
async function checkOnboardingStatus(user) {
    try {
        console.log('🔍 [온보딩 체크] 시작... 사용자:', user.email);
        
        // 1. 프로필 확인
        const { data: profile, error: profileError } = await supabaseClient
            .from('profiles')
            .select('display_name, is_platform_admin')
            .eq('user_id', user.id)
            .maybeSingle();
        
        console.log('📋 [온보딩 체크] 프로필 조회 결과:', { profile, profileError });
        
        if (profileError) {
            console.error('❌ [온보딩 체크] 프로필 조회 실패:', profileError);
            return true; // 오류 시 온보딩으로
        }
        
        if (!profile || !profile.display_name) {
            console.log('⚠️ [온보딩 체크] 프로필 없음 → 온보딩 필요');
            return true;
        }
        
        IS_PLATFORM_ADMIN = !!profile.is_platform_admin; // ✅ 수정
        try { // ✅ 수정
            localStorage.setItem(`profile_${user.id}`, JSON.stringify({ // ✅ 수정
                display_name: profile.display_name, // ✅ 수정
                is_platform_admin: !!profile.is_platform_admin, // ✅ 수정
                timestamp: Date.now() // ✅ 수정
            })); // ✅ 수정
        } catch (cacheError) { // ✅ 수정
            console.warn('프로필 캐시 저장 실패:', cacheError); // ✅ 수정
        } // ✅ 수정
        
        console.log('✅ [온보딩 체크] 프로필 있음:', profile.display_name);
        
        if (profile.is_platform_admin) {
            console.log('✅ [온보딩 체크] 플랫폼 관리자 → 조직 없이 메인 진입');
            return false; // ✅ 수정
        }
        
        // 2. 조직 멤버십 확인 (모든 상태)
        const { data: allMemberships, error: membershipError } = await supabaseClient
            .from('org_memberships')
            .select('*')
            .eq('user_id', user.id);
        
        console.log('🏢 [온보딩 체크] 멤버십 조회 결과:', { allMemberships, membershipError });
        
        if (membershipError) {
            console.error('❌ [온보딩 체크] 멤버십 조회 실패:', membershipError);
            return true; // 오류 시 온보딩으로
        }
        
        // PENDING 상태 체크
        const pending = allMemberships?.find(m => m.status === 'PENDING');
        if (pending) {
            console.log('⏳ [온보딩 체크] PENDING 상태 → pending.html로 이동');
            window.location.href = 'pending.html';
            return true; // 리디렉션 필요
        }
        
        // APPROVED 멤버십 확인
        const approved = allMemberships?.filter(m => m.status === 'APPROVED');
        
        if (!approved || approved.length === 0) {
            const { data: pendingOrgRequests, error: requestError } = await supabaseClient
                .from('org_creation_requests')
                .select('id')
                .eq('requester_user_id', user.id)
                .eq('status', 'PENDING')
                .limit(1);
            
            if (!requestError && pendingOrgRequests && pendingOrgRequests.length > 0) {
                console.log('⏳ [온보딩 체크] 학생회 생성 요청 승인 대기 → pending.html로 이동');
                window.location.href = 'pending.html';
                return true;
            }
            
            console.log('⚠️ [온보딩 체크] 승인된 조직 없음 → 온보딩 필요');
            return true;
        }
        
        console.log(`✅ [온보딩 체크] 완료! 프로필="${profile.display_name}", 조직=${approved.length}개`);
        return false;
        
    } catch (error) {
        console.error('❌ [온보딩 체크] 예외 발생:', error);
        return true; // 오류 시 안전하게 온보딩으로
    }
}

/**
 * 세션 확인: 로그인되어 있지 않으면 auth.html로 리다이렉트
 */
/**
 * 🚀 세션 확인 (profiles DB 조회 제거, 캐시 우선 렌더)
 */
async function checkSession() {
    try {
        startPerfMeasure('checkSession');
        
        if (!supabaseClient) {
            console.error('❌ Supabase 클라이언트가 초기화되지 않았습니다');
            window.location.href = 'auth.html';
            return false;
        }
        
        startPerfMeasure('getSession');
        const { data: { session }, error } = await supabaseClient.auth.getSession();
        const getSessionTime = endPerfMeasure('getSession');
        logPerf('AUTH', 'getSession', getSessionTime);
        
        if (error) {
            console.error('세션 확인 실패:', error);
            window.location.href = 'auth.html';
            return false;
        }
        
        if (!session) {
            console.log('❌ 로그인되어 있지 않음, auth.html로 이동');
            window.location.href = 'auth.html';
            return false;
        }
        
        console.log('✅ 로그인 확인:', session.user.email);
        window.CURRENT_USER_ID = session.user.id; // ✅ 수정
        
        // 🆕 [0단계] 온보딩 체크: 프로필 & 조직 확인
        const needsOnboarding = await checkOnboardingStatus(session.user);
        if (needsOnboarding) {
            console.log('⚠️ 온보딩 필요, onboarding.html로 이동');
            window.location.href = 'onboarding.html';
            return false;
        }
        
        // 🎨 [1단계] 즉시 UI 렌더링 (캐시/placeholder, DB 기다리지 않음)
        startPerfMeasure('uiFirstPaint');
        displayUserFromCache(session.user);
        const uiTime = endPerfMeasure('uiFirstPaint');
        logPerf('UI', '🎨 First Paint', uiTime);
        
        // 🔄 [2단계] 백그라운드 갱신 (non-blocking, await 절대 금지)
        loadProfileInBackground(session.user);
        window._orgDataLoadPromise = loadOrganizationDataInBackground(session.user); // ✅ 수정
        
        console.log('👤 세션 확인 완료 (DB는 백그라운드 로딩 중)');
        
        const totalSessionTime = endPerfMeasure('checkSession');
        logPerf('TOTAL', '세션 체크 완료 (UI 준비)', totalSessionTime);
        
        return true;
        
    } catch (err) {
        console.error('세션 체크 오류:', err);
        window.location.href = 'auth.html';
        return false;
    }
}

/**
 * 🎨 캐시에서 사용자 정보 즉시 표시 (UI First Paint)
 * - 어떤 DB 호출도 await 하지 않음
 * - 캐시 있으면 즉시 표시, 없으면 placeholder
 */
function displayUserFromCache(user) {
    // 1. 로컬 캐시에서 프로필 확인
    const cachedProfile = localStorage.getItem(`profile_${user.id}`);
    if (cachedProfile) {
        try {
            const cached = JSON.parse(cachedProfile);
            const cacheAge = Date.now() - cached.timestamp;
            
            if (cacheAge < 86400000) { // 24시간 이내
                IS_PLATFORM_ADMIN = !!cached.is_platform_admin; // ✅ 수정
                console.log(`⚡ 캐시에서 즉시 표시: ${cached.display_name} (${Math.round(cacheAge / 1000)}초 전)`);
                displayUserName(cached.display_name);
                applyPlatformAdminViewMode(); // ✅ 수정
                
                // 조직 정보도 캐시에서 표시
                displayOrgFromCache(user);
                return;
            }
        } catch (e) {
            console.warn('캐시 파싱 실패:', e);
        }
    }
    
    // 2. 캐시 없으면 fallback (즉시 표시)
    const fallbackName = user.user_metadata?.username 
        || user.user_metadata?.display_name 
        || user.email.split('@')[0];
    
    console.log(`⚡ Placeholder 표시: ${fallbackName}`);
    displayUserName(fallbackName);
    applyPlatformAdminViewMode(); // ✅ 수정
    
    // 조직도 placeholder
    displayNoOrg();
}

function applyPlatformAdminViewMode() { // ✅ 수정
    const isPlatformMode = typeof window.isPlatformOnlyMode === 'function' && window.isPlatformOnlyMode(); // ✅ 수정
    if (!isPlatformMode) return; // ✅ 수정
    
    if (!['platform-admin', 'platform-requests', 'platform-orgs', 'team-chat', 'mypage'].includes(activeTab)) { // ✅ 수정
        activeTab = 'platform-admin'; // ✅ 수정
    } // ✅ 수정
    
    displayNoOrg(); // ✅ 수정
} // ✅ 수정

/**
 * 🚀 캐시에서 조직 정보 즉시 표시
 */
function displayOrgFromCache(user) {
    const cachedOrg = localStorage.getItem(`org_${user.id}`);
    if (cachedOrg) {
        try {
            const cached = JSON.parse(cachedOrg);
            const cacheAge = Date.now() - cached.timestamp;
            
            if (cacheAge < 86400000 && cached.currentOrg) { // 24시간 이내
                console.log(`⚡ 조직 캐시에서 즉시 표시: ${cached.currentOrg.org_name}`);
                
                // 전역 변수에도 설정
                CURRENT_ORG = cached.currentOrg;
                MY_ROLE = cached.role;
                
                displayCurrentOrg(cached.currentOrg);
                return;
            }
        } catch (e) {
            console.warn('조직 캐시 파싱 실패:', e);
        }
    }
    
    // 캐시 없으면 placeholder
    displayNoOrg();
}

/**
 * 🔄 백그라운드에서 프로필 로드 (non-blocking)
 * - DB 조회는 이 함수 내부에서만 수행
 * - 완료 시 캐시 갱신 + UI 업데이트
 * - 실패해도 UI 유지 (로그만)
 * 
 * 📝 Note: profiles 테이블 RLS 정책
 * - 현재 중복 정책 존재 (profiles_all, profiles_select, select_own_profile 등)
 * - DB 쿼리 자체는 0.084ms로 빠름 (EXPLAIN ANALYZE 확인됨)
 * - 향후 RLS 정책 단일화 가능 (보안 영향 검토 후)
 * - 현재 성능 병목은 RLS가 아닌 compute cold start + 초기화 await 구조였음
 */
async function loadProfileInBackground(user) {
    console.log('🔄 백그라운드에서 프로필 로딩 시작...');
    startPerfMeasure('bgProfileLoad');
    
    try {
        // 🚀 캐시 재확인 (중복 조회 방지)
        const cachedProfile = localStorage.getItem(`profile_${user.id}`);
        if (cachedProfile && !window._profileRefreshing) {
            try {
                const cached = JSON.parse(cachedProfile);
                const cacheAge = Date.now() - cached.timestamp;
                
                // 캐시가 1시간 이내면 skip
                if (cacheAge < 3600000) {
                    console.log(`⚡ 프로필 갱신 스킵 (캐시 유효: ${Math.round(cacheAge / 1000)}초 전)`);
                    const bgTime = endPerfMeasure('bgProfileLoad');
                    logPerf('👤 Background', 'profiles (캐시)', bgTime);
                    return;
                }
            } catch (e) {
                console.warn('캐시 파싱 실패:', e);
            }
        }
        
        window._profileRefreshing = true;
        
        // 🔥 DB 조회 (필요한 컬럼만 select)
        startPerfMeasure('profileQuery');
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('user_id, display_name, updated_at, is_platform_admin')
            .eq('user_id', user.id)
            .single();
        
        const queryTime = endPerfMeasure('profileQuery');
        
        if (error) {
            console.warn('⚠️ 프로필 조회 실패 (UI는 유지):', error.message);
            window._profileRefreshing = false;
            
            const bgTime = endPerfMeasure('bgProfileLoad');
            logPerf('👤 Background', 'profiles (실패)', bgTime);
            return;
        }
        
        if (data && data.display_name) {
            console.log(`✅ 프로필 백그라운드 갱신: ${data.display_name} (DB 조회 ${queryTime}ms)`);
            
            // 캐시 갱신
            try {
                localStorage.setItem(`profile_${user.id}`, JSON.stringify({
                    display_name: data.display_name,
                    is_platform_admin: !!data.is_platform_admin,
                    timestamp: Date.now()
                }));
            } catch (e) {
                console.warn('캐시 저장 실패:', e);
            }
            
            IS_PLATFORM_ADMIN = !!data.is_platform_admin;
            
            // UI 업데이트
            displayUserName(data.display_name);
            applyPlatformAdminViewMode(); // ✅ 수정
            renderNavMenu();
            if (typeof renderMainContent === 'function') renderMainContent(); // ✅ 수정
        }
        
        window._profileRefreshing = false;
        
        const bgTime = endPerfMeasure('bgProfileLoad');
        logPerf('👤 Background', `profiles 조회 (${queryTime}ms)`, bgTime);
        
        console.log('✅ 백그라운드 프로필 로드 완료');
        
    } catch (e) {
        console.error('❌ 백그라운드 프로필 로드 실패:', e);
        window._profileRefreshing = false;
        
        const bgTime = endPerfMeasure('bgProfileLoad');
        logPerf('👤 Background', 'profiles (오류)', bgTime);
    }
}

/**
 * 🔄 백그라운드에서 조직 데이터 로드 (non-blocking)
 * - profiles와 동일하게 캐시 재확인 후 skip 가능
 */
async function loadOrganizationDataInBackground(user) {
    console.log('🔄 백그라운드에서 조직 데이터 로딩 시작...');
    startPerfMeasure('bgOrgLoad');
    
    try {
        // 🚀 캐시 재확인 (중복 조회 방지)
        const cachedOrg = localStorage.getItem(`org_${user.id}`);
        if (cachedOrg && !window._orgRefreshing) {
            try {
                const cached = JSON.parse(cachedOrg);
                const cacheAge = Date.now() - cached.timestamp;
                
                // 캐시가 1시간 이내면 skip
                if (cacheAge < 3600000) {
                    console.log(`⚡ 조직 갱신 스킵 (캐시 유효: ${Math.round(cacheAge / 1000)}초 전)`);
                    
                    // 전역 변수 설정 (혹시 모를 초기화 누락 방지)
                    MY_MEMBERSHIPS = cached.memberships || [];
                    MY_ORGANIZATIONS = cached.organizations || [];
                    CURRENT_ORG = cached.currentOrg || null;
                    MY_ROLE = cached.role || null;
                    CURRENT_ORG_ID = CURRENT_ORG?.id || null; // ✅ 수정
                    window.CURRENT_ORG_ID = CURRENT_ORG_ID; // ✅ 수정
                    
                    // ✅ current_org도 설정 (organization.js 호환)
                    if (CURRENT_ORG) {
                        localStorage.setItem('current_org', JSON.stringify(CURRENT_ORG));
                    }
                    
                    const bgTime = endPerfMeasure('bgOrgLoad');
                    logPerf('🏢 Background', '조직 (캐시)', bgTime);
                    
                    // 내비게이션 메뉴 갱신
                    renderNavMenu();
                    return;
                }
            } catch (e) {
                console.warn('조직 캐시 파싱 실패:', e);
            }
        }
        
        // 캐시 없거나 오래됨 → DB 조회
        const orgResult = await loadOrganizationData(user);
        
        const bgTime = endPerfMeasure('bgOrgLoad');
        logPerf('🏢 Background', '조직 데이터 조회', bgTime);
        
        // 🆕 승인 상태 확인
        if (!orgResult.hasApprovedOrg) {
            if (orgResult.hasPendingOrg) {
                // PENDING 상태 → 승인 대기 화면 표시
                showPendingApprovalScreen(orgResult.memberships);
                return;
            }
            // 조직 없음 → 정상 진행 (가입 신청 유도)
        }
        
        // 🆕 조직 정보 UI 표시
        if (CURRENT_ORG) {
            displayCurrentOrg(CURRENT_ORG);
        } else {
            displayNoOrg();
        }
        
        console.log('✅ 백그라운드 조직 데이터 로드 완료');
        
        // 🔥 내비게이션 메뉴 갱신 (조직 로드 후)
        renderNavMenu();
        
    } catch (err) {
        console.error('❌ 백그라운드 조직 데이터 로드 실패:', err);
        displayNoOrg();
        
        const bgTime = endPerfMeasure('bgOrgLoad');
        logPerf('🏢 Background', '조직 데이터 (실패)', bgTime);
    }
}

/**
 * 🆕 프로필 로드 및 표시
 */
async function loadAndDisplayProfile(user) {
    try {
        // 🚀 캐시에서 프로필 확인 (성능 최적화)
        const cachedProfile = localStorage.getItem(`profile_${user.id}`);
        if (cachedProfile && !window._profileRefreshing) {
            try {
                const cached = JSON.parse(cachedProfile);
                const cacheAge = Date.now() - cached.timestamp;
                
                // 캐시가 1시간 이내면 사용
                if (cacheAge < 3600000) {
                    console.log(`⚡ 캐시에서 프로필 즉시 로드: ${cached.display_name} (${Math.round(cacheAge / 1000)}초 전)`);
                    IS_PLATFORM_ADMIN = !!cached.is_platform_admin;
                    displayUserName(cached.display_name);
                    applyPlatformAdminViewMode(); // ✅ 수정
                    return { hasProfile: true, fromCache: true };
                }
            } catch (e) {
                console.warn('캐시 파싱 실패:', e);
            }
        }
        
        window._profileRefreshing = true;
        
        startPerfMeasure('profileQuery');
        console.log(`    🔍 [profiles] 조회 시작 - user_id: ${user.id}`);
        
        // profiles 테이블에서 display_name 조회
        const { data, error } = await supabaseClient
            .from('profiles')
            .select('display_name, is_platform_admin')
            .eq('user_id', user.id)
            .single();
        
        const queryTime = endPerfMeasure('profileQuery');
        logPerf('DB', 'profiles 쿼리', queryTime, { user_id: user.id });
        
        if (error) {
            console.error(`    ❌ [profiles] 에러 발생:`, error);
            console.error(`       - 코드: ${error.code}`);
            console.error(`       - 메시지: ${error.message}`);
            console.error(`       - 상세: ${JSON.stringify(error, null, 2)}`);
            
            // 🔥 테이블 없음 (PGRST205) 또는 데이터 없음 (PGRST116)
            if (error.code === 'PGRST116' || error.code === 'PGRST205' || error.message?.includes('relation "public.profiles" does not exist')) {
                console.log('📝 프로필 없음 또는 테이블 없음 (최초 로그인), 프로필 설정 모달 표시');
                
                // 🔥 프로필 설정 모달 표시
                showProfileSetupModalInDemo();
                
                // 기본 이름 임시 표시
                const fallbackName = user.user_metadata?.username 
                    || user.user_metadata?.display_name 
                    || user.email.split('@')[0];
                displayUserName(fallbackName);
                
                window._profileRefreshing = false;
                return { hasProfile: false };
            }
            
            console.warn('⚠️ 프로필 조회 실패, fallback 사용:', error);
            
            // Fallback: user_metadata 또는 이메일 사용
            const fallbackName = user.user_metadata?.username 
                || user.user_metadata?.display_name 
                || user.email.split('@')[0];
            
            displayUserName(fallbackName);
            window._profileRefreshing = false;
            return { hasProfile: false };
        }
        
        if (data && data.display_name) {
            console.log('✅ 프로필에서 표시 이름 가져옴:', data.display_name);
            
            // 🚀 캐시에 저장 (다음 로딩 속도 향상)
            try {
                localStorage.setItem(`profile_${user.id}`, JSON.stringify({
                    display_name: data.display_name,
                    is_platform_admin: !!data.is_platform_admin,
                    timestamp: Date.now()
                }));
                console.log('💾 프로필 캐시 저장 완료');
            } catch (e) {
                console.warn('캐시 저장 실패:', e);
            }
            
            IS_PLATFORM_ADMIN = !!data.is_platform_admin;
            displayUserName(data.display_name);
            applyPlatformAdminViewMode(); // ✅ 수정
            renderNavMenu();
            window._profileRefreshing = false;
            return { hasProfile: true };
        } else {
            // Fallback
            const fallbackName = user.user_metadata?.username 
                || user.email.split('@')[0];
            IS_PLATFORM_ADMIN = false;
            displayUserName(fallbackName);
            window._profileRefreshing = false;
            return { hasProfile: false };
        }
        
    } catch (err) {
        window._profileRefreshing = false;
        console.error('프로필 로드 실패:', err);
        
        // Fallback
        const fallbackName = user.user_metadata?.username 
            || user.email.split('@')[0];
        displayUserName(fallbackName);
        return { hasProfile: false };
    }
}

/**
 * 사용자 이름 UI 업데이트
 */
function displayUserName(name) {
    console.log('👤 displayUserName 호출:', name);
    
    // 1. 사이드바 이름 업데이트
    const userNameEl = document.getElementById('user-name');
    if (userNameEl) {
        userNameEl.textContent = name;
    }
    
    // 2. 프로필 이니셜 업데이트 (첫 글자)
    const userInitial = document.querySelector('.sidebar-profile-initial');
    if (userInitial && name) {
        userInitial.textContent = name.charAt(0);
    }
    
    // 3. 페이지 타이틀 업데이트 (항상 업데이트)
    const pageTitle = document.getElementById('page-title');
    if (pageTitle) {
        if (activeTab === 'home') {
            pageTitle.textContent = ''; // ✅ 수정
        }
    }
    
    // 채팅은 사용자 메시지가 있을 때부터 표시한다. // ✅ 수정
    
    console.log('✅ displayUserName 완료');
}

/**
 * 🔥 성능 개선: 조직 데이터 한 번에 로드 (중복 쿼리 제거)
 */
async function loadOrganizationData(user) {
    startPerfMeasure('loadOrganizationData');
    try {
        if (!supabaseClient) {
            return { hasApprovedOrg: false, hasPendingOrg: false };
        }
        
        // 🔥 user를 인자로 받아 getSession 중복 호출 방지 (12초 지연 해결)
        if (!user) {
            return { hasApprovedOrg: false, hasPendingOrg: false };
        }
        
        // 🚀 캐시에서 조직 데이터 확인
        const cachedOrg = localStorage.getItem(`org_${user.id}`);
        if (cachedOrg && !window._orgRefreshing) {
            try {
                const cached = JSON.parse(cachedOrg);
                const cacheAge = Date.now() - cached.timestamp;
                
                // 캐시가 1시간 이내면 사용
                if (cacheAge < 3600000) {
                    console.log(`⚡ 캐시에서 조직 데이터 즉시 로드 (${Math.round(cacheAge / 1000)}초 전)`);
                    
                    MY_MEMBERSHIPS = cached.memberships || [];
                    MY_ORGANIZATIONS = cached.organizations || [];
                    CURRENT_ORG = cached.currentOrg || null;
                    MY_ROLE = cached.role || null;
                    CURRENT_ORG_ID = CURRENT_ORG?.id || null; // ✅ 수정
                    window.CURRENT_ORG_ID = CURRENT_ORG_ID; // ✅ 수정
                    
                    // ✅ current_org도 설정 (organization.js 호환)
                    if (CURRENT_ORG) {
                        localStorage.setItem('current_org', JSON.stringify(CURRENT_ORG));
                    }
                    
                    // 현재 조직 표시
                    if (CURRENT_ORG) {
                        const orgNameElement = document.getElementById('org-name');
                        if (orgNameElement) {
                            orgNameElement.textContent = CURRENT_ORG.org_name;
                        }
                        console.log(`✅ 현재 조직 표시:`, CURRENT_ORG.org_name);
                    }
                    
                    return {
                        hasApprovedOrg: MY_MEMBERSHIPS.some(m => m.status === 'APPROVED'),
                        hasPendingOrg: MY_MEMBERSHIPS.some(m => m.status === 'PENDING'),
                        memberships: MY_MEMBERSHIPS,
                        fromCache: true
                    };
                }
            } catch (e) {
                console.warn('조직 캐시 파싱 실패:', e);
            }
        }
        
        window._orgRefreshing = true;
        
        // 🔥 한 번에 모든 멤버십 조회 (APPROVED + PENDING)
        console.log(`    🔍 [org_memberships] 조회 시작 - user_id: ${user.id}`);
        
        startPerfMeasure('membershipQuery');
        const { data: memberships, error } = await supabaseClient
            .from('org_memberships')
            .select('org_id, role, status')
            .eq('user_id', user.id);
        
        const membershipQueryTime = endPerfMeasure('membershipQuery');
        logPerf('DB', 'org_memberships 쿼리', membershipQueryTime, { 
            count: memberships?.length || 0,
            user_id: user.id
        });
        
        if (error) {
            console.error(`    ❌ [org_memberships] 에러 발생:`, error);
            console.error(`       - 코드: ${error.code}`);
            console.error(`       - 메시지: ${error.message}`);
            console.error(`       - 상세: ${JSON.stringify(error, null, 2)}`);
            
            // 🔥 테이블 없음 에러는 정상 처리 (조직 기능 미사용)
            if (error.code === 'PGRST205' || error.message?.includes('relation "public.org_memberships" does not exist')) {
                console.log('⚠️  org_memberships 테이블 없음 (조직 기능 미사용)');
                MY_MEMBERSHIPS = [];
                MY_ORGANIZATIONS = [];
                CURRENT_ORG = null;
                MY_ROLE = null;
                window._orgRefreshing = false;
                return { hasApprovedOrg: false, hasPendingOrg: false, memberships: [] };
            }
            
            // 🔥 기타 에러
            console.error('멤버십 조회 실패:', error);
            window._orgRefreshing = false;
            return { hasApprovedOrg: false, hasPendingOrg: false };
        }
        
        // 전역 변수에 저장
        MY_MEMBERSHIPS = memberships || [];
        
        const approvedMemberships = memberships.filter(m => m.status === 'APPROVED');
        const hasPendingOrg = memberships.some(m => m.status === 'PENDING');
        
        if (approvedMemberships.length === 0) {
            console.log(`📝 소속 조직 없음`);
            MY_ORGANIZATIONS = [];
            CURRENT_ORG = null;
            MY_ROLE = null;
            
            const totalTime = endPerfMeasure('loadOrganizationData');
            logPerf('DB', '조직 데이터 로드 완료 (조직 없음)', totalTime);
            
            return { 
                hasApprovedOrg: false, 
                hasPendingOrg, 
                memberships: MY_MEMBERSHIPS 
            };
        }
        
        // 🔥 APPROVED 조직 정보 조회 (한 번만)
        const orgIds = approvedMemberships.map(m => m.org_id);
        console.log(`    🔍 [orgs] 조회 시작 - org_ids: ${orgIds.join(', ')}`);
        
        startPerfMeasure('orgsQuery');
        const { data: orgs, error: orgsError } = await supabaseClient
            .from('orgs')
            .select('*')
            .in('id', orgIds);
        
        const orgsQueryTime = endPerfMeasure('orgsQuery');
        logPerf('DB', 'orgs 쿼리', orgsQueryTime, { 
            count: orgs?.length || 0,
            org_ids: orgIds
        });
        
        if (orgsError) {
            console.error(`    ❌ [orgs] 에러 발생:`, orgsError);
            console.error(`       - 코드: ${orgsError.code}`);
            console.error(`       - 메시지: ${orgsError.message}`);
            
            // 🔥 테이블 없음 에러는 정상 처리
            if (orgsError.code === 'PGRST205' || orgsError.message?.includes('relation "public.orgs" does not exist')) {
                console.log('⚠️  orgs 테이블 없음 (조직 기능 미사용)');
                MY_ORGANIZATIONS = [];
                CURRENT_ORG = null;
                MY_ROLE = null;
                window._orgRefreshing = false;
                return { hasApprovedOrg: false, hasPendingOrg, memberships: MY_MEMBERSHIPS };
            }
            
            // 🔥 기타 에러
            console.error('조직 조회 실패:', orgsError);
            window._orgRefreshing = false;
            return { 
                hasApprovedOrg: false, 
                hasPendingOrg, 
                memberships: MY_MEMBERSHIPS 
            };
        }
        
        // 조직 + 멤버십 정보 결합
        const orgsWithRole = orgs.map(org => {
            const membership = approvedMemberships.find(m => m.org_id === org.id);
            return {
                ...org,
                my_role: membership?.role,
                my_status: membership?.status
            };
        });
        
        // 전역 변수에 저장
        MY_ORGANIZATIONS = orgsWithRole;
        CURRENT_ORG = orgsWithRole[0] || null;
        MY_ROLE = CURRENT_ORG?.my_role || null;
        CURRENT_ORG_ID = CURRENT_ORG?.id || null; // ✅ 수정
        window.CURRENT_ORG_ID = CURRENT_ORG_ID; // ✅ 수정
        
        // 🚀 캐시에 저장
        try {
            const orgCache = {
                memberships: MY_MEMBERSHIPS,
                organizations: MY_ORGANIZATIONS,
                currentOrg: CURRENT_ORG,
                role: MY_ROLE,
                timestamp: Date.now()
            };
            
            // user별 캐시
            localStorage.setItem(`org_${user.id}`, JSON.stringify(orgCache));
            
            // ✅ current_org도 저장 (organization.js 호환)
            if (CURRENT_ORG) {
                localStorage.setItem('current_org', JSON.stringify(CURRENT_ORG));
            }
            
            console.log('💾 조직 데이터 캐시 저장 완료');
        } catch (e) {
            console.warn('조직 캐시 저장 실패:', e);
        }
        
        const totalTime = endPerfMeasure('loadOrganizationData');
        logPerf('DB', '조직 데이터 로드 완료', totalTime, { count: orgsWithRole.length });
        
        window._orgRefreshing = false;
        
        return { 
            hasApprovedOrg: true, 
            hasPendingOrg, 
            memberships: MY_MEMBERSHIPS 
        };
        
    } catch (err) {
        window._orgRefreshing = false;
        console.error('❌ 조직 데이터 로드 실패:', err);
        MY_ORGANIZATIONS = [];
        CURRENT_ORG = null;
        MY_ROLE = null;
        CURRENT_ORG_ID = null; // ✅ 수정
        window.CURRENT_ORG_ID = null; // ✅ 수정
        return { hasApprovedOrg: false, hasPendingOrg: false };
    } finally {
        window._orgRefreshing = false;
    }
}

/**
 * 현재 조직 UI 업데이트
 */
function displayCurrentOrg(org) {
    const orgNameEl = document.getElementById('current-org-name');
    const orgSchoolEl = document.getElementById('current-org-school');
    const userRoleEl = document.getElementById('user-role');
    
    if (orgNameEl) {
        orgNameEl.textContent = org.org_name;
    }
    
    if (orgSchoolEl) {
        orgSchoolEl.textContent = org.school_name;
    }
    
    if (userRoleEl) {
        const roleMap = {
            'OWNER': '조직장',
            'ADMIN': '관리자',
            'MEMBER': '멤버'
        };
        userRoleEl.textContent = roleMap[org.my_role] || '멤버';
    }
    
    console.log('✅ 현재 조직 표시:', org.org_name);
}

/**
 * 조직 없음 표시
 */
function displayNoOrg() {
    const orgNameEl = document.getElementById('current-org-name');
    const orgSchoolEl = document.getElementById('current-org-school');
    const userRoleEl = document.getElementById('user-role');
    const createBtn = document.getElementById('sidebar-create-org-btn'); // ✅ 수정
    const joinBtn = document.getElementById('sidebar-join-org-btn'); // ✅ 수정
    const orgLabelEl = document.getElementById('current-org-label'); // ✅ 수정
    const isPlatformMode = typeof window.isPlatformOnlyMode === 'function' && window.isPlatformOnlyMode(); // ✅ 수정
    
    if (orgNameEl) {
        orgNameEl.textContent = isPlatformMode ? '플랫폼 관리자' : '조직 없음'; // ✅ 수정
    }
    
    if (orgSchoolEl) {
        orgSchoolEl.textContent = isPlatformMode ? '플랫폼 운영 권한' : '학생회를 만들어보세요'; // ✅ 수정
    }
    
    if (userRoleEl) {
        userRoleEl.textContent = isPlatformMode ? '관리자' : '-'; // ✅ 수정
    }
    
    if (orgLabelEl) {
        orgLabelEl.textContent = isPlatformMode ? '현재 권한' : '현재 조직'; // ✅ 수정
    }
    
    if (createBtn) {
        createBtn.classList.toggle('hidden', isPlatformMode); // ✅ 수정
    }
    
    if (joinBtn) {
        joinBtn.classList.toggle('hidden', isPlatformMode); // ✅ 수정
    }
}

/**
 * 🆕 승인 대기 화면 표시
 */
function showPendingApprovalScreen(memberships) {
    const screen = document.getElementById('pending-approval-screen');
    const pendingOrgNameEl = document.getElementById('pending-org-name');
    
    if (!screen) return;
    
    // PENDING 멤버십 찾기
    const pendingMembership = memberships.find(m => m.status === 'PENDING');
    
    if (pendingMembership && pendingOrgNameEl) {
        // 조직 정보 조회 (캐시된 정보 사용 또는 재조회)
        getOrganizationById(pendingMembership.org_id)
            .then(org => {
                if (org) {
                    pendingOrgNameEl.textContent = `${org.school_name} - ${org.org_name}`;
                }
            })
            .catch(err => {
                console.error('조직 정보 조회 실패:', err);
                pendingOrgNameEl.textContent = '가입 신청한 조직';
            });
    }
    
    screen.classList.remove('hidden');
    console.log('⏳ 승인 대기 화면 표시');
}

/**
 * 🆕 조직 검색 모달 표시
 */
function showJoinOrgModal() {
    const modal = document.getElementById('join-org-modal');
    if (modal) {
        modal.classList.remove('hidden');
        document.getElementById('org-search-input')?.focus();
        
        // 검색 결과 초기화
        const results = document.getElementById('org-search-results');
        if (results) {
            results.classList.add('hidden');
            results.innerHTML = '';
        }
    }
}

/**
 * 🆕 조직 검색 모달 숨김
 */
function hideJoinOrgModal() {
    const modal = document.getElementById('join-org-modal');
    if (modal) {
        modal.classList.add('hidden');
    }
}

/**
 * 🆕 조직 검색 처리
 */
async function handleSearchOrgs() {
    const searchInput = document.getElementById('org-search-input');
    const searchText = searchInput?.value.trim();
    
    if (!searchText || searchText.length < 2) {
        showJoinOrgMessage('검색어는 2자 이상 입력해주세요', 'error');
        return;
    }
    
    try {
        const orgs = await searchOrganizations(searchText);
        
        const resultsContainer = document.getElementById('org-search-results');
        
        if (orgs.length === 0) {
            showJoinOrgMessage('검색 결과가 없습니다', 'error');
            resultsContainer.classList.add('hidden');
            return;
        }
        
        // 검색 결과 렌더링
        resultsContainer.innerHTML = orgs.map(org => `
            <div class="p-4 border border-gray-200 rounded-xl hover:border-primary hover:bg-primary-50 transition cursor-pointer"
                 onclick="handleApplyToOrg('${org.id}', '${org.org_name}')">
                <div class="flex items-center justify-between">
                    <div>
                        <p class="font-bold text-gray-900">${escapeHtml(org.org_name)}</p>
                        <p class="text-sm text-gray-600">${escapeHtml(org.school_name)}</p>
                        <p class="text-xs text-gray-500 mt-1">${ORG_TYPES[org.org_type] || org.org_type}${org.term_number ? ` · ${org.term_number}기` : ''}</p>
                    </div>
                    <button class="px-4 py-2 bg-primary text-white text-sm font-semibold rounded-lg hover:opacity-90">
                        신청
                    </button>
                </div>
            </div>
        `).join('');
        
        resultsContainer.classList.remove('hidden');
        
    } catch (error) {
        console.error('조직 검색 실패:', error);
        showJoinOrgMessage('조직 검색에 실패했습니다', 'error');
    }
}

/**
 * 🆕 조직 가입 신청 처리
 */
async function handleApplyToOrg(orgId, orgName) {
    if (!confirm(`"${orgName}"에 가입 신청하시겠습니까?`)) {
        return;
    }
    
    try {
        await applyToOrganization(orgId);
        
        showJoinOrgMessage('가입 신청이 완료되었습니다. 페이지를 새로고침합니다...', 'success');
        
        setTimeout(() => {
            window.location.reload();
        }, 1500);
        
    } catch (error) {
        console.error('가입 신청 실패:', error);
        showJoinOrgMessage(error.message || '가입 신청에 실패했습니다', 'error');
    }
}

/**
 * 🆕 조직 가입 메시지 표시
 */
function showJoinOrgMessage(text, type = 'error') {
    const messageEl = document.getElementById('join-org-message');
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
 * 🆕 demo.html에서 프로필 설정 모달 표시
 */
function showProfileSetupModalInDemo() {
    const modal = document.getElementById('profile-setup-modal');
    if (modal) {
        modal.classList.remove('hidden');
        document.getElementById('profile-display-name')?.focus();
    }
}

/**
 * 🆕 demo.html에서 프로필 설정 모달 숨김
 */
function hideProfileSetupModalInDemo() {
    const modal = document.getElementById('profile-setup-modal');
    if (modal) {
        modal.classList.add('hidden');
    }
}

/**
 * 🆕 demo.html에서 프로필 설정 처리
 */
async function handleProfileSetupInDemo(e) {
    e.preventDefault();
    
    const displayName = document.getElementById('profile-display-name')?.value.trim();
    const messageEl = document.getElementById('profile-setup-message');
    const btn = e.target.querySelector('button[type="submit"]');
    
    if (!displayName || displayName.length < 2) {
        if (messageEl) {
            messageEl.textContent = '표시 이름은 2자 이상이어야 합니다';
            messageEl.className = 'mb-4 p-4 rounded-xl text-sm font-medium bg-red-50 text-red-700 border border-red-200';
            messageEl.classList.remove('hidden');
        }
        return;
    }
    
    if (btn) {
        btn.disabled = true;
        btn.textContent = '저장 중...';
    }
    
    try {
        // 프로필 생성
        await createProfile(displayName);
        
        if (messageEl) {
            messageEl.textContent = '프로필이 생성되었습니다!';
            messageEl.className = 'mb-4 p-4 rounded-xl text-sm font-medium bg-green-50 text-green-700 border border-green-200';
            messageEl.classList.remove('hidden');
        }
        
        // UI 업데이트
        displayUserName(displayName);
        
        // 모달 닫기
        setTimeout(() => {
            hideProfileSetupModalInDemo();
        }, 1000);
        
    } catch (error) {
        console.error('프로필 생성 실패:', error);
        
        if (messageEl) {
            messageEl.textContent = error.message || '프로필 생성에 실패했습니다';
            messageEl.className = 'mb-4 p-4 rounded-xl text-sm font-medium bg-red-50 text-red-700 border border-red-200';
            messageEl.classList.remove('hidden');
        }
        
        if (btn) {
            btn.disabled = false;
            btn.textContent = '시작하기';
        }
    }
}

// 🆕 전역 노출
window.showJoinOrgModal = showJoinOrgModal;
window.hideJoinOrgModal = hideJoinOrgModal;
window.handleSearchOrgs = handleSearchOrgs;
window.handleApplyToOrg = handleApplyToOrg;

/**
 * ✅ 수정: Google OAuth로 만들어진 기존 계정에 모바일 이메일 로그인용 비밀번호를 추가/변경
 */
async function showMobilePasswordModal() { // ✅ 수정
    const modal = document.getElementById('mobile-password-modal'); // ✅ 수정
    const emailInput = document.getElementById('mobile-password-email'); // ✅ 수정
    const passwordInput = document.getElementById('mobile-password-new'); // ✅ 수정
    const confirmInput = document.getElementById('mobile-password-confirm'); // ✅ 수정
    const messageEl = document.getElementById('mobile-password-message'); // ✅ 수정
    if (!modal) return; // ✅ 수정
    
    try { // ✅ 수정
        const { data: { user }, error } = await supabaseClient.auth.getUser(); // ✅ 수정
        if (error) throw error; // ✅ 수정
        if (!user?.email) throw new Error('로그인된 사용자 이메일을 찾지 못했습니다.'); // ✅ 수정
        
        if (emailInput) emailInput.value = user.email; // ✅ 수정
        if (passwordInput) passwordInput.value = ''; // ✅ 수정
        if (confirmInput) confirmInput.value = ''; // ✅ 수정
        if (messageEl) messageEl.classList.add('hidden'); // ✅ 수정
        
        modal.classList.remove('hidden'); // ✅ 수정
        setTimeout(() => passwordInput?.focus(), 50); // ✅ 수정
    } catch (error) { // ✅ 수정
        console.error('모바일 비밀번호 설정 모달 표시 실패:', error); // ✅ 수정
        alert(error.message || '로그인 상태를 확인하지 못했습니다. 다시 로그인해주세요.'); // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

function hideMobilePasswordModal() { // ✅ 수정
    const modal = document.getElementById('mobile-password-modal'); // ✅ 수정
    if (modal) modal.classList.add('hidden'); // ✅ 수정
} // ✅ 수정

async function handleMobilePasswordSetup(e) { // ✅ 수정
    e.preventDefault(); // ✅ 수정
    
    const passwordInput = document.getElementById('mobile-password-new'); // ✅ 수정
    const confirmInput = document.getElementById('mobile-password-confirm'); // ✅ 수정
    const messageEl = document.getElementById('mobile-password-message'); // ✅ 수정
    const btn = e.target.querySelector('button[type="submit"]'); // ✅ 수정
    const newPassword = passwordInput?.value || ''; // ✅ 수정
    const confirmPassword = confirmInput?.value || ''; // ✅ 수정
    
    if (newPassword.length < 8) { // ✅ 수정
        if (messageEl) { // ✅ 수정
            messageEl.textContent = '비밀번호는 8자 이상이어야 합니다.'; // ✅ 수정
            messageEl.className = 'mb-4 p-4 rounded-xl text-sm font-medium bg-red-50 text-red-700 border border-red-200'; // ✅ 수정
            messageEl.classList.remove('hidden'); // ✅ 수정
        } // ✅ 수정
        return; // ✅ 수정
    } // ✅ 수정
    
    if (newPassword !== confirmPassword) { // ✅ 수정
        if (messageEl) { // ✅ 수정
            messageEl.textContent = '비밀번호가 일치하지 않습니다.'; // ✅ 수정
            messageEl.className = 'mb-4 p-4 rounded-xl text-sm font-medium bg-red-50 text-red-700 border border-red-200'; // ✅ 수정
            messageEl.classList.remove('hidden'); // ✅ 수정
        } // ✅ 수정
        return; // ✅ 수정
    } // ✅ 수정
    
    try { // ✅ 수정
        if (btn) { // ✅ 수정
            btn.disabled = true; // ✅ 수정
            btn.textContent = '저장 중...'; // ✅ 수정
        } // ✅ 수정
        
        const { error } = await supabaseClient.auth.updateUser({ // ✅ 수정
            password: newPassword // ✅ 수정
        }); // ✅ 수정
        if (error) throw error; // ✅ 수정
        
        if (messageEl) { // ✅ 수정
            messageEl.textContent = '저장되었습니다. 이제 모바일 앱에서 이 이메일과 비밀번호로 로그인할 수 있습니다.'; // ✅ 수정
            messageEl.className = 'mb-4 p-4 rounded-xl text-sm font-medium bg-green-50 text-green-700 border border-green-200'; // ✅ 수정
            messageEl.classList.remove('hidden'); // ✅ 수정
        } // ✅ 수정
        if (passwordInput) passwordInput.value = ''; // ✅ 수정
        if (confirmInput) confirmInput.value = ''; // ✅ 수정
    } catch (error) { // ✅ 수정
        console.error('모바일 비밀번호 설정 실패:', error); // ✅ 수정
        if (messageEl) { // ✅ 수정
            messageEl.textContent = error.message || '비밀번호 저장에 실패했습니다.'; // ✅ 수정
            messageEl.className = 'mb-4 p-4 rounded-xl text-sm font-medium bg-red-50 text-red-700 border border-red-200'; // ✅ 수정
            messageEl.classList.remove('hidden'); // ✅ 수정
        } // ✅ 수정
    } finally { // ✅ 수정
        if (btn) { // ✅ 수정
            btn.disabled = false; // ✅ 수정
            btn.textContent = '저장하기'; // ✅ 수정
        } // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

window.showMobilePasswordModal = showMobilePasswordModal; // ✅ 수정
window.hideMobilePasswordModal = hideMobilePasswordModal; // ✅ 수정

/**
 * 로그아웃 처리
 */
async function handleLogout() {
    if (!confirm('로그아웃 하시겠습니까?')) {
        return;
    }
    
    try {
        // 세션 확인
        const { data: { session } } = await supabaseClient.auth.getSession();
        
        if (session) {
            // 세션이 있으면 정상 로그아웃
            const { error } = await supabaseClient.auth.signOut();
            
            if (error && error.message !== 'Auth session missing') {
                console.error('로그아웃 실패:', error);
                // 에러가 발생해도 진행 (세션 만료일 수 있음)
            }
        } else {
            console.log('⚠️ 세션 없음 → 로컬 정리만 진행');
        }
        
        console.log('✅ 로그아웃 처리 완료');
        
        // 로컬 캐시 완전 정리
        localStorage.clear();
        sessionStorage.clear();
        
        // auth.html로 이동
        window.location.href = 'auth.html';
        
    } catch (err) {
        console.error('로그아웃 오류:', err);
        
        // 에러가 발생해도 로컬 정리 후 이동
        localStorage.removeItem('current_org');
        localStorage.removeItem('my_role');
        window.location.href = 'auth.html';
    }
}

/**
 * 인증 상태 변화 감지
 */
function setupAuthStateListener() {
    if (!supabaseClient) return;
    
    supabaseClient.auth.onAuthStateChange((event, session) => {
        console.log('Auth 상태 변화:', event, session ? session.user.email : 'no session');
        
        if (event === 'SIGNED_OUT') {
            window.location.href = 'auth.html';
        }
    });
}

// ==================== 🔒 END AUTH ====================

async function renderMainContent() {
    const isPlatformMode = typeof window.isPlatformOnlyMode === 'function' && window.isPlatformOnlyMode(); // ✅ 수정
    if (activeTab === 'meeting') activeTab = 'events'; // ✅ 수정
    if (activeTab === 'projects') activeTab = 'home'; // ✅ 수정
    if (isPlatformMode && !['platform-admin', 'platform-requests', 'platform-orgs', 'team-chat', 'mypage'].includes(activeTab)) { // ✅ 수정
        activeTab = 'platform-admin'; // ✅ 수정
    } // ✅ 수정
    updateRightAiSidebarVisibility(); // ✅ 수정
    if (typeof renderMobileBottomNav === "function") renderMobileBottomNav(); // ✅ 수정
    
    const views = {
        home: renderHomeView,
        'ai-assistant': renderAIAssistantView, // ✅ 수정
        'team-chat': renderTeamChatView, // ✅ 수정
        inbox: renderInboxView,
        events: renderEventsView,
        budget: renderBudgetView,
        calendar: renderCalendar,
    }; // ✅ 수정
    
    const contentEl = document.getElementById('main-content');
    if (!contentEl) return;
    if (typeof renderRightPanelMode === 'function') renderRightPanelMode(); // ✅ 수정

    // approval, members, org-info, budget, mypage, org-settings는 async이므로 별도 처리
    if (activeTab === 'approval') {
        contentEl.innerHTML = '<div class="text-center py-20"><div class="text-6xl mb-4">⏳</div><p class="text-gray-600">로딩 중...</p></div>';
        const html = await renderApprovalManagement();
        contentEl.innerHTML = html;
    } else if (activeTab === 'members') {
        contentEl.innerHTML = '<div class="text-center py-20"><div class="text-6xl mb-4">⏳</div><p class="text-gray-600">로딩 중...</p></div>';
        const html = await renderMembersManagement();
        contentEl.innerHTML = html;
    } else if (activeTab === 'org-info') {
        if (MY_ROLE === 'OWNER') {
            activeTab = 'members';
            renderNavMenu();
            updatePageTitle();
            const html = await renderMembersManagement();
            contentEl.innerHTML = html;
            return;
        }
        contentEl.innerHTML = '<div class="text-center py-20"><div class="text-6xl mb-4">⏳</div><p class="text-gray-600">로딩 중...</p></div>';
        const html = await renderOrganizationInfo();
        contentEl.innerHTML = html;
    } else if (activeTab === 'mypage') {
        // 🆕 마이페이지
        contentEl.innerHTML = '<div class="text-center py-20"><div class="text-6xl mb-4">👤</div><p class="text-gray-600">프로필 로딩 중...</p></div>';
        const html = await renderMyPage();
        contentEl.innerHTML = html;
    } else if (activeTab === 'org-settings') {
        // 🆕 조직 설정 (OWNER/ADMIN 전용)
        contentEl.innerHTML = '<div class="text-center py-20"><div class="text-6xl mb-4">⚙️</div><p class="text-gray-600">조직 설정 로딩 중...</p></div>';
        const html = await renderOrgSettings();
        contentEl.innerHTML = html;
    } else if (['platform-admin', 'platform-requests', 'platform-orgs'].includes(activeTab)) {
        contentEl.innerHTML = '<div class="text-center py-20"><div class="text-6xl mb-4">🛡️</div><p class="text-gray-600">관리자 화면 로딩 중...</p></div>';
        const html = await renderPlatformAdmin();
        contentEl.innerHTML = html;
    } else if (activeTab === 'budget') {
        // 🆕 예산 탭: Supabase에서 데이터 로드 후 렌더링
        contentEl.innerHTML = '<div class="text-center py-20"><div class="text-6xl mb-4">💰</div><p class="text-gray-600">예산 데이터 로딩 중...</p></div>';
        
        // 데이터 로드 (BUDGET_TXNS가 비어있거나 캐시가 오래된 경우)
        if (typeof window.loadBudgetFromSupabase === 'function') {
            await window.loadBudgetFromSupabase();
        }
        
        // 렌더링
        contentEl.innerHTML = renderBudgetView();
        contentEl.classList.add('fade-in');
    } else {
        contentEl.innerHTML = views[activeTab]();
    }
    
    // Update header title
    updatePageTitle();
    
    const contextLabel = document.getElementById('context-label');
    if (contextLabel) {
        contextLabel.textContent = `Context: ${activeTab.toUpperCase()} View`;
    }
    
    // Handle tab-specific initializations
    if (activeTab === 'inbox') {
        setTimeout(updateEventSelector, 0);
        // 총 파일 수 업데이트
        updateInboxTotalCount();
    } else if (activeTab === 'ai-assistant') { // ✅ 수정
        loadChatHistory(); // ✅ 수정
        renderChatMessages(); // ✅ 수정
        renderSuggestedPrompts(); // ✅ 수정
    } else if (activeTab === 'mypage') {
        // 🆕 마이페이지 이벤트 리스너
        const profileEditForm = document.getElementById('profile-edit-form');
        if (profileEditForm) {
            profileEditForm.addEventListener('submit', handleProfileEdit);
        }
    } else if (activeTab === 'org-settings') {
        // 🆕 조직 설정 이벤트 리스너
        const orgEditForm = document.getElementById('org-edit-form');
        if (orgEditForm) {
            orgEditForm.addEventListener('submit', handleOrgEdit);
        }
        // 조직 통계 로드
        if (typeof loadOrgStats === 'function') {
            setTimeout(loadOrgStats, 100);
        }
    }
}

function updateRightAiSidebarVisibility() { // ✅ 수정
    const sidebar = document.getElementById('right-ai-sidebar'); // ✅ 수정
    if (!sidebar) return; // ✅ 수정
    sidebar.classList.toggle('hidden', activeTab === 'ai-assistant'); // ✅ 수정
} // ✅ 수정

function switchTab(tabId, addToHistory = true) {
    window.closeWebMenu?.(); // ✅ 수정
    const isPlatformMode = typeof window.isPlatformOnlyMode === 'function' && window.isPlatformOnlyMode(); // ✅ 수정
    if (tabId === 'meeting') tabId = 'events'; // ✅ 수정
    if (tabId === 'projects') tabId = 'home'; // ✅ 수정
    if (isPlatformMode && !['platform-admin', 'platform-requests', 'platform-orgs', 'team-chat', 'mypage'].includes(tabId)) { // ✅ 수정
        tabId = 'platform-admin'; // ✅ 수정
    } // ✅ 수정
    
    if (MY_ROLE === 'OWNER' && tabId === 'org-info') {
        tabId = 'members';
    }
    
    activeTab = tabId;
    updateRightAiSidebarVisibility(); // ✅ 수정
    
    // URL에 탭 정보 추가 (뒤로가기 히스토리 쌓임)
    if (addToHistory) {
        // 현재 페이지 경로를 유지하면서 쿼리만 변경
        const currentPath = window.location.pathname;
        const url = tabId === 'home' ? currentPath : `${currentPath}?tab=${tabId}`;
        window.history.pushState({ tab: tabId }, '', url);
    }
    
    renderNavMenu();
    renderMainContent();
    renderSuggestedPrompts();
    if (typeof renderRightPanelMode === 'function') renderRightPanelMode(); // ✅ 수정

    if (activeTab === 'budget') {
        setTimeout(async () => {
            // 조직 정보가 없으면 먼저 로드
            if (!CURRENT_ORG || !CURRENT_ORG.id) {
                await loadCurrentOrganization();
            }
            
            await loadBudgetFromLocal();
            const yearEl = document.getElementById('budget-year');
            if (yearEl) yearEl.value = String(BUDGET_SELECTED_YEAR);
            renderMainContent();
        }, 0);
    }
    
    if (activeTab === 'calendar') {
        setTimeout(() => {
            // 로컬 스토리지에서 캐시 복원 (즉시 표시)
            restoreCalendarCache();
            // 그 다음 최신 데이터 로드
            loadCurrentMonthEvents();
        }, 0);
    }
    
    if (activeTab === 'approval') {
        setTimeout(() => {
            renderMainContent();
        }, 0);
    }
}

// 뒤로가기/앞으로가기 감지
window.addEventListener('popstate', (event) => {
    if (event.state && event.state.tab) {
        // 탭 전환 (히스토리 중복 방지)
        switchTab(event.state.tab, false);
    } else if (event.state && event.state.modal) {
        // 모달 닫기
        closeModal();
    } else {
        // 초기 상태로 (URL에서 탭 파싱)
        const params = new URLSearchParams(window.location.search);
        const tab = params.get('tab') || 'home';
        switchTab(tab, false);
    }
});

/**
 * 🔥 Supabase DB 워밍업 (Cold Start 완화)
 * @param {object} supabase - Supabase 클라이언트 인스턴스
 * 
 * - 매우 가벼운 쿼리로 DB 연결 미리 활성화
 * - UI를 블로킹하지 않음 (fire-and-forget)
 * - 반드시 supabaseClient 생성 후에만 호출
 */
async function warmupSupabase(supabase) {
    if (!supabase || typeof supabase.from !== 'function') {
        console.warn('⚠️ 워밍업 스킵: supabase 인스턴스가 유효하지 않음');
        return;
    }
    
    try {
        console.log('🔥 Supabase 워밍업 시작...');
        const warmupStart = performance.now();
        
        // 매우 가벼운 쿼리 (DB를 깨우기만 함)
        const { data, error } = await supabase
            .from('profiles')
            .select('user_id')
            .limit(1);
        
        const warmupTime = (performance.now() - warmupStart).toFixed(0);
        
        if (error) {
            console.warn('⚠️ 워밍업 실패 (초기화 계속):', error.message);
        } else {
            console.log(`✅ Supabase 워밍업 완료: ${warmupTime}ms`);
        }
    } catch (e) {
        console.warn('⚠️ 워밍업 오류 (초기화 계속):', e.message);
    }
}

async function init() {
    console.log('🚀 Asso AI 초기화 시작...');
    console.log('📍 현재 URL:', window.location.href);
    console.log('🌐 Origin:', window.location.origin);
    startPerfMeasure('totalInit');
    
    // 🔑 OAuth Callback 처리 (Google 로그인 후)
    const url = new URL(window.location.href);
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const accessToken = hashParams.get('access_token');
    const refreshToken = hashParams.get('refresh_token');
    const code = url.searchParams.get('code');
    
    if (accessToken || code) {
        console.log('🔑 OAuth callback 감지! demo.html에서 처리 중...');
        
        try {
            let session = null;
            
            // 1) Implicit flow (hash에 access_token 있음)
            if (accessToken) {
                console.log('📦 토큰 발견:', { accessToken: '있음', refreshToken: refreshToken ? '있음' : '없음' });
                
                // 명시적으로 세션 설정
                if (refreshToken) {
                    console.log('⏳ setSession 호출 중...');
                    const { data, error } = await window.supabaseClient.auth.setSession({
                        access_token: accessToken,
                        refresh_token: refreshToken
                    });
                    
                    if (error) {
                        console.error('❌ setSession 실패:', error);
                        throw error;
                    }
                    
                    session = data.session;
                    console.log('✅ setSession 성공:', session.user.email);
                } else {
                    // refresh_token 없으면 폴링으로 기다리기
                    console.warn('⚠️ refresh_token 없음, 폴링 시도...');
                    
                    const startTime = Date.now();
                    const timeout = 5000; // 5초만 대기
                    
                    while (Date.now() - startTime < timeout) {
                        const { data: { session: currentSession } } = await window.supabaseClient.auth.getSession();
                        
                        if (currentSession) {
                            session = currentSession;
                            console.log(`✅ 세션 발견! (${Date.now() - startTime}ms 소요)`);
                            break;
                        }
                        
                        await new Promise(resolve => setTimeout(resolve, 500));
                    }
                }
            }
            
            // 2) PKCE flow (code 있음)
            if (code && !session) {
                console.log('🔑 PKCE flow - code 교환 중...');
                const { data, error } = await window.supabaseClient.auth.exchangeCodeForSession(code);
                
                if (error) {
                    console.error('❌ code 교환 실패:', error);
                    throw error;
                }
                
                session = data.session;
                console.log('✅ code → 세션 교환 성공:', session.user.email);
            }
            
            if (!session) {
                console.error('❌ 세션 생성 실패');
                alert('로그인 처리 중 오류가 발생했습니다. 다시 시도해주세요.');
                window.location.href = 'auth.html';
                return;
            }
            
            console.log('✅ 최종 세션 확인:', session.user.email);
            
            // URL 정리 (hash/query 제거)
            const cleanUrl = `${window.location.origin}${window.location.pathname}`;
            window.history.replaceState({}, document.title, cleanUrl);
            
            // 온보딩 완료 여부 확인
            const { data: profile } = await window.supabaseClient
                .from('profiles')
                .select('display_name, is_platform_admin')
                .eq('user_id', session.user.id)
                .maybeSingle();
            
            const { data: memberships } = await window.supabaseClient
                .from('org_memberships')
                .select('status')
                .eq('user_id', session.user.id);
            
            const hasProfile = profile && profile.display_name;
            const isPlatformAdmin = !!profile?.is_platform_admin; // ✅ 수정
            const hasApprovedMembership = memberships && memberships.some(m => m.status === 'APPROVED');
            
            if (!hasProfile || (!hasApprovedMembership && !isPlatformAdmin)) {
                // 온보딩 필요
                console.log('⚠️ 온보딩 필요 → onboarding.html로 이동');
                window.location.href = 'onboarding.html';
                return;
            }
            
            // 온보딩 완료 → demo.html 계속 진행
            console.log('✅ 온보딩 완료! demo.html 초기화 계속...');
            
        } catch (error) {
            console.error('❌ OAuth callback 처리 중 오류:', error);
            alert('로그인 처리 중 오류가 발생했습니다. 다시 시도해주세요.');
            window.location.href = 'auth.html';
            return;
        }
    }
    
    // 1. 클라이언트 확인 (동기, 즉시 실행)
    startPerfMeasure('clientInit');
    try {
        if (window.supabaseClient) {
            supabaseClient = window.supabaseClient;
            console.log('✅ 전역 Supabase 클라이언트 사용');
            
            // 🔥 워밍업 실행 (fire-and-forget, await 절대 금지)
            warmupSupabase(supabaseClient).catch(() => {});
        } else {
            console.error('❌ Supabase 클라이언트가 로드되지 않았습니다');
        }
        
        if (window.AssoAIClient) {
            // OpenAI 프록시: 키는 서버(.env)에만 있음. 로컬은 localhost:3001/api/ai, 프로덕션은 /api/ai
            const apiKey = window.ENV?.OPENAI_API_KEY || '';
            window.aiClient = new AssoAIClient(apiKey);
            aiClient = window.aiClient;
            console.log('✅ AI 클라이언트 초기화 (OpenAI GPT 프록시 사용)');
        } else {
            console.error('❌ AssoAIClient 클래스가 로드되지 않았습니다');
        }
    } catch (e) {
        console.error('클라이언트 초기화 실패:', e);
    }
    const clientInitTime = endPerfMeasure('clientInit');
    logPerf('TOTAL', '클라이언트 초기화', clientInitTime);
    
    // 🔒 0. 세션 체크 (로그인 확인)
    const isAuthenticated = await checkSession();
    
    if (!isAuthenticated) {
        return; // auth.html로 리다이렉트되므로 초기화 중단
    }
    
    // 🔒 인증 상태 리스너 설정
    setupAuthStateListener();
    
    // 🆕 프로필 모듈 초기화
    const t3 = performance.now();
    // 🔥 전역 supabaseClient 사용 (인자 전달 불필요)
    if (typeof initProfileModule === 'function') {
        initProfileModule();
    }
    
    // 🆕 조직 모듈 초기화
    if (typeof initOrganizationModule === 'function') {
        initOrganizationModule();
    }
    console.log(`⏱️  [3] 모듈 초기화: ${(performance.now() - t3).toFixed(0)}ms`);
    
    // URL에서 초기 탭 파싱
    const params = new URLSearchParams(window.location.search);
    let requestedTab = params.get('tab') || 'home'; // ✅ 수정
    if (requestedTab === 'meeting') requestedTab = 'events'; // ✅ 수정
    if (requestedTab === 'projects') requestedTab = 'home'; // ✅ 수정
    const initialTab = (typeof window.isPlatformOnlyMode === 'function' && window.isPlatformOnlyMode() && !['platform-admin', 'platform-requests', 'platform-orgs', 'team-chat', 'mypage'].includes(requestedTab)) // ✅ 수정
        ? 'platform-admin' // ✅ 수정
        : requestedTab; // ✅ 수정
    activeTab = initialTab;
    
    // 초기 히스토리 상태 설정
    window.history.replaceState({ tab: activeTab }, '', window.location.href);

    // 2. 로컬 데이터 로드 (비동기 - 홈 화면 위젯용)
    const t4 = performance.now();
    // 🔥 홈 화면 위젯을 위해 예산 데이터를 먼저 로드
    if (!getCurrentOrgId() && window._orgDataLoadPromise) await window._orgDataLoadPromise; // ✅ 수정
    await loadBudgetFromLocal();
    loadDataFromCache();
    console.log(`⏱️  [4] 로컬 캐시 로드: ${(performance.now() - t4).toFixed(0)}ms`);
    
    // 4. ✅ 즉시 UI 렌더링 (캐시된 데이터 또는 스켈레톤)
    const t5 = performance.now();
    renderNavMenu();
    renderSuggestedPrompts();
    renderChatMessages(); // 빈 초기 메시지만 렌더링
    if (typeof renderRightPanelMode === 'function') renderRightPanelMode(); // ✅ 수정
    renderMainContent();
    const uiRenderTime = endPerfMeasure('uiRender');
    logPerf('UI', 'UI 렌더링 완료', uiRenderTime);
    
    // 5. Event listeners
    const chatInput = document.getElementById('chat-input');
    if (chatInput) {
        // 채팅 기록을 첫 포커스 시에만 로드 (lazy loading)
        let chatHistoryLoaded = false;
        chatInput.addEventListener('focus', () => {
            if (!chatHistoryLoaded && typeof loadChatHistory === 'function') {
                loadChatHistory();
                chatHistoryLoaded = true;
            }
        }, { once: false });
        
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') sendMessage(e.target.value);
        });
    }
    
    const sendBtn = document.getElementById('send-btn');
    if (sendBtn) {
        sendBtn.addEventListener('click', () => {
            if (chatInput) sendMessage(chatInput.value);
        });
    }
    
    // 5-1. 🆕 프로필 설정 폼 이벤트 리스너
    const profileSetupForm = document.getElementById('profile-setup-form');
    if (profileSetupForm) {
        profileSetupForm.addEventListener('submit', handleProfileSetupInDemo);
    }
    
    // 5-2. ✅ 수정: 모바일 데모용 비밀번호 설정 폼 이벤트 리스너
    const mobilePasswordForm = document.getElementById('mobile-password-form'); // ✅ 수정
    if (mobilePasswordForm) { // ✅ 수정
        mobilePasswordForm.addEventListener('submit', handleMobilePasswordSetup); // ✅ 수정
    } // ✅ 수정
    
    // 6. 로컬 캐시 불러오기 (AI 정리 텍스트)
    try {
        const cached = JSON.parse(localStorage.getItem('refined_text_cache') || '{}');
        Object.assign(REFINED_TEXT_CACHE, cached);
    } catch (e) {
        console.warn('캐시 로드 실패:', e);
    }
    
    // 7. ✅ 백그라운드에서 데이터 로드 (non-blocking)
    console.log('⏱️  [6] 백그라운드 데이터 로딩 시작...');
    if (supabaseClient) {
        loadDataInBackground();
    }
    
    const totalInitTime = endPerfMeasure('totalInit');
    logPerf('TOTAL', 'Asso AI 초기화 완료', totalInitTime);
    
    console.log(`✅ Asso AI 초기화 완료 (${Math.round(totalInitTime)}ms)`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    
    // 🔥 성능 리포트 생성 (5초 후)
    setTimeout(() => {
        generatePerfReport();
    }, 5000);
}

/**
 * 로컬 캐시에서 데이터 즉시 복원
 */
function loadDataFromCache() {
    try {
        // 파일 캐시
        const filesCache = getCachedData('FILES');
        if (filesCache) {
            MOCK_FILES = filesCache.data;
        }
        
        // 이벤트 캐시
        const eventsCache = getCachedData('EVENTS');
        if (eventsCache) {
            EVENTS = eventsCache.data;
        }
    } catch (e) {
        console.warn('캐시 복원 실패:', e);
    }
}

/**
 * 백그라운드에서 데이터 로드 (완전 비동기, UI 블로킹 없음)
 */
async function loadDataInBackground() {
    try {
        // 🔥 성능 측정 시작
        const perfStart = performance.now();
        
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('🚀 백그라운드 데이터 로딩 시작 (non-blocking)');
        
        // 🚀 UI 먼저 렌더링 (즉시)
        IS_LOADING_DATA = false;
        renderMainContent();

        if (!getCurrentOrgId() && window._orgDataLoadPromise) { // ✅ 수정
            console.log('⏳ 조직 데이터 로딩 완료 후 파일/행사 데이터를 불러옵니다'); // ✅ 수정
            await window._orgDataLoadPromise; // ✅ 수정
        } // ✅ 수정

        if (typeof window.isPlatformOnlyMode === 'function' && window.isPlatformOnlyMode()) { // ✅ 수정
            console.log('🛡️ 플랫폼 관리자 모드: 조직 기반 백그라운드 데이터 로드를 건너뜁니다'); // ✅ 수정
            setupLazyLoadingObserver(); // ✅ 수정
            return; // ✅ 수정
        } // ✅ 수정
        
        // 🟢 1단계: 이벤트 로드 (백그라운드)
        loadEventsWithCache().then(() => {
            console.log(`✅ Events 백그라운드 로드 완료: ${EVENTS.length}개`);
            renderMainContent(); // 이벤트 로드 후 UI 업데이트
        }).catch(e => console.error('Events 로드 실패:', e));
        
        // 🟡 2단계: 파일 로드 (백그라운드)
        loadFilesWithCache(100, 0).then(() => { // ✅ 수정
            console.log(`✅ Files 백그라운드 로드 완료: ${MOCK_FILES.length}개`);
            renderMainContent(); // 파일 로드 후 UI 업데이트
        }).catch(e => console.error('Files 로드 실패:', e));
        
        const perfEnd = performance.now();
        const totalTime = (perfEnd - perfStart).toFixed(0);
        
        console.log(`⏱️  백그라운드 작업 시작 완료: ${totalTime}ms`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        
        // 🔵 3단계: Lazy loading 설정
        setupLazyLoadingObserver();
        
    } catch (e) {
        console.error('데이터 로드 실패:', e);
        IS_LOADING_DATA = false;
        renderMainContent();
    }
}

/**
 * 🔥 응급처치: 이벤트 로드 (file_count 제거, N+1 완전 제거)
 * 💡 연도별 기록: 학사 행사 + 축제만 표시
 */
async function loadEventsWithCache() {
    const tStart = performance.now();
    try {
        const currentOrgId = getCurrentOrgId(); // ✅ 수정
        if (!currentOrgId) { // ✅ 수정
            EVENTS = []; // ✅ 수정
            console.log('🛡️ events 로드 건너뜀: 선택된 조직이 없습니다'); // ✅ 수정
            return; // ✅ 수정
        } // ✅ 수정

        const result = await fetchWithSWR('EVENTS', async () => {
            const t = performance.now();
            
            // 🔥 모든 이벤트 타입 로드 (파일 업로드 시 선택할 수 있도록)
            const { data, error } = await supabaseClient
                .from('events')
                .select('id, org_id, name, event_type, start_date, end_date, year, description, status')
                .eq('org_id', currentOrgId)  // 🔒 동적 조직 ID // ✅ 수정
                .order('year', { ascending: false })
                .order('start_date', { ascending: true })
                .limit(100); // 모든 이벤트 로드
            
            console.log(`    ⏱️  events DB 조회: ${(performance.now() - t).toFixed(0)}ms (${data?.length || 0}개)`);
            
            if (error) throw error;
            return data || [];
        }, 300000); // TTL: 5분
        
        EVENTS = result.data;
        
        console.log(`  ⏱️  [6-1] events 로드: ${(performance.now() - tStart).toFixed(0)}ms (캐시: ${result.fromCache ? 'HIT' : 'MISS'})`);
        
        // 🔥 N+1 쿼리 완전 제거: 파일 개수 조회 금지
        
        if (!result.fromCache) {
            renderMainContent();
        }
        
    } catch (error) {
        console.error('❌ 이벤트 로드 실패:', error);
    }
}

/**
 * 🚀 최적화: SWR + Cursor 기반 파일 로드 (offset → cursor)
 */
async function loadFilesWithCache(limit = 10, offset = 0, cursor = null) {
    const tStart = performance.now();
    try {
        const currentOrgId = getCurrentOrgId(); // ✅ 수정
        if (!currentOrgId) { // ✅ 수정
            if (offset === 0) { // ✅ 수정
                MOCK_FILES = []; // ✅ 수정
            } // ✅ 수정
            console.log('🛡️ files 로드 건너뜀: 선택된 조직이 없습니다'); // ✅ 수정
            return 0; // ✅ 수정
        } // ✅ 수정

        const cacheKey = offset === 0 && !cursor ? 'FILES' : null; // 첫 페이지만 캐싱
        
        const loadFunction = async () => {
            const t = performance.now();
            let query = supabaseClient
                .from('files')
                .select('id, org_id, original_name, file_kind, inbox_tag, status, size_bytes, created_at, event_id') // ✅ 수정
                .eq('org_id', currentOrgId)  // 🔒 동적 조직 ID // ✅ 수정
                .order('created_at', { ascending: false });
            
            // 🔥 Cursor 방식: offset 대신 마지막 created_at 기준
            if (cursor) {
                query = query.lt('created_at', cursor);
            }
            
            query = query.limit(limit);
            
            const { data: files, error } = await query;
            
            console.log(`    ⏱️  files DB 조회: ${(performance.now() - t).toFixed(0)}ms (${files?.length || 0}개)`);
            
            if (error) throw error;
            
            return (files || []).map(file => {
                const fileDate = new Date(file.created_at);
                const now = new Date();
                const diffMinutes = Math.floor((now - fileDate) / 1000 / 60);
                
                let dateStr = '방금';
                if (diffMinutes > 60 * 24) {
                    dateStr = fileDate.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' });
                } else if (diffMinutes > 60) {
                    dateStr = `${Math.floor(diffMinutes / 60)}시간 전`;
                } else if (diffMinutes > 1) {
                    dateStr = `${diffMinutes}분 전`;
                }
                
                const tagMap = {
                    'MEETING': '회의록 후보',
                    'BUDGET': '예산·영수증',
                    'DOCUMENT': '공문 후보',
                    'PROJECT': '프로젝트',
                    'OTHER': '기타'
                };
                
                const status = file.status === 'FAILED'
                    ? 'failed'
                    : file.status === 'ANALYZED'
                        ? 'analyzed'
                        : 'processing';
                
                return {
                    id: file.id,
                    name: file.original_name,
                    type: file.file_kind.toLowerCase(),
                    tag: tagMap[file.inbox_tag] || file.inbox_tag || '분류 중...',
                    status,
                    summary: `파일 크기: ${(file.size_bytes / 1024).toFixed(1)} KB`,
                    date: dateStr,
                    created_at: file.created_at, // ✅ 수정
                    inbox_tag: file.inbox_tag, // ✅ 수정
                    org_id: file.org_id, // ✅ 수정
                    event_id: file.event_id
                };
            });
        };
        
        if (cacheKey) {
            const result = await fetchWithSWR(cacheKey, loadFunction);
            MOCK_FILES = offset === 0 ? result.data : MOCK_FILES.concat(result.data);
            
            console.log(`  ⏱️  [6-2] files 로드: ${(performance.now() - tStart).toFixed(0)}ms (캐시: ${result.fromCache ? 'HIT' : 'MISS'})`);
            
            if (!result.fromCache) {
                renderMainContent();
            }
            
            return result.data.length;
        } else {
            const data = await loadFunction();
            MOCK_FILES = MOCK_FILES.concat(data);
            console.log(`  ⏱️  files 추가 로드: ${(performance.now() - tStart).toFixed(0)}ms (${data.length}개)`);
            renderMainContent();
            return data.length;
        }
        
    } catch (err) {
        console.error('❌ 파일 로드 실패:', err);
        return 0;
    }
}

/**
 * Lazy Loading 옵저버 설정 (무한 스크롤)
 */
function setupLazyLoadingObserver() {
    // "더 보기" 버튼이나 페이지 하단 감지
    const observer = new IntersectionObserver(async (entries) => {
        if (entries[0].isIntersecting && !IS_LOADING_DATA) {
            console.log('🔄 추가 파일 로딩 중...');
            IS_LOADING_DATA = true;
            await loadFilesWithCache(20, MOCK_FILES.length);
            IS_LOADING_DATA = false;
        }
    }, { threshold: 0.5 });
    
    // 페이지 하단 감시
    const sentinel = document.querySelector('#load-more-sentinel');
    if (sentinel) {
        observer.observe(sentinel);
    }
}

/**
 * 인박스 총 파일 수 업데이트
 */
async function updateInboxTotalCount() {
    if (!supabaseClient) return;
    
    try {
        const { count, error } = await supabaseClient
            .from('files')
            .select('*', { count: 'exact', head: true })
            .eq('org_id', getCurrentOrgId());  // 🔒 동적 조직 ID
        
        if (error) throw error;
        
        INBOX_TOTAL_FILES = count || 0;
        INBOX_HAS_MORE = MOCK_FILES.length < INBOX_TOTAL_FILES;
        
        console.log(`📊 총 파일 수: ${INBOX_TOTAL_FILES}개 (현재 로드: ${MOCK_FILES.length}개)`);
    } catch (e) {
        console.warn('총 파일 수 조회 실패:', e);
    }
}

// Start app
window.addEventListener('DOMContentLoaded', init);
