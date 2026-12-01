// ==================== 조직 설정 페이지 (OWNER/ADMIN 전용) ====================

/**
 * 조직 설정 메인 뷰
 */
async function renderOrgSettings() {
    // 권한 확인 (회장 전용)
    if (MY_ROLE !== 'OWNER') {
        return `
            <div class="text-center py-20">
                <div class="text-6xl mb-4">🔒</div>
                <h2 class="text-2xl font-bold text-gray-900 mb-2">접근 권한 없음</h2>
                <p class="text-gray-600">조직 설정은 회장(OWNER)만 접근할 수 있습니다.</p>
            </div>
        `;
    }
    
    // 로딩 표시
    try {
        // 현재 조직 정보 가져오기
        if (!CURRENT_ORG) {
            return `
                <div class="text-center py-20">
                    <div class="text-6xl mb-4">⚠️</div>
                    <p class="text-gray-600">조직 정보를 찾을 수 없습니다</p>
                </div>
            `;
        }
        
        const org = CURRENT_ORG;
        const isOwner = MY_ROLE === 'OWNER';
        
        return `
            <div class="max-w-4xl mx-auto space-y-6">
                <!-- 헤더 -->
                <div class="bg-gradient-to-r from-amber-50 to-amber-100 rounded-2xl p-8 border border-amber-200">
                    <div class="flex items-center gap-4 mb-4">
                        <div class="w-16 h-16 bg-white rounded-xl flex items-center justify-center text-3xl border-2 border-amber-200 shadow-sm">
                            🏛️
                        </div>
                        <div class="flex-1">
                            <h1 class="text-3xl font-black text-gray-900">${escapeHtml(org.org_name || '조직명 없음')}</h1>
                            <p class="text-gray-600">${escapeHtml(org.school_name || '')}</p>
                        </div>
                        <div class="px-4 py-2 bg-amber-200 text-amber-900 rounded-xl font-bold text-sm">
                            ${MY_ROLE === 'OWNER' ? '회장' : '관리자'}
                        </div>
                    </div>
                    ${org.term_number ? `<p class="text-gray-700"><strong>기수:</strong> ${org.term_number}대</p>` : ''}
                    ${org.start_date ? `<p class="text-gray-700"><strong>임기:</strong> ${org.start_date} ~ ${org.end_date || '진행중'}</p>` : ''}
                </div>
                
                <!-- 기본 정보 수정 -->
                <div class="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                    <div class="p-6 border-b bg-gray-50">
                        <h3 class="text-lg font-bold text-gray-900 flex items-center gap-2">
                            ${icon('settings', 20)}
                            기본 정보
                        </h3>
                    </div>
                    <div class="p-6">
                        <form id="org-edit-form" class="space-y-4">
                            <!-- 조직명 -->
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    조직명 <span class="text-red-500">*</span>
                                </label>
                                <input 
                                    type="text" 
                                    id="org-name" 
                                    value="${escapeHtml(org.org_name || '')}" 
                                    required
                                    class="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-primary outline-none transition-colors"
                                    placeholder="제34대 총학생회"
                                />
                            </div>
                            
                            <!-- 학교명 -->
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    학교명 <span class="text-red-500">*</span>
                                </label>
                                <input 
                                    type="text" 
                                    id="org-school" 
                                    value="${escapeHtml(org.school_name || '')}" 
                                    required
                                    class="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-primary outline-none transition-colors"
                                    placeholder="○○대학교"
                                />
                            </div>
                            
                            <!-- 기수 -->
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    기수
                                </label>
                                <input 
                                    type="number" 
                                    id="org-term" 
                                    value="${org.term_number || ''}" 
                                    class="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-primary outline-none transition-colors"
                                    placeholder="34"
                                    min="1"
                                />
                            </div>
                            
                            <!-- 임기 시작일 -->
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    임기 시작일
                                </label>
                                <input 
                                    type="date" 
                                    id="org-start-date" 
                                    value="${org.start_date || ''}" 
                                    class="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-primary outline-none transition-colors"
                                />
                            </div>
                            
                            <!-- 임기 종료일 -->
                            <div>
                                <label class="block text-sm font-semibold text-gray-700 mb-2">
                                    임기 종료일
                                </label>
                                <input 
                                    type="date" 
                                    id="org-end-date" 
                                    value="${org.end_date || ''}" 
                                    class="w-full px-4 py-3 rounded-xl border-2 border-gray-200 focus:border-primary outline-none transition-colors"
                                />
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
                            <div id="org-edit-message" class="hidden"></div>
                        </form>
                    </div>
                </div>
                
                <!-- 조직 통계 -->
                <div class="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                    <div class="p-6 border-b bg-gray-50">
                        <h3 class="text-lg font-bold text-gray-900 flex items-center gap-2">
                            ${icon('barChart', 20)}
                            조직 통계
                        </h3>
                    </div>
                    <div class="p-6">
                        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div class="bg-primary-50 p-4 rounded-xl border border-primary-100">
                                <p class="text-xs text-primary-700 font-bold mb-1">조직원 수</p>
                                <p class="text-2xl font-black text-primary-900" id="stat-members">-</p>
                            </div>
                            <div class="bg-blue-50 p-4 rounded-xl border border-blue-100">
                                <p class="text-xs text-blue-700 font-bold mb-1">파일 수</p>
                                <p class="text-2xl font-black text-blue-900" id="stat-files">-</p>
                            </div>
                            <div class="bg-green-50 p-4 rounded-xl border border-green-100">
                                <p class="text-xs text-green-700 font-bold mb-1">이벤트 수</p>
                                <p class="text-2xl font-black text-green-900" id="stat-events">-</p>
                            </div>
                            <div class="bg-amber-50 p-4 rounded-xl border border-amber-100">
                                <p class="text-xs text-amber-700 font-bold mb-1">예산 거래</p>
                                <p class="text-2xl font-black text-amber-900" id="stat-transactions">-</p>
                            </div>
                        </div>
                    </div>
                </div>
                
                ${isOwner ? `
                    <!-- 위험 영역 (OWNER만) -->
                    <div class="bg-red-50 rounded-2xl border border-red-200 p-6">
                        <h3 class="text-lg font-bold text-red-900 mb-4 flex items-center gap-2">
                            ${icon('alertTriangle', 20)}
                            위험 영역
                        </h3>
                        <p class="text-sm text-red-700 mb-4">
                            조직을 삭제하면 모든 데이터(파일, 이벤트, 예산 등)가 영구적으로 삭제되며 복구할 수 없습니다.
                        </p>
                        <button 
                            onclick="confirmDeleteOrg()" 
                            class="px-6 py-3 bg-red-600 text-white rounded-xl font-semibold hover:bg-red-700 transition-colors"
                        >
                            조직 삭제
                        </button>
                    </div>
                ` : ''}
            </div>
        `;
        
    } catch (error) {
        console.error('조직 설정 렌더링 실패:', error);
        return `
            <div class="text-center py-20">
                <div class="text-6xl mb-4">❌</div>
                <p class="text-gray-600">조직 정보를 불러올 수 없습니다</p>
                <p class="text-sm text-gray-500 mt-2">${escapeHtml(error.message)}</p>
            </div>
        `;
    }
}

