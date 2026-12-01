// ==================== MEMBERS MANAGEMENT RENDERING ====================

/**
 * 조직원 관리 화면 렌더링 (OWNER/ADMIN 전용)
 */
async function renderMembersManagement() {
    try {
        // 권한 확인
        if (!CURRENT_ORG) {
            return `
                <div class="text-center py-20">
                    <div class="text-6xl mb-4">🏛️</div>
                    <h3 class="text-xl font-bold text-gray-900 mb-2">조직이 없습니다</h3>
                    <p class="text-gray-600">조직원 관리를 사용하려면 조직에 가입해주세요.</p>
                </div>
            `;
        }
        
        if (MY_ROLE !== 'OWNER') {
            return `
                <div class="text-center py-20">
                    <div class="text-6xl mb-4">🔒</div>
                    <h3 class="text-xl font-bold text-gray-900 mb-2">권한이 없습니다</h3>
                    <p class="text-gray-600">조직원 관리는 회장만 사용할 수 있습니다.</p>
                </div>
            `;
        }
        
        // 조직원 목록 조회
        const members = await MembershipApi.listApprovedMembers(CURRENT_ORG.id); // ✅ 수정
        
        // 배열 확인
        if (!Array.isArray(members)) {
            console.error('❌ members가 배열이 아닙니다:', members);
            return `
                <div class="text-center py-20">
                    <div class="text-6xl mb-4">❌</div>
                    <h3 class="text-xl font-bold text-gray-900 mb-2">데이터 오류</h3>
                    <p class="text-gray-600">조직원 정보를 불러올 수 없습니다.</p>
                </div>
            `;
        }
        
        // 역할별로 그룹화
        const owner = members.filter(m => m.role === 'OWNER');
        const users = members.filter(m => m.role === 'ADMIN' || m.role === 'MEMBER');  // 임원 = 일반 사용자
        const orgTerm = CURRENT_ORG.term_number ? `${CURRENT_ORG.term_number}대` : '기수 미지정';
        const orgDuration = CURRENT_ORG.start_date && CURRENT_ORG.end_date
            ? `${CURRENT_ORG.start_date} ~ ${CURRENT_ORG.end_date}`
            : (CURRENT_ORG.start_date || CURRENT_ORG.end_date || '임기 정보 없음');
        
        return `
            <div class="mb-8">
                <div class="flex items-center justify-between mb-4">
                    <div>
                        <h2 class="text-2xl font-bold text-gray-900 mb-2">조직원 관리</h2>
                        <p class="text-gray-600">${CURRENT_ORG.school_name} · ${CURRENT_ORG.org_name}</p>
                    </div>
                </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                <div class="bg-white rounded-2xl border border-gray-200 p-5">
                    <p class="text-sm text-gray-500 mb-1">조직명</p>
                    <p class="text-lg font-bold text-gray-900">${escapeHtml(CURRENT_ORG.org_name || '-')}</p>
                </div>
                <div class="bg-white rounded-2xl border border-gray-200 p-5">
                    <p class="text-sm text-gray-500 mb-1">학교 / 기수</p>
                    <p class="text-lg font-bold text-gray-900">${escapeHtml(CURRENT_ORG.school_name || '-')}</p>
                    <p class="text-sm text-gray-500 mt-1">${escapeHtml(orgTerm)}</p>
                </div>
                <div class="bg-white rounded-2xl border border-gray-200 p-5">
                    <p class="text-sm text-gray-500 mb-1">임기</p>
                    <p class="text-lg font-bold text-gray-900">${escapeHtml(orgDuration)}</p>
                </div>
                <div class="bg-white rounded-2xl border border-gray-200 p-5">
                    <p class="text-sm text-gray-500 mb-1">조직원 현황</p>
                    <p class="text-lg font-bold text-gray-900">총 ${members.length}명</p>
                    <p class="text-sm text-gray-500 mt-1">회장 ${owner.length}명 · 임원 ${users.length}명</p>
                </div>
            </div>
            
            <!-- 회장 -->
            ${owner.length > 0 ? `
                <div class="mb-6">
                    <h3 class="text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
                        <span class="w-2 h-2 bg-gray-900 rounded-full"></span>
                        회장 (${owner.length})
                    </h3>
                    <div class="space-y-3">
                        ${owner.map(member => renderMemberCard(member)).join('')}
                    </div>
                </div>
            ` : ''}
            
            <!-- 임원 (일반 사용자) -->
            <div class="mb-6">
                <h3 class="text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
                    <span class="w-2 h-2 bg-gray-500 rounded-full"></span>
                    임원 (${users.length})
                </h3>
                <div class="space-y-3">
                    ${users.length > 0 
                        ? users.map(member => renderMemberCard(member)).join('')
                        : '<p class="text-gray-500 text-center py-8">임원이 없습니다</p>'
                    }
                </div>
            </div>
        `;
        
    } catch (error) {
        console.error('조직원 관리 화면 렌더링 실패:', error);
        return `
            <div class="text-center py-20">
                <div class="text-6xl mb-4">❌</div>
                <h3 class="text-xl font-bold text-gray-900 mb-2">오류 발생</h3>
                <p class="text-gray-600">${error.message || '조직원 목록을 불러오지 못했습니다'}</p>
            </div>
        `;
    }
}

