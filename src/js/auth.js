// ==================== AUTH LOGIC (Supabase) ====================

// 🔥 전역 Supabase 클라이언트 사용 (config/supabase-config.js에서 생성)
// createClient 중복 호출 방지 → Multiple GoTrueClient 경고 해결

// Supabase 클라이언트 확인
function initSupabase() {
    if (window.supabaseClient) {
        console.log('✅ 전역 Supabase 클라이언트 사용');
        return true;
    } else {
        console.error('❌ Supabase 클라이언트가 로드되지 않았습니다');
        showMessage('시스템 초기화 오류', 'error');
        return false;
    }
}

// 메시지 표시
function showMessage(text, type = 'error') {
    const messageEl = document.getElementById('message');
    messageEl.textContent = text;
    messageEl.className = `p-4 rounded-xl text-sm font-medium mb-4 ${
        type === 'error' 
            ? 'bg-red-50 text-red-700 border border-red-200' 
            : 'bg-green-50 text-green-700 border border-green-200'
    }`;
    messageEl.classList.remove('hidden');
    
    setTimeout(() => {
        messageEl.classList.add('hidden');
    }, 5000);
}

function setAuthView(view = 'login') {
    const tabsEl = document.getElementById('auth-tabs');
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');
    const resetRequestForm = document.getElementById('reset-request-form');
    const resetPasswordForm = document.getElementById('reset-password-form');
    
    if (tabsEl) {
        tabsEl.classList.toggle('hidden', view === 'reset-request' || view === 'reset-password');
    }
    
    if (loginForm) loginForm.classList.toggle('hidden', view !== 'login');
    if (signupForm) signupForm.classList.toggle('hidden', view !== 'signup');
    if (resetRequestForm) resetRequestForm.classList.toggle('hidden', view !== 'reset-request');
    if (resetPasswordForm) resetPasswordForm.classList.toggle('hidden', view !== 'reset-password');
}

function getGoogleRedirectUrl() { // ✅ 수정
    const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname); // ✅ 수정
    if (isLocalHost) return `${window.location.origin}/demo.html`; // ✅ 수정
    if (window.location.protocol === 'file:') return 'http://localhost:8002/demo.html'; // ✅ 수정
    return `${window.location.origin}/demo.html`; // ✅ 수정
} // ✅ 수정

// 이메일 재전송 버튼 표시
function showResendEmailButton(email) {
    const messageEl = document.getElementById('message');
    
    // 기존 버튼 제거
    const existingBtn = document.getElementById('resend-email-btn');
    if (existingBtn) existingBtn.remove();
    
    // 재전송 버튼 생성
    const btn = document.createElement('button');
    btn.id = 'resend-email-btn';
    btn.textContent = '📧 인증 메일 재전송';
    btn.className = 'mt-3 w-full py-2 px-4 bg-primary text-white font-medium rounded-lg hover:bg-primary-dark transition-all';
    btn.onclick = () => resendVerificationEmail(email);
    
    messageEl.appendChild(btn);
}

// 이메일 인증 메일 재전송
async function resendVerificationEmail(email) {
    const btn = document.getElementById('resend-email-btn');
    if (!btn) return;
    
    btn.disabled = true;
    btn.textContent = '전송 중...';
    
    try {
        const { error } = await window.supabaseClient.auth.resend({
            type: 'signup',
            email: email,
            options: {
                emailRedirectTo: `${window.location.origin}/auth.html`
            }
        });
        
        if (error) throw error;
        
        showMessage(`✅ 인증 메일이 ${email}로 전송되었습니다. 받은편지함을 확인하세요!`, 'success');
        
        // 버튼 제거
        setTimeout(() => {
            if (btn) btn.remove();
        }, 1000);
        
    } catch (error) {
        console.error('이메일 재전송 실패:', error);
        showMessage('이메일 재전송에 실패했습니다. 잠시 후 다시 시도해주세요.', 'error');
        
        btn.disabled = false;
        btn.textContent = '📧 인증 메일 재전송';
    }
}

