// ==================== APPROVAL MANAGEMENT RENDERING ====================

/**
 * 승인 관리 화면 렌더링 (OWNER/ADMIN 전용)
 */
async function renderApprovalManagement() {
    try {
        // 🔥 성능 개선: 전역 변수 사용 (DB 재조회 X)
        if (!CURRENT_ORG) {
            return `
                <div class="text-center py-20">
                    <div class="text-6xl mb-4">🏛️</div>
                    <h3 class="text-xl font-bold text-gray-900 mb-2">조직이 없습니다</h3>
                    <p class="text-gray-600">승인 관리를 사용하려면 조직에 가입해주세요.</p>
                </div>
            `;
        }
        
        // 권한 확인 (회장만)
        if (MY_ROLE !== 'OWNER') {
            return `
                <div class="text-center py-20">
                    <div class="text-6xl mb-4">🔒</div>
                    <h3 class="text-xl font-bold text-gray-900 mb-2">권한이 없습니다</h3>
                    <p class="text-gray-600">승인 관리는 회장만 사용할 수 있습니다.</p>
                </div>
            `;
        }
        
        // 승인 대기 목록 조회
        const pendingApps = await MembershipApi.listPendingApplications(CURRENT_ORG.id); // ✅ 수정
        
        return `
            <div class="mb-8">
                <h2 class="text-2xl font-bold text-gray-900 mb-2">승인 관리</h2>
                <p class="text-gray-600">${CURRENT_ORG.org_name} - 가입 신청 승인/거절</p>
            </div>
            
            ${pendingApps.length === 0 ? `
                <div class="text-center py-20 bg-white rounded-2xl border border-gray-200">
                    <div class="text-6xl mb-4">✅</div>
                    <h3 class="text-xl font-bold text-gray-900 mb-2">승인 대기 중인 신청이 없습니다</h3>
                    <p class="text-gray-600">새로운 가입 신청이 들어오면 여기에 표시됩니다.</p>
                </div>
            ` : `
                <div class="space-y-4">
                    ${pendingApps.map(app => renderPendingApplication(app)).join('')}
                </div>
            `}
        `;
        
    } catch (error) {
        console.error('승인 관리 화면 렌더링 실패:', error);
        return `
            <div class="text-center py-20">
                <div class="text-6xl mb-4">❌</div>
                <h3 class="text-xl font-bold text-gray-900 mb-2">오류 발생</h3>
                <p class="text-gray-600">${error.message || '승인 관리 화면을 불러오지 못했습니다'}</p>
            </div>
        `;
    }
}

/**
 * 개별 승인 대기 신청 렌더링
 */
function renderPendingApplication(app) {
    const displayName = app.profiles?.display_name || '알 수 없음';
    const joinedAt = new Date(app.joined_at).toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
    
    return `
        <div class="bg-white rounded-2xl border border-gray-200 p-6 hover:shadow-lg transition">
            <div class="flex items-start justify-between">
                <div class="flex-1">
                    <div class="flex items-center gap-3 mb-3">
                        <div class="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-primary-light flex items-center justify-center text-white font-bold text-lg">
                            ${displayName.charAt(0)}
                        </div>
                        <div>
                            <h3 class="text-lg font-bold text-gray-900">${escapeHtml(displayName)}</h3>
                            <p class="text-sm text-gray-500">신청 시각: ${joinedAt}</p>
                        </div>
                    </div>
                    
                    <div class="flex items-center gap-2 text-sm text-gray-600">
                        <span class="px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full font-semibold">
                            승인 대기
                        </span>
                        <span>·</span>
                        <span>역할: 멤버</span>
                    </div>
                </div>
                
                <div class="flex gap-2">
                    <button 
                        onclick="handleApproveMembership('${app.id}', '${escapeHtml(displayName)}')"
                        class="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-semibold rounded-lg transition flex items-center gap-2">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="20 6 9 17 4 12"/>
                        </svg>
                        승인
                    </button>
                    <button 
                        onclick="handleRejectMembership('${app.id}', '${escapeHtml(displayName)}')"
                        class="px-4 py-2 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-lg transition flex items-center gap-2">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"/>
                            <line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                        거절
                    </button>
                </div>
            </div>
        </div>
    `;
}

/**
 * 멤버십 승인 처리
 */
async function handleApproveMembership(membershipId, displayName) {
    if (!confirm(`"${displayName}"님의 가입 신청을 승인하시겠습니까?`)) {
        return;
    }
    
    try {
        await MembershipApi.approve(membershipId); // ✅ 수정
        
        alert('승인이 완료되었습니다.');
        
        // 승인 관리 화면 새로고침
        switchTab('approval');
        
    } catch (error) {
        console.error('승인 실패:', error);
        alert('승인에 실패했습니다: ' + (error.message || '알 수 없는 오류'));
    }
}

/**
 * 멤버십 거절 처리
 */
async function handleRejectMembership(membershipId, displayName) {
    if (!confirm(`"${displayName}"님의 가입 신청을 거절하시겠습니까?`)) {
        return;
    }
    
    try {
        await MembershipApi.reject(membershipId); // ✅ 수정
        
        alert('거절이 완료되었습니다.');
        
        // 승인 관리 화면 새로고침
        switchTab('approval');
        
    } catch (error) {
        console.error('거절 실패:', error);
        alert('거절에 실패했습니다: ' + (error.message || '알 수 없는 오류'));
    }
}

// 전역 노출
window.handleApproveMembership = handleApproveMembership;
window.handleRejectMembership = handleRejectMembership;