/**
 * 개별 조직원 카드 렌더링
 */
function renderMemberCard(member) {
    const displayName = member.profiles?.display_name || '(이름 미입력)';
    const joinedAt = new Date(member.joined_at).toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
    
    const roleLabels = {
        'OWNER': '회장',
        'ADMIN': '임원',
        'MEMBER': '임원'
    };
    
    const roleColors = {
        'OWNER': 'bg-gray-900 text-white border-gray-900', // ✅ 수정
        'ADMIN': 'bg-gray-100 text-gray-700 border-gray-200', // ✅ 수정
        'MEMBER': 'bg-gray-100 text-gray-700 border-gray-200' // ✅ 수정
    };
    
    const isMe = member.user_id === window.currentUserId;
    const isOwner = member.role === 'OWNER';
    const canManage = MY_ROLE === 'OWNER' && !isMe && !isOwner;
    
    return `
        <div class="bg-white rounded-2xl border border-gray-200 p-5 hover:shadow-lg transition">
            <div class="flex items-start justify-between gap-4">
                <div class="flex items-start gap-4 flex-1">
                    <!-- 아바타 -->
                    <div class="w-12 h-12 rounded-full bg-gray-900 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                        ${displayName.charAt(0)}
                    </div>
                    
                    <!-- 정보 -->
                    <div class="flex-1 min-w-0">
                        <div class="flex items-center gap-2 mb-2">
                            <h4 class="text-lg font-bold text-gray-900">${escapeHtml(displayName)}</h4>
                            ${isMe ? '<span class="px-2 py-0.5 bg-gray-100 text-gray-700 text-xs font-semibold rounded-full border border-gray-200">나</span>' : ''}
                        </div>
                        
                        <div class="flex flex-wrap items-center gap-2 text-sm text-gray-600 mb-2">
                            <span class="px-3 py-1 ${roleColors[member.role]} border rounded-full font-semibold">
                                ${roleLabels[member.role]}
                            </span>
                            <span>·</span>
                            <span>가입일: ${joinedAt}</span>
                        </div>
                        
                        ${member.approved_by ? `
                            <p class="text-xs text-gray-500">승인 시각: ${new Date(member.approved_at).toLocaleDateString('ko-KR')}</p>
                        ` : ''}
                    </div>
                </div>
                
                <!-- 액션 버튼 (회장만, 본인 제외, 임원만 제거 가능) -->
                ${canManage && (member.role === 'ADMIN' || member.role === 'MEMBER') ? `
                    <div class="flex gap-2 flex-shrink-0">
                        <button 
                            onclick="handlePromoteToOwner('${member.id}', '${escapeHtml(displayName)}')"
                            class="px-3 py-2 bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 font-medium rounded-lg transition text-sm flex items-center gap-1"
                            title="회장으로 승격">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 10l7-7m0 0l7 7m-7-7v18"/>
                            </svg>
                            회장 승격
                        </button>
                        
                        <button 
                            onclick="handleRemoveMember('${member.id}', '${escapeHtml(displayName)}')"
                            class="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 font-medium rounded-lg transition text-sm flex items-center gap-1"
                            title="조직에서 제거">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                            </svg>
                            제거
                        </button>
                    </div>
                ` : ''}
            </div>
        </div>
    `;
}

// ==================== 조직원 관리 액션 핸들러 ====================

/**
 * 회장으로 승격 (본인은 임원으로 강등)
 */
window.handlePromoteToOwner = async function(membershipId, displayName) {
    if (!confirm(`⚠️ ${displayName}님을 회장으로 승격하시겠습니까?\n\n회장 권한이 ${displayName}님에게 넘어가고, 귀하는 임원이 됩니다.`)) {
        return;
    }
    
    try {
        // 1. 현재 회장(나) 찾기
        const myMembership = await MembershipApi.getCurrentUserMembership(CURRENT_ORG.id); // ✅ 수정
        
        // 2. 나를 임원으로 강등
        await MembershipApi.changeRole(myMembership.id, 'ADMIN'); // ✅ 수정
        
        // 3. 상대방을 회장으로 승격
        await MembershipApi.changeRole(membershipId, 'OWNER'); // ✅ 수정
        
        alert(`✅ ${displayName}님이 회장이 되었습니다.\n귀하는 임원으로 변경되었습니다.`);
        
        // 전체 페이지 새로고침 (권한 변경)
        window.location.reload();
        
    } catch (error) {
        console.error('회장 승격 실패:', error);
        alert('회장 승격에 실패했습니다: ' + error.message);
    }
};

/**
 * 조직원 제거
 */
window.handleRemoveMember = async function(membershipId, displayName) {
    if (!confirm(`⚠️ ${displayName}님을 조직에서 제거하시겠습니까?\n\n이 작업은 되돌릴 수 없습니다.`)) {
        return;
    }
    
    try {
        await MembershipApi.remove(membershipId); // ✅ 수정
        alert(`✅ ${displayName}님이 조직에서 제거되었습니다`);
        
        // 화면 새로고침
        await renderMainContent();
        
    } catch (error) {
        console.error('제거 실패:', error);
        alert('제거에 실패했습니다: ' + error.message);
    }
};
