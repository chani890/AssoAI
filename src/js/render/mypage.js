// ==================== 마이페이지 렌더링 ====================

/**
 * 마이페이지 메인 뷰
 */
async function renderMyPage() {
    // 로딩 표시
    const loadingHtml = `
        <div class="text-center py-20">
            <div class="text-6xl mb-4">👤</div>
            <p class="text-gray-600">프로필 정보 로딩 중...</p>
        </div>
    `;
    
    try {
        // 현재 사용자 정보 가져오기
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (!session) {
            return `<div class="text-center py-20">
                <div class="text-6xl mb-4">🔒</div>
                <p class="text-gray-600">로그인이 필요합니다</p>
            </div>`;
        }
        
        const user = session.user;
        
        // 프로필 정보 가져오기
        const profile = await window.getMyProfile();
        
        if (!profile) {
            return `<div class="text-center py-20">
                <div class="text-6xl mb-4">⚠️</div>
                <p class="text-gray-600">프로필을 찾을 수 없습니다</p>
            </div>`;
        }
        
        return `
            <div class="max-w-4xl mx-auto space-y-6">
                <!-- 헤더 -->
                <div class="bg-gradient-to-r from-primary-50 to-primary-100 rounded-2xl p-8 border border-primary-200">
                    <div class="flex items-center gap-6">
                        <div class="w-24 h-24 bg-white rounded-full flex items-center justify-center text-4xl border-4 border-white shadow-lg">
                            ${profile.avatar_url ? `<img src="${profile.avatar_url}" alt="프로필 사진" class="w-full h-full rounded-full object-cover">` : '👤'}
                        </div>
                        <div class="flex-1">
                            <h1 class="text-3xl font-black text-gray-900 mb-2">${escapeHtml(profile.display_name || '이름 없음')}</h1>
                            <p class="text-gray-600 flex items-center gap-2">
                                ${icon('mail', 18)}
                                ${escapeHtml(user.email)}
                            </p>
                            ${profile.bio ? `<p class="text-gray-700 mt-2">${escapeHtml(profile.bio)}</p>` : ''}
                        </div>
                    </div>
                </div>
                
                <!-- 프로필 정보 수정 -->
                <div class="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                    <div class="p-6 border-b bg-gray-50">
                        <h3 class="text-lg font-bold text-gray-900 flex items-center gap-2">
                            ${icon('user', 20)}
                            프로필 정보
                        </h3>
                    </div>
                    <div class="p-6">
                        <form id="profile-edit-form" class="space-y-4">
                            <!-- 이름 -->
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    이름 <span class="text-red-500">*</span>
                                </label>
                                <input 
                                    type="text" 
                                    id="profile-name" 
                                    value="${escapeHtml(profile.display_name || '')}" 
                                    required
                                    class="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-primary outline-none transition-colors"
                                    placeholder="홍길동"
                                />
                            </div>
                            
                            <!-- 학번/사번 -->
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    학번/사번
                                </label>
                                <input 
                                    type="text" 
                                    id="profile-student-id" 
                                    value="${escapeHtml(profile.student_id || '')}" 
                                    class="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-primary outline-none transition-colors"
                                    placeholder="2024123456"
                                />
                            </div>
                            
                            <!-- 학과/소속 -->
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    학과/소속
                                </label>
                                <input 
                                    type="text" 
                                    id="profile-major" 
                                    value="${escapeHtml(profile.major || '')}" 
                                    class="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-primary outline-none transition-colors"
                                    placeholder="컴퓨터공학과"
                                />
                            </div>
                            
                            <!-- 전화번호 -->
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    전화번호
                                </label>
                                <input 
                                    type="tel" 
                                    id="profile-phone" 
                                    value="${escapeHtml(profile.phone || '')}" 
                                    class="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-primary outline-none transition-colors"
                                    placeholder="010-1234-5678"
                                />
                            </div>
                            
                            <!-- 자기소개 -->
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    자기소개
                                </label>
                                <textarea 
                                    id="profile-bio" 
                                    rows="3"
                                    class="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-primary outline-none transition-colors resize-none"
                                    placeholder="간단한 자기소개를 입력하세요"
                                >${escapeHtml(profile.bio || '')}</textarea>
                            </div>
                            
                            <!-- 저장 버튼 -->
                            <div class="flex gap-3 pt-4">
                                <button 
                                    type="submit" 
                                    class="flex-1 px-6 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary-dark transition-colors"
                                >
                                    저장하기
                                </button>
                            </div>
                            
                            <!-- 메시지 -->
                            <div id="profile-edit-message" class="hidden"></div>
                        </form>
                    </div>
                </div>
                
                <!-- 계정 설정 -->
                <div class="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                    <div class="p-6 border-b bg-gray-50">
                        <h3 class="text-lg font-bold text-gray-900 flex items-center gap-2">
                            ${icon('settings', 20)}
                            계정 설정
                        </h3>
                    </div>
                    <div class="p-6 space-y-4">
                        <!-- 이메일 (읽기 전용) -->
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                이메일 (변경 불가)
                            </label>
                            <input 
                                type="email" 
                                value="${escapeHtml(user.email)}" 
                                disabled
                                class="w-full px-4 py-3 rounded-xl border-2 border-gray-200 bg-gray-50 text-gray-500 cursor-not-allowed"
                            />
                        </div>
                        
                        <!-- 비밀번호 변경 -->
                        <div>
                            <button 
                                onclick="showPasswordChangeModal()" 
                                class="px-6 py-3 bg-gray-100 text-gray-700 rounded-xl font-semibold hover:bg-gray-200 transition-colors"
                            >
                                비밀번호 변경
                            </button>
                        </div>
                    </div>
                </div>
                
                <!-- 위험 영역 -->
                <div class="bg-red-50 rounded-2xl border border-red-200 p-6">
                    <h3 class="text-lg font-bold text-red-900 mb-4 flex items-center gap-2">
                        ${icon('alertTriangle', 20)}
                        위험 영역
                    </h3>
                    <p class="text-sm text-red-700 mb-4">
                        계정을 삭제하면 모든 데이터가 영구적으로 삭제되며 복구할 수 없습니다.
                    </p>
                    <button 
                        onclick="confirmDeleteAccount()" 
                        class="px-6 py-3 bg-red-600 text-white rounded-xl font-semibold hover:bg-red-700 transition-colors"
                    >
                        계정 삭제
                    </button>
                </div>
            </div>
        `;
        
    } catch (error) {
        console.error('마이페이지 렌더링 실패:', error);
        return `
            <div class="text-center py-20">
                <div class="text-6xl mb-4">❌</div>
                <p class="text-gray-600">프로필을 불러올 수 없습니다</p>
                <p class="text-sm text-gray-500 mt-2">${escapeHtml(error.message)}</p>
            </div>
        `;
    }
}

