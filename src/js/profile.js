// ==================== PROFILE MANAGEMENT ====================

/**
 * 🔒 사용자 프로필 관리
 * 목적: 로그인 후 사용자 정체성 관리 (표시 이름)
 * PK: user_id (auth.users.id)
 * 
 * 🔥 전역 Supabase 클라이언트 사용 (config/supabase-config.js)
 * createClient 중복 호출 방지 → Multiple GoTrueClient 경고 해결
 */

// ==================== API 함수 ====================

/**
 * 프로필 조회 (현재 로그인 사용자)
 */
async function getMyProfile() {
    if (!window.supabaseClient) {
        console.error('❌ Supabase 클라이언트가 초기화되지 않았습니다');
        return null;
    }
    
    try {
        // 🔥 getUser() 대신 getSession() 사용 (더 안정적)
        const { data: { session }, error: sessionError } = await window.supabaseClient.auth.getSession();
        
        if (sessionError || !session || !session.user) {
            console.warn('⚠️ 로그인되지 않음');
            return null;
        }
        
        const { data, error } = await window.supabaseClient
            .from('profiles')
            .select('*')
            .eq('user_id', session.user.id)
            .single();
        
        if (error) {
            // 프로필이 없는 경우 (최초 로그인)
            if (error.code === 'PGRST116') {
                console.log('📝 프로필 없음 (최초 로그인)');
                return null;
            }
            throw error;
        }
        
        console.log('✅ 프로필 조회 성공:', data);
        return data;
        
    } catch (error) {
        console.error('❌ 프로필 조회 실패:', error);
        return null;
    }
}

/**
 * 프로필 생성 (회원가입 직후)
 */
async function createProfile(displayName) {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    if (!displayName || displayName.trim().length < 2) {
        throw new Error('표시 이름은 2자 이상이어야 합니다');
    }
    
    try {
        // 🔥 getUser() 대신 getSession() 사용 (더 안정적)
        const { data: { session }, error: sessionError } = await window.supabaseClient.auth.getSession();
        
        if (sessionError) {
            console.error('세션 조회 실패:', sessionError);
            throw new Error('세션을 확인할 수 없습니다');
        }
        
        if (!session || !session.user) {
            console.error('세션 없음:', session);
            throw new Error('로그인되지 않았습니다');
        }
        
        console.log('✅ 세션 확인:', session.user.id);
        
        const { data, error } = await window.supabaseClient
            .from('profiles')
            .upsert([{
                user_id: session.user.id,
                display_name: displayName.trim()
            }], {
                onConflict: 'user_id'
            })
            .select()
            .single();
        
        if (error) throw error;
        
        console.log('✅ 프로필 생성 성공:', data);
        return data;
        
    } catch (error) {
        console.error('❌ 프로필 생성 실패:', error);
        throw error;
    }
}

/**
 * 로그인 직후 profiles가 없으면 자동으로 생성
 */
async function ensureMyProfileExists(fallbackDisplayName = '') {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    const existingProfile = await getMyProfile();
    if (existingProfile?.display_name) {
        return existingProfile;
    }
    
    const { data: { session }, error: sessionError } = await window.supabaseClient.auth.getSession();
    if (sessionError || !session?.user) {
        throw new Error('로그인이 필요합니다');
    }
    
    const derivedDisplayName = fallbackDisplayName?.trim()
        || session.user.user_metadata?.display_name
        || session.user.user_metadata?.full_name
        || session.user.email?.split('@')[0]
        || '사용자';
    
    return await createProfile(derivedDisplayName);
}

/**
 * 프로필 수정
 */
async function updateProfile(displayName) {
    if (!window.supabaseClient) {
        throw new Error('Supabase 클라이언트가 초기화되지 않았습니다');
    }
    
    if (!displayName || displayName.trim().length < 2) {
        throw new Error('표시 이름은 2자 이상이어야 합니다');
    }
    
    try {
        // 🔥 getUser() 대신 getSession() 사용 (로컬 캐시, 빠름!)
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        
        if (!session || !session.user) {
            throw new Error('로그인되지 않았습니다');
        }
        
        const user = session.user;
        
        const { data, error } = await window.supabaseClient
            .from('profiles')
            .update({
                display_name: displayName.trim()
            })
            .eq('user_id', user.id)
            .select()
            .single();
        
        if (error) throw error;
        
        console.log('✅ 프로필 수정 성공:', data);
        return data;
        
    } catch (error) {
        console.error('❌ 프로필 수정 실패:', error);
        throw error;
    }
}

// ==================== UI 함수 ====================

/**
 * 프로필 입력 모달 표시
 */
function showProfileSetupModal() {
    const modal = document.getElementById('profile-setup-modal');
    if (modal) {
        modal.classList.remove('hidden');
        
        // 입력 필드 초기화
        const input = document.getElementById('profile-display-name');
        if (input) {
            input.value = '';
            input.focus();
        }
    }
}

/**
 * 프로필 입력 모달 숨김
 */
function hideProfileSetupModal() {
    const modal = document.getElementById('profile-setup-modal');
    if (modal) {
        modal.classList.add('hidden');
    }
}

/**
 * 프로필 메시지 표시
 */
function showProfileMessage(text, type = 'error') {
    const messageEl = document.getElementById('profile-message');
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
 * 프로필 입력 폼 제출 처리
 */
async function handleProfileSetup(e) {
    e.preventDefault();
    
    const input = document.getElementById('profile-display-name');
    const displayName = input?.value.trim();
    const btn = e.target.querySelector('button[type="submit"]');
    
    if (!displayName || displayName.length < 2) {
        showProfileMessage('표시 이름은 2자 이상이어야 합니다', 'error');
        return;
    }
    
    if (btn) {
        btn.disabled = true;
        btn.textContent = '저장 중...';
    }
    
    try {
        await createProfile(displayName);
        
        showProfileMessage('프로필 설정 완료! 이동 중...', 'success');
        
        // demo.html로 이동
        setTimeout(() => {
            window.location.href = 'demo.html';
        }, 1000);
        
    } catch (error) {
        console.error('프로필 설정 실패:', error);
        
        let errorMsg = '프로필 설정에 실패했습니다';
        if (error.message.includes('already exists') || error.message.includes('duplicate')) {
            errorMsg = '이미 프로필이 존재합니다';
        }
        
        showProfileMessage(errorMsg, 'error');
        
        if (btn) {
            btn.disabled = false;
            btn.textContent = '시작하기';
        }
    }
}

// ==================== 초기화 ====================

/**
 * auth.html에서 프로필 모듈 초기화
 */
function initProfileModule() {
    // 🔥 전역 Supabase 클라이언트 확인
    if (!window.supabaseClient) {
        console.error('❌ Supabase 클라이언트가 로드되지 않았습니다');
        return;
    }
    
    const form = document.getElementById('profile-setup-form');
    if (form) {
        form.addEventListener('submit', handleProfileSetup);
    }
    
    console.log('✅ 프로필 모듈 초기화 완료');
}

// ==================== 전역 노출 ====================

if (typeof window !== 'undefined') {
    window.getMyProfile = getMyProfile;
    window.createProfile = createProfile;
    window.ensureMyProfileExists = ensureMyProfileExists;
    window.updateProfile = updateProfile;
    window.showProfileSetupModal = showProfileSetupModal;
    window.hideProfileSetupModal = hideProfileSetupModal;
    window.initProfileModule = initProfileModule;
}