/**
 * 조직 정보 수정 폼 제출 처리
 */
async function handleOrgEdit(e) {
    e.preventDefault();
    
    const nameInput = document.getElementById('org-name');
    const schoolInput = document.getElementById('org-school');
    const termInput = document.getElementById('org-term');
    const startDateInput = document.getElementById('org-start-date');
    const endDateInput = document.getElementById('org-end-date');
    const messageEl = document.getElementById('org-edit-message');
    const submitBtn = e.target.querySelector('button[type="submit"]');
    
    const orgName = nameInput?.value.trim();
    const schoolName = schoolInput?.value.trim();
    const termNumber = termInput?.value ? parseInt(termInput.value) : null;
    const startDate = startDateInput?.value || null;
    const endDate = endDateInput?.value || null;
    
    if (!orgName || orgName.length < 2) {
        showMessage(messageEl, '조직명은 2자 이상이어야 합니다', 'error');
        return;
    }
    
    if (!schoolName || schoolName.length < 2) {
        showMessage(messageEl, '학교명은 2자 이상이어야 합니다', 'error');
        return;
    }
    
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '저장 중...';
    }
    
    try {
        if (!CURRENT_ORG) throw new Error('조직 정보를 찾을 수 없습니다');
        
        const { data, error } = await window.supabaseClient
            .from('orgs')
            .update({
                org_name: orgName,
                school_name: schoolName,
                term_number: termNumber,
                start_date: startDate,
                end_date: endDate
            })
            .eq('id', CURRENT_ORG.id)
            .select()
            .single();
        
        if (error) throw error;
        
        // 전역 CURRENT_ORG 업데이트
        CURRENT_ORG = { ...CURRENT_ORG, ...data };
        
        // 캐시 업데이트
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (session) {
            const cached = JSON.parse(localStorage.getItem(`org_${session.user.id}`) || '{}');
            cached.currentOrg = CURRENT_ORG;
            cached.timestamp = Date.now();
            localStorage.setItem(`org_${session.user.id}`, JSON.stringify(cached));
        }
        
        showMessage(messageEl, '✅ 조직 정보가 저장되었습니다', 'success');
        
        // UI 업데이트
        setTimeout(() => {
            renderMainContent();
            renderNavMenu();
        }, 1000);
        
    } catch (error) {
        console.error('조직 정보 저장 실패:', error);
        showMessage(messageEl, `저장 실패: ${error.message}`, 'error');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = '저장하기';
        }
    }
}