/**
 * 프로필 수정 폼 제출 처리
 */
async function handleProfileEdit(e) {
    e.preventDefault();
    
    const nameInput = document.getElementById('profile-name');
    const studentIdInput = document.getElementById('profile-student-id');
    const majorInput = document.getElementById('profile-major');
    const phoneInput = document.getElementById('profile-phone');
    const bioInput = document.getElementById('profile-bio');
    const messageEl = document.getElementById('profile-edit-message');
    const submitBtn = e.target.querySelector('button[type="submit"]');
    
    const displayName = nameInput?.value.trim();
    const studentId = studentIdInput?.value.trim();
    const major = majorInput?.value.trim();
    const phone = phoneInput?.value.trim();
    const bio = bioInput?.value.trim();
    
    if (!displayName || displayName.length < 2) {
        showMessage(messageEl, '이름은 2자 이상이어야 합니다', 'error');
        return;
    }
    
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '저장 중...';
    }
    
    try {
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (!session) throw new Error('로그인이 필요합니다');
        
        const { data, error } = await window.supabaseClient
            .from('profiles')
            .update({
                display_name: displayName,
                student_id: studentId || null,
                major: major || null,
                phone: phone || null,
                bio: bio || null
            })
            .eq('user_id', session.user.id)
            .select()
            .single();
        
        if (error) throw error;
        
        showMessage(messageEl, '✅ 프로필이 저장되었습니다', 'success');
        
        // 네비게이션 업데이트 (이름이 변경되었을 수 있음)
        setTimeout(() => {
            renderMainContent();
        }, 1000);
        
    } catch (error) {
        console.error('프로필 저장 실패:', error);
        showMessage(messageEl, `저장 실패: ${error.message}`, 'error');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = '저장하기';
        }
    }
}

/**
 * 비밀번호 변경 모달 표시
 */
