// ==================== ORGANIZATION INFO RENDERING ====================

/**
 * 조직 정보 화면 렌더링 (모든 사용자)
 */
async function renderOrganizationInfo() {
    try {
        if (!CURRENT_ORG) {
            return `
                <div class="text-center py-20">
                    <div class="text-6xl mb-4">🏛️</div>
                    <h3 class="text-xl font-bold text-gray-900 mb-2">조직이 없습니다</h3>
                    <p class="text-gray-600">조직에 가입해주세요.</p>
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
        const users = members.filter(m => m.role === 'ADMIN' || m.role === 'MEMBER');
        
        return `
            <div class="mb-8">
                <div class="flex items-center justify-between mb-6">
                    <div>
                        <h2 class="text-2xl font-bold text-gray-900 mb-2">조직 정보</h2>
                        <p class="text-gray-600">${CURRENT_ORG.school_name} - ${CURRENT_ORG.org_name}</p>
                    </div>
                    <div class="text-right">
                        <p class="text-3xl font-bold text-primary">${members.length}<span class="text-lg text-gray-500">명</span></p>
                        <p class="text-sm text-gray-500">회장 ${owner.length}명 · 임원 ${users.length}명</p>
                    </div>
                </div>
            </div>
            
            <!-- 회장 -->
            ${owner.length > 0 ? `
                <div class="mb-6">
                    <h3 class="text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
                        <span class="w-2 h-2 bg-yellow-500 rounded-full"></span>
                        회장 (${owner.length})
                    </h3>
                    <div class="space-y-3">
                        ${owner.map(member => renderMemberInfoCard(member)).join('')}
                    </div>
                </div>
            ` : ''}
            
            <!-- 임원 -->
            <div class="mb-6">
                <h3 class="text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
                    <span class="w-2 h-2 bg-blue-500 rounded-full"></span>
                    임원 (${users.length})
                </h3>
                <div class="space-y-3">
                    ${users.length > 0 
                        ? users.map(member => renderMemberInfoCard(member)).join('')
                        : '<p class="text-gray-500 text-center py-8 bg-white rounded-xl">임원이 없습니다</p>'
                    }
                </div>
            </div>
        `;
        
    } catch (error) {
        console.error('조직 정보 화면 렌더링 실패:', error);
        return `
            <div class="text-center py-20">
                <div class="text-6xl mb-4">❌</div>
                <h3 class="text-xl font-bold text-gray-900 mb-2">오류 발생</h3>
                <p class="text-gray-600">${error.message || '조직 정보를 불러오지 못했습니다'}</p>
            </div>
        `;
    }
}

/**
 * 조직 정보용 멤버 카드 렌더링 (권한 버튼 없음)
 */
function renderMemberInfoCard(member) {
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
        'OWNER': 'bg-yellow-100 text-yellow-700 border-yellow-200',
        'ADMIN': 'bg-blue-100 text-blue-700 border-blue-200',
        'MEMBER': 'bg-blue-100 text-blue-700 border-blue-200'
    };
    
    const isMe = member.user_id === window.currentUserId;
    
    return `
        <div class="bg-white rounded-2xl border border-gray-200 p-5 hover:shadow-md transition">
            <div class="flex items-start gap-4">
                <!-- 아바타 -->
                <div class="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-primary-light flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                    ${displayName.charAt(0)}
                </div>
                
                <!-- 정보 -->
                <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2 mb-2">
                        <h4 class="text-lg font-bold text-gray-900">${escapeHtml(displayName)}</h4>
                        ${isMe ? '<span class="px-2 py-0.5 bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-full">나</span>' : ''}
                    </div>
                    
                    <div class="flex flex-wrap items-center gap-2 text-sm text-gray-600 mb-2">
                        <span class="px-3 py-1 ${roleColors[member.role]} border rounded-full font-semibold">
                            ${roleLabels[member.role]}
                        </span>
                        <span>·</span>
                        <span>가입일: ${joinedAt}</span>
                    </div>
                    
                    ${member.approved_at ? `
                        <p class="text-xs text-gray-500">승인일: ${new Date(member.approved_at).toLocaleDateString('ko-KR')}</p>
                    ` : ''}
                </div>
            </div>
        </div>
    `;
}