// 🆕 Google 소셜 로그인
window.handleGoogleLogin = async function() {
    // 버튼 찾기 및 로딩 상태 설정
    const button = event?.target?.closest('button');
    const originalHTML = button?.innerHTML;
    
    try {
        if (!window.supabaseClient) {
            showMessage('시스템 초기화 오류', 'error');
            return;
        }
        
        // 로딩 표시
        if (button) {
            button.disabled = true;
            button.innerHTML = `
                <svg class="animate-spin h-5 w-5 mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span class="sr-only">로딩 중...</span>
            `;
        }
        
        // demo.html로 리다이렉트 (온보딩 체크는 demo.html에서)
        const redirectUrl = getGoogleRedirectUrl(); // ✅ 수정
        
        console.log('🔵 Google 로그인 시작...', { redirectUrl, currentUrl: window.location.href, origin: window.location.origin }); // ✅ 수정
        
        const { data, error } = await window.supabaseClient.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: redirectUrl,
                queryParams: {
                    prompt: 'select_account'  // 항상 계정 선택 화면 표시
                }
            }
        });
        
        if (error) {
            console.error('❌ Google 로그인 실패:', error);
            showMessage('Google 로그인에 실패했습니다', 'error');
            
            // 버튼 복구
            if (button) {
                button.disabled = false;
                button.innerHTML = originalHTML;
            }
            return;
        }
        
        console.log('✅ Google OAuth 리디렉션 시작');
        // OAuth는 자동으로 Google 로그인 페이지로 리디렉션됨
        
    } catch (error) {
        console.error('Google 로그인 오류:', error);
        showMessage('Google 로그인 중 오류가 발생했습니다', 'error');
        
        // 버튼 복구
        if (button) {
            button.disabled = false;
            button.innerHTML = originalHTML;
        }
    }
};

// 🔥 탭 전환 (onclick으로 전역 함수)
window.switchAuthTab = function(tabType) {
    const tabs = document.querySelectorAll('.auth-tab');
    
    // 탭 스타일 업데이트
    tabs.forEach(tab => {
        if (tab.dataset.tab === tabType) {
            tab.classList.remove('text-gray-500', 'border-transparent');
            tab.classList.add('text-primary', 'border-primary');
        } else {
            tab.classList.remove('text-primary', 'border-primary');
            tab.classList.add('text-gray-500', 'border-transparent');
        }
    });
    
    setAuthView(tabType);
    
    // 메시지 초기화
    document.getElementById('message').classList.add('hidden');
};

window.showPasswordResetRequest = function() {
    setAuthView('reset-request');
    document.getElementById('message')?.classList.add('hidden');
    
    const loginEmail = document.getElementById('login-email')?.value.trim();
    const resetEmail = document.getElementById('reset-email');
    if (loginEmail && resetEmail) {
        resetEmail.value = loginEmail;
    }
};

window.backToLoginFromReset = function() {
    switchAuthTab('login');
};