function showPasswordChangeModal() {
    const modal = document.createElement('div');
    modal.className = 'fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4';
    modal.id = 'password-change-modal';
    modal.innerHTML = `
        <div class="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl">
            <h3 class="text-2xl font-bold text-gray-900 mb-4">비밀번호 변경</h3>
            <form id="password-change-form" class="space-y-4">
                <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                        새 비밀번호
                    </label>
                    <input 
                        type="password" 
                        id="new-password" 
                        required
                        minlength="6"
                        class="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-primary outline-none"
                        placeholder="6자 이상"
                    />
                </div>
                <div>
                    <label class="block text-sm font-semibold text-gray-700 mb-2">
                        비밀번호 확인
                    </label>
                    <input 
                        type="password" 
                        id="confirm-password" 
                        required
                        minlength="6"
                        class="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-primary outline-none"
                        placeholder="비밀번호 재입력"
                    />
                </div>
                <div id="password-change-message" class="hidden"></div>
                <div class="flex gap-3 pt-4">
                    <button 
                        type="button" 
                        onclick="hidePasswordChangeModal()" 
                        class="flex-1 px-6 py-3 bg-gray-100 text-gray-700 rounded-xl font-semibold hover:bg-gray-200"
                    >
                        취소
                    </button>
                    <button 
                        type="submit" 
                        class="flex-1 px-6 py-3 bg-primary text-white rounded-xl font-semibold hover:bg-primary-dark"
                    >
                        변경
                    </button>
                </div>
            </form>
        </div>
    `;
    
    document.body.appendChild(modal);
    
    // 폼 이벤트 리스너
    document.getElementById('password-change-form').addEventListener('submit', handlePasswordChange);
}

/**
 * 비밀번호 변경 모달 숨김
 */
function hidePasswordChangeModal() {
    const modal = document.getElementById('password-change-modal');
    if (modal) modal.remove();
}

/**
 * 비밀번호 변경 처리
 */
async function handlePasswordChange(e) {
    e.preventDefault();
    
    const newPasswordInput = document.getElementById('new-password');
    const confirmPasswordInput = document.getElementById('confirm-password');
    const messageEl = document.getElementById('password-change-message');
    const submitBtn = e.target.querySelector('button[type="submit"]');
    
    const newPassword = newPasswordInput?.value;
    const confirmPassword = confirmPasswordInput?.value;
    
    if (newPassword !== confirmPassword) {
        showMessage(messageEl, '비밀번호가 일치하지 않습니다', 'error');
        return;
    }
    
    if (newPassword.length < 6) {
        showMessage(messageEl, '비밀번호는 6자 이상이어야 합니다', 'error');
        return;
    }
    
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '변경 중...';
    }
    
    try {
        const { error } = await window.supabaseClient.auth.updateUser({
            password: newPassword
        });
        
        if (error) throw error;
        
        showMessage(messageEl, '✅ 비밀번호가 변경되었습니다', 'success');
        
        setTimeout(() => {
            hidePasswordChangeModal();
        }, 2000);
        
    } catch (error) {
        console.error('비밀번호 변경 실패:', error);
        showMessage(messageEl, `변경 실패: ${error.message}`, 'error');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = '변경';
        }
    }
}

/**
 * 계정 삭제 확인
 */
function confirmDeleteAccount() {
    if (confirm('⚠️ 정말로 계정을 삭제하시겠습니까?\n\n모든 데이터가 영구적으로 삭제되며 복구할 수 없습니다.')) {
        if (confirm('⚠️ 최종 확인: 계정 삭제는 되돌릴 수 없습니다.\n\n계속하시겠습니까?')) {
            handleDeleteAccount();
        }
    }
}

/**
 * 계정 삭제 처리
 */
async function handleDeleteAccount() {
    try {
        // TODO: 계정 삭제 API 구현 필요
        alert('계정 삭제 기능은 관리자에게 문의해주세요.');
        
        // 실제 구현 시:
        // 1. Supabase Admin API로 user 삭제
        // 2. profiles, org_memberships 등 CASCADE 삭제
        // 3. 로그아웃 처리
        
    } catch (error) {
        console.error('계정 삭제 실패:', error);
        alert(`계정 삭제 실패: ${error.message}`);
    }
}

/**
 * 메시지 표시 헬퍼
 */
function showMessage(element, text, type = 'error') {
    if (!element) return;
    
    element.textContent = text;
    element.className = `p-4 rounded-xl text-sm font-medium ${
        type === 'error' 
            ? 'bg-red-50 text-red-700 border border-red-200' 
            : 'bg-green-50 text-green-700 border border-green-200'
    }`;
    element.classList.remove('hidden');
    
    if (type === 'success') {
        setTimeout(() => {
            element.classList.add('hidden');
        }, 3000);
    }
}

// 전역 노출
if (typeof window !== 'undefined') {
    window.renderMyPage = renderMyPage;
    window.handleProfileEdit = handleProfileEdit;
    window.showPasswordChangeModal = showPasswordChangeModal;
    window.hidePasswordChangeModal = hidePasswordChangeModal;
    window.confirmDeleteAccount = confirmDeleteAccount;
}