/**
 * 조직 통계 로드
 */
async function loadOrgStats() {
    if (!CURRENT_ORG) return;
    
    const orgId = CURRENT_ORG.id;
    
    try {
        // 조직원 수
        const { data: members } = await window.supabaseClient
            .from('org_memberships')
            .select('user_id', { count: 'exact' })
            .eq('org_id', orgId)
            .eq('status', 'APPROVED');
        
        // 파일 수
        const { data: files } = await window.supabaseClient
            .from('files')
            .select('id', { count: 'exact' })
            .eq('org_id', orgId);
        
        // 이벤트 수
        const { data: events } = await window.supabaseClient
            .from('events')
            .select('id', { count: 'exact' })
            .eq('org_id', orgId);
        
        // 거래 수
        const { data: transactions } = await window.supabaseClient
            .from('financial_transactions')
            .select('id', { count: 'exact' })
            .eq('org_id', orgId);
        
        // UI 업데이트
        const membersStat = document.getElementById('stat-members');
        const filesStat = document.getElementById('stat-files');
        const eventsStat = document.getElementById('stat-events');
        const transactionsStat = document.getElementById('stat-transactions');
        
        if (membersStat) membersStat.textContent = (members?.length || 0).toLocaleString();
        if (filesStat) filesStat.textContent = (files?.length || 0).toLocaleString();
        if (eventsStat) eventsStat.textContent = (events?.length || 0).toLocaleString();
        if (transactionsStat) transactionsStat.textContent = (transactions?.length || 0).toLocaleString();
        
    } catch (error) {
        console.error('조직 통계 로드 실패:', error);
    }
}

/**
 * 조직 삭제 확인 (OWNER만)
 */
function confirmDeleteOrg() {
    if (!CURRENT_ORG) return;
    
    const orgName = CURRENT_ORG.org_name;
    
    if (confirm(`⚠️ 정말로 "${orgName}" 조직을 삭제하시겠습니까?\n\n모든 데이터가 영구적으로 삭제되며 복구할 수 없습니다.`)) {
        const confirmText = prompt('조직 삭제를 진행하려면 조직명을 정확히 입력하세요:\n\n' + orgName);
        
        if (confirmText === orgName) {
            handleDeleteOrg();
        } else if (confirmText !== null) {
            alert('조직명이 일치하지 않습니다. 삭제가 취소되었습니다.');
        }
    }
}

/**
 * 조직 삭제 처리 (OWNER만)
 */
async function handleDeleteOrg() {
    if (!CURRENT_ORG) return;
    if (MY_ROLE !== 'OWNER') {
        alert('조직 삭제는 회장(OWNER)만 가능합니다.');
        return;
    }
    
    try {
        const { error } = await window.supabaseClient
            .from('orgs')
            .delete()
            .eq('id', CURRENT_ORG.id);
        
        if (error) throw error;
        
        alert('✅ 조직이 삭제되었습니다. 온보딩 페이지로 이동합니다.');
        
        // 캐시 삭제
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (session) {
            localStorage.removeItem(`org_${session.user.id}`);
        }
        
        // 온보딩 페이지로 이동
        window.location.href = 'onboarding.html';
        
    } catch (error) {
        console.error('조직 삭제 실패:', error);
        alert(`조직 삭제 실패: ${error.message}`);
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
    window.renderOrgSettings = renderOrgSettings;
    window.handleOrgEdit = handleOrgEdit;
    window.loadOrgStats = loadOrgStats;
    window.confirmDeleteOrg = confirmDeleteOrg;
}