async function handlePasswordResetRequest(e) {
    e.preventDefault();
    
    const email = document.getElementById('reset-email').value.trim();
    const btn = e.target.querySelector('button[type="submit"]');
    
    if (!email) {
        showMessage('이메일을 입력해주세요', 'error');
        return;
    }
    
    if (btn) {
        btn.disabled = true;
        btn.textContent = '전송 중...';
    }
    
    try {
        const { error } = await window.supabaseClient.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/auth.html?mode=reset`
        });
        
        if (error) throw error;
        
        showMessage(`재설정 링크를 ${email}로 보냈습니다. 메일함을 확인해주세요.`, 'success');
    } catch (error) {
        console.error('비밀번호 재설정 메일 전송 실패:', error);
        showMessage(error.message || '재설정 메일 전송에 실패했습니다', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = '재설정 링크 보내기';
        }
    }
}

async function handlePasswordUpdate(e) {
    e.preventDefault();
    
    const newPassword = document.getElementById('reset-new-password').value;
    const confirmPassword = document.getElementById('reset-confirm-password').value;
    const btn = e.target.querySelector('button[type="submit"]');
    
    if (newPassword.length < 6) {
        showMessage('비밀번호는 6자 이상이어야 합니다', 'error');
        return;
    }
    
    if (newPassword !== confirmPassword) {
        showMessage('비밀번호가 일치하지 않습니다', 'error');
        return;
    }
    
    if (btn) {
        btn.disabled = true;
        btn.textContent = '변경 중...';
    }
    
    try {
        const { error } = await window.supabaseClient.auth.updateUser({
            password: newPassword
        });
        
        if (error) throw error;
        
        showMessage('비밀번호가 변경되었습니다. 새 비밀번호로 로그인해주세요.', 'success');
        e.target.reset();
        
        setTimeout(() => {
            window.history.replaceState({}, document.title, `${window.location.origin}/auth.html`);
            switchAuthTab('login');
        }, 1200);
    } catch (error) {
        console.error('비밀번호 변경 실패:', error);
        showMessage(error.message || '비밀번호 변경에 실패했습니다', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = '비밀번호 변경';
        }
    }
}

function checkPasswordRecoveryMode() {
    const url = new URL(window.location.href);
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const mode = url.searchParams.get('mode');
    const recoveryType = hashParams.get('type');
    
    if (mode === 'reset' || recoveryType === 'recovery') {
        setAuthView('reset-password');
        showMessage('새 비밀번호를 입력해주세요.', 'success');
        return true;
    }
    
    return false;
}

async function clearExistingSessionForEmail(targetEmail) { // ✅ 수정
    const normalizedEmail = targetEmail?.trim().toLowerCase(); // ✅ 수정
    if (!normalizedEmail) return; // ✅ 수정
    
    const { data: { session } } = await window.supabaseClient.auth.getSession(); // ✅ 수정
    const currentEmail = session?.user?.email?.trim().toLowerCase(); // ✅ 수정
    
    if (session && currentEmail && currentEmail !== normalizedEmail) { // ✅ 수정
        console.log('🔄 다른 계정 로그인 시도 감지, 기존 세션 정리:', currentEmail, '->', normalizedEmail); // ✅ 수정
        const { error } = await window.supabaseClient.auth.signOut(); // ✅ 수정
        if (error && error.message !== 'Auth session missing') throw error; // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

function logSignupDebugInfo(data) { // ✅ 수정
    const user = data?.user || null; // ✅ 수정
    const session = data?.session || null; // ✅ 수정
    const emailConfirmedAt = user?.email_confirmed_at || null; // ✅ 수정
    const confirmedAt = user?.confirmed_at || null; // ✅ 수정
    const isConfirmSignUpLikelyOn = !!user && !session; // ✅ 수정
    
    console.log('🧪 회원가입 디버그 정보:', { // ✅ 수정
        hasUser: !!user, // ✅ 수정
        hasSession: !!session, // ✅ 수정
        emailConfirmedAt, // ✅ 수정
        confirmedAt, // ✅ 수정
        isConfirmSignUpLikelyOn // ✅ 수정
    }); // ✅ 수정
    
    if (isConfirmSignUpLikelyOn) { // ✅ 수정
        console.warn('⚠️ 현재 Supabase 프로젝트는 Confirm sign up 이 켜져 있을 가능성이 높습니다. user는 생성됐지만 session이 없습니다.'); // ✅ 수정
    } else if (user && session) { // ✅ 수정
        console.log('✅ 현재 Supabase 프로젝트는 Confirm sign up 이 꺼져 있거나 즉시 로그인 가능한 상태입니다.'); // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

// 로그인 처리 (이메일 기반)
async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const btn = e.target.querySelector('button[type="submit"]');
    
    btn.disabled = true;
    btn.textContent = '로그인 중...';
    
    try {
        if (!email) {
            throw new Error('이메일을 입력해주세요');
        }
        
        await clearExistingSessionForEmail(email); // ✅ 수정
        
        const { error } = await window.supabaseClient.auth.signInWithPassword({
            email,
            password
        });
        
        if (error) throw error;
        
        if (typeof window.ensureMyProfileExists === 'function') {
            await window.ensureMyProfileExists();
        }
        
        showMessage('로그인 성공! 확인 중...', 'success');
        
        // 🆕 프로필 확인 → 없으면 입력 모달, 있으면 demo.html로 이동
        await checkProfileAndRedirect();
        
    } catch (error) {
        console.error('로그인 실패:', error);
        let errorMsg = '로그인에 실패했습니다';
        
        if (error.message.includes('Invalid login credentials')) {
            errorMsg = '이메일 또는 비밀번호가 일치하지 않습니다';
        } else if (error.message.includes('Email not confirmed')) {
            errorMsg = '이메일 인증이 필요합니다. 인증 메일을 확인하거나 아래 "인증 메일 재전송" 버튼을 클릭하세요.';
            // 이메일 재전송 버튼 표시
            showResendEmailButton(email);
        }
        
        showMessage(errorMsg, 'error');
        btn.disabled = false;
        btn.textContent = '로그인';
    }
}

// 회원가입 처리 (이메일 기반)
async function handleSignup(e) {
    e.preventDefault();
    
    const displayName = document.getElementById('signup-display-name').value.trim();
    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;
    const passwordConfirm = document.getElementById('signup-password-confirm').value;
    const btn = e.target.querySelector('button[type="submit"]');
    
    if (!displayName || displayName.length < 2) {
        showMessage('이름은 2자 이상이어야 합니다', 'error');
        return;
    }
    
    if (password !== passwordConfirm) {
        showMessage('비밀번호가 일치하지 않습니다', 'error');
        return;
    }
    
    if (password.length < 6) {
        showMessage('비밀번호는 6자 이상이어야 합니다', 'error');
        return;
    }
    
    btn.disabled = true;
    btn.textContent = '가입 중...';
    
    try {
        console.log('🔐 회원가입 시도:', { email, displayName });
        
        await clearExistingSessionForEmail(email); // ✅ 수정
        
        const { data, error } = await window.supabaseClient.auth.signUp({
            email,
            password,
            options: {
                data: {
                    display_name: displayName
                },
                emailRedirectTo: window.location.origin + '/demo.html'
            }
        });
        
        if (error) throw error;
        
        console.log('✅ 회원가입 성공:', data);
        console.log('  - user:', data.user ? 'O' : 'X');
        console.log('  - session:', data.session ? 'O (즉시 로그인 가능)' : 'X (인증 필요 설정일 수 있음)'); // ✅ 수정
        logSignupDebugInfo(data); // ✅ 수정
        
        if (data.session && typeof window.ensureMyProfileExists === 'function') {
            await window.ensureMyProfileExists(displayName); // ✅ 수정
        }

        // 폼 초기화
        e.target.reset(); // ✅ 수정

        if (data.session) { // ✅ 수정
            showMessage('회원가입이 완료되었습니다. 바로 서비스를 시작합니다.', 'success'); // ✅ 수정
            setTimeout(async () => { // ✅ 수정
                btn.disabled = false; // ✅ 수정
                btn.textContent = '회원가입'; // ✅ 수정
                await checkProfileAndRedirect(); // ✅ 수정
            }, 800); // ✅ 수정
            return; // ✅ 수정
        } // ✅ 수정

        showMessage('회원가입은 완료되었지만 현재 Supabase 설정상 이메일 인증이 필요합니다.', 'error'); // ✅ 수정
        
        // 1.5초 후 로그인 탭으로 전환
        setTimeout(() => {
            switchAuthTab('login');
            btn.disabled = false;
            btn.textContent = '회원가입';
        }, 1500);
        
    } catch (error) {
        console.error('❌ 회원가입 실패:', error);
        let errorMsg = '회원가입에 실패했습니다';
        
        if (error.message.includes('already registered')) {
            errorMsg = '이미 사용 중인 이메일입니다';
        } else if (error.message.includes('email rate limit exceeded')) {
            errorMsg = '회원가입 이메일 요청 한도에 도달했습니다. 잠시 후 다시 시도해주세요.'; // ✅ 수정
        } else if (error.message.includes('Password should be')) {
            errorMsg = '비밀번호는 6자 이상이어야 합니다';
        } else if (error.message) {
            errorMsg = error.message;
        }
        
        showMessage(errorMsg, 'error');
        btn.disabled = false;
        btn.textContent = '회원가입';
    }
}

// 🆕 프로필 확인 및 리다이렉트
async function checkProfileAndRedirect() {
    try {
        // 🔥 프로필 확인 없이 바로 demo.html로 이동 (프로필은 demo.html에서 처리)
        console.log('✅ 로그인 확인, demo.html로 이동');
        window.location.href = 'demo.html';
    } catch (error) {
        console.error('리다이렉트 실패:', error);
        window.location.href = 'demo.html';
    }
}

// 세션 확인 (이미 로그인되어 있으면 UI에 표시, 자동 리디렉션 X)
async function checkExistingSessionWithUI() {
    try {
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        
        if (session) {
            console.log('✅ 이미 로그인되어 있음:', session.user.email);
            
            // 로그인 상태 메시지 표시
            const messageEl = document.getElementById('message');
            messageEl.innerHTML = `
                <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                        <svg class="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                        </svg>
                        <span>이미 <strong>${session.user.email}</strong>로 로그인되어 있습니다</span>
                    </div>
                    <div class="flex gap-2">
                        <button onclick="continueToApp()" class="px-4 py-2 bg-primary text-white font-medium rounded-lg hover:bg-primary-dark transition-all text-sm">
                            계속하기
                        </button>
                        <button onclick="logoutAndStay()" class="px-4 py-2 border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition-all text-sm">
                            로그아웃
                        </button>
                    </div>
                </div>
            `;
            messageEl.className = 'p-4 rounded-xl text-sm bg-green-50 text-green-700 border border-green-200 mb-4';
            messageEl.classList.remove('hidden');
        }
    } catch (error) {
        console.error('세션 확인 실패:', error);
    }
}

// 앱으로 계속하기
window.continueToApp = async function() {
    console.log('🔄 앱으로 이동...');
    await checkProfileAndRedirect();
};

// 로그아웃 (페이지 유지)
window.logoutAndStay = async function() {
    try {
        // 세션 확인
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        
        if (session) {
            // 세션이 있으면 정상 로그아웃
            const { error } = await window.supabaseClient.auth.signOut();
            if (error && error.message !== 'Auth session missing') {
                throw error;
            }
        }
        
        console.log('✅ 로그아웃 완료');
        
        // 로컬 캐시 정리
        localStorage.removeItem('current_org');
        localStorage.removeItem('my_role');
        
        // 메시지 숨기기
        document.getElementById('message')?.classList.add('hidden');
        
        // 폼 초기화
        document.getElementById('login-form')?.reset();
        document.getElementById('signup-form')?.reset();
        
        showMessage('로그아웃되었습니다', 'success');
    } catch (error) {
        console.error('❌ 로그아웃 실패:', error);
        
        // 에러가 발생해도 로컬 정리
        localStorage.removeItem('current_org');
        localStorage.removeItem('my_role');
        
        showMessage('로그아웃되었습니다 (세션 만료)', 'success');
    }
};

// 초기화
document.addEventListener('DOMContentLoaded', async () => {
    if (!initSupabase()) {
        return;
    }
    
    // 🆕 프로필 모듈 초기화
    if (typeof initProfileModule === 'function') {
        initProfileModule();  // 🔥 전역 supabaseClient 사용
    }
    
    // 🔥 이미 로그인되어 있는지 확인 (상태만 표시, 자동 리디렉션 X)
    await checkExistingSessionWithUI();
    
    // 🔥 초기 탭 설정
    const isRecoveryMode = checkPasswordRecoveryMode();
    if (!isRecoveryMode) {
        switchAuthTab('login');
    }
    
    // 🔥 폼 이벤트 리스너 (onclick이 아닌 addEventListener)
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');
    
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    if (signupForm) {
        signupForm.addEventListener('submit', handleSignup);
    }
    
    const resetRequestForm = document.getElementById('reset-request-form');
    if (resetRequestForm) {
        resetRequestForm.addEventListener('submit', handlePasswordResetRequest);
    }
    
    const resetPasswordForm = document.getElementById('reset-password-form');
    if (resetPasswordForm) {
        resetPasswordForm.addEventListener('submit', handlePasswordUpdate);
    }
});
