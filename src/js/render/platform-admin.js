// ==================== PLATFORM ADMIN RENDERING ====================

function formatOrgRequestDate(value) {
    if (!value) return '-';
    return new Date(value).toLocaleString('ko-KR');
}

function getOrgRequestStatusMeta(status) {
    if (status === 'APPROVED') {
        return { label: '승인 완료', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    }
    if (status === 'REJECTED') {
        return { label: '반려', className: 'bg-red-50 text-red-700 border-red-200' };
    }
    return { label: '대기 중', className: 'bg-amber-50 text-amber-700 border-amber-200' };
}

function formatPlatformOrgType(orgType) {
    return escapeHtml(window.ORG_TYPES?.[orgType] || orgType || '-');
}

function groupOrganizationsBySchool(orgs) {
    return orgs.reduce((acc, org) => {
        const schoolName = org.school_name || '학교명 미입력';
        if (!acc[schoolName]) acc[schoolName] = [];
        acc[schoolName].push(org);
        return acc;
    }, {});
}

function renderPlatformAdminMetrics(requests, orgs) {
    const requestsEnabled = !!window.ENV?.PLATFORM_REQUESTS_ENABLED; // ✅ 수정
    const pendingRequests = requests.filter(request => request.status === 'PENDING');
    const groupedSchools = groupOrganizationsBySchool(orgs);
    const schoolCount = Object.keys(groupedSchools).length;
    
    return `
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="px-5 py-4 rounded-2xl bg-amber-50 border border-amber-100">
                <p class="text-xs font-bold text-amber-700 mb-1">대기 요청</p>
                <p class="text-3xl font-black text-amber-900">${requestsEnabled ? pendingRequests.length : '-'}</p>
            </div>
            <div class="px-5 py-4 rounded-2xl bg-indigo-50 border border-indigo-100">
                <p class="text-xs font-bold text-indigo-700 mb-1">등록 학교</p>
                <p class="text-3xl font-black text-indigo-900">${schoolCount}</p>
            </div>
            <div class="px-5 py-4 rounded-2xl bg-sky-50 border border-sky-100">
                <p class="text-xs font-bold text-sky-700 mb-1">등록 조직</p>
                <p class="text-3xl font-black text-sky-900">${orgs.length}</p>
            </div>
        </div>
    `;
}

function renderPlatformAdminRequestCard(request) {
    const statusMeta = getOrgRequestStatusMeta(request.status);
    
    return `
        <div class="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
            <div class="flex items-start justify-between gap-4 flex-wrap mb-4">
                <div>
                    <div class="flex items-center gap-2 mb-2 flex-wrap">
                        <span class="px-3 py-1 rounded-full text-xs font-bold border ${statusMeta.className}">
                            ${statusMeta.label}
                        </span>
                        <span class="text-xs text-gray-500">${formatOrgRequestDate(request.created_at)}</span>
                    </div>
                    <h3 class="text-xl font-black text-gray-900">${escapeHtml(request.school_name)} / ${escapeHtml(request.org_name)}</h3>
                    <p class="text-sm text-gray-600 mt-1">
                        신청자: ${escapeHtml(request.requester_display_name || '이름 미입력')}
                        ${request.requester_email ? `(${escapeHtml(request.requester_email)})` : ''}
                    </p>
                </div>
                ${request.status === 'PENDING' ? `
                    <div class="flex items-center gap-2">
                        <button onclick="handleApproveOrgCreationRequest('${request.id}')" class="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg text-sm font-semibold">
                            승인
                        </button>
                        <button onclick="handleRejectOrgCreationRequest('${request.id}')" class="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg text-sm font-semibold">
                            반려
                        </button>
                    </div>
                ` : ''}
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                <div class="bg-gray-50 rounded-xl p-4 border border-gray-100">
                    <p class="text-xs font-bold text-gray-500 mb-1">조직 유형</p>
                    <p class="font-semibold text-gray-900">${formatPlatformOrgType(request.org_type)}</p>
                </div>
                <div class="bg-gray-50 rounded-xl p-4 border border-gray-100">
                    <p class="text-xs font-bold text-gray-500 mb-1">기수</p>
                    <p class="font-semibold text-gray-900">${request.term_number || '-'}</p>
                </div>
                <div class="bg-gray-50 rounded-xl p-4 border border-gray-100">
                    <p class="text-xs font-bold text-gray-500 mb-1">처리 시각</p>
                    <p class="font-semibold text-gray-900">${request.approved_at ? formatOrgRequestDate(request.approved_at) : '-'}</p>
                </div>
            </div>
            ${request.review_note ? `
                <div class="mt-4 bg-gray-50 rounded-xl p-4 border border-gray-100">
                    <p class="text-xs font-bold text-gray-500 mb-1">검토 메모</p>
                    <p class="text-sm text-gray-700 whitespace-pre-line">${escapeHtml(request.review_note)}</p>
                </div>
            ` : ''}
        </div>
    `;
}

function renderPlatformOrgOverview(orgs) {
    const grouped = groupOrganizationsBySchool(orgs);
    const schoolNames = Object.keys(grouped);
    
    if (schoolNames.length === 0) {
        return `
            <div class="bg-white rounded-2xl border border-gray-200 p-10 text-center shadow-sm">
                <div class="text-5xl mb-4">🏫</div>
                <h3 class="text-xl font-bold text-gray-900 mb-2">등록된 조직이 없습니다</h3>
                <p class="text-gray-600">학생회 생성 요청을 승인하면 이 영역에 학교별 조직이 표시됩니다.</p>
            </div>
        `;
    }
    
    return `
        <div class="space-y-4">
            ${schoolNames.map((schoolName) => `
                <div class="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                    <div class="flex items-center justify-between gap-4 flex-wrap mb-4">
                        <div>
                            <h3 class="text-xl font-black text-gray-900">${escapeHtml(schoolName)}</h3>
                            <p class="text-sm text-gray-600 mt-1">등록 조직 ${grouped[schoolName].length}개</p>
                        </div>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        ${grouped[schoolName].map((org) => `
                            <div class="rounded-xl border border-gray-100 bg-gray-50 p-4">
                                <div class="flex items-center justify-between gap-3 mb-2">
                                    <h4 class="font-bold text-gray-900">${escapeHtml(org.org_name || '-')}</h4>
                                    <span class="px-2 py-1 rounded-lg bg-primary-50 text-primary-700 text-xs font-bold">
                                        ${formatPlatformOrgType(org.org_type)}
                                    </span>
                                </div>
                                <p class="text-sm text-gray-600">${org.term_number ? `${org.term_number}기` : '기수 미입력'}</p>
                                <p class="text-xs text-gray-500 mt-2">생성일 ${formatOrgRequestDate(org.created_at)}</p>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function renderPlatformOverviewSection(requests, orgs) {
    const requestsEnabled = !!window.ENV?.PLATFORM_REQUESTS_ENABLED; // ✅ 수정
    const pendingRequests = requests.filter(request => request.status === 'PENDING');
    return `
        <div class="space-y-6">
            ${renderPlatformAdminMetrics(requests, orgs)}
            <div class="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                <div class="flex items-center justify-between gap-4 flex-wrap mb-5">
                    <div>
                        <h3 class="text-xl font-black text-gray-900">학생회 생성 요청</h3>
                        <p class="text-sm text-gray-600 mt-1">${requestsEnabled ? `현재 대기 중인 요청 ${pendingRequests.length}건` : '기능 활성화 전까지 요청 현황은 표시되지 않습니다.'}</p>
                    </div>
                </div>
                ${!requestsEnabled ? `
                    <div class="p-10 text-center">
                        <div class="text-5xl mb-4">🛠️</div>
                        <h3 class="text-xl font-bold text-gray-900 mb-2">학생회 생성 요청 기능 준비 중</h3>
                        <p class="text-gray-600">\`org_creation_requests\` 테이블 마이그레이션 적용 후 활성화할 수 있습니다.</p>
                    </div>
                ` : requests.length === 0 ? `
                    <div class="p-10 text-center">
                        <div class="text-5xl mb-4">📭</div>
                        <h3 class="text-xl font-bold text-gray-900 mb-2">접수된 생성 요청이 없습니다</h3>
                        <p class="text-gray-600">새로운 학생회 생성 요청이 들어오면 여기에 표시됩니다.</p>
                    </div>
                ` : `
                    <div class="space-y-4">
                        ${requests.slice(0, 3).map(request => renderPlatformAdminRequestCard(request)).join('')}
                    </div>
                `}
            </div>
        </div>
    `;
} // ✅ 수정

function renderPlatformAdminBody(section, requests, orgs) {
    if (section === 'platform-requests') {
        if (!window.ENV?.PLATFORM_REQUESTS_ENABLED) { // ✅ 수정
            return `
                <div class="bg-white rounded-2xl border border-gray-200 p-12 text-center shadow-sm">
                    <div class="text-5xl mb-4">🛠️</div>
                    <h3 class="text-xl font-bold text-gray-900 mb-2">학생회 생성 요청 기능 준비 중</h3>
                    <p class="text-gray-600">\`org_creation_requests\` 테이블 마이그레이션을 적용하면 요청 목록과 승인 기능이 활성화됩니다.</p>
                </div>
            `; // ✅ 수정
        } // ✅ 수정

        return requests.length === 0
            ? `
                <div class="bg-white rounded-2xl border border-gray-200 p-12 text-center shadow-sm">
                    <div class="text-5xl mb-4">📭</div>
                    <h3 class="text-xl font-bold text-gray-900 mb-2">접수된 생성 요청이 없습니다</h3>
                    <p class="text-gray-600">새로운 학생회 생성 요청이 들어오면 여기에 표시됩니다.</p>
                </div>
            `
            : `<div class="space-y-4">${requests.map(request => renderPlatformAdminRequestCard(request)).join('')}</div>`;
    }
    
    if (section === 'platform-orgs') {
        return renderPlatformOrgOverview(orgs);
    }

    return renderPlatformOverviewSection(requests, orgs);
}

async function renderPlatformAdmin() {
    if (!IS_PLATFORM_ADMIN) {
        return `
            <div class="text-center py-20">
                <div class="text-6xl mb-4">🔒</div>
                <h2 class="text-2xl font-bold text-gray-900 mb-2">접근 권한 없음</h2>
                <p class="text-gray-600">플랫폼 관리자만 학생회 생성 요청을 처리할 수 있습니다.</p>
            </div>
        `;
    }
    
    try {
        const [requestResult, orgResult, announcementResult] = await Promise.allSettled([
            window.ENV?.PLATFORM_REQUESTS_ENABLED ? window.getOrgCreationRequests?.() : Promise.resolve([]),
            window.getPlatformOrganizationOverview?.() || Promise.resolve([]),
            Promise.resolve([]) // ✅ 수정
        ]);
        
        const requests = requestResult.status === 'fulfilled' ? requestResult.value : [];
        const orgs = orgResult.status === 'fulfilled' ? orgResult.value : [];
        return `
            <div class="max-w-6xl mx-auto space-y-6">
                <div class="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                    <div class="flex items-center justify-between gap-4 flex-wrap">
                        <div>
                            <h2 class="text-2xl font-black text-gray-900">플랫폼 관리자 센터</h2>
                            <p class="text-sm text-gray-600 mt-1">학생회 생성 요청 승인과 조직 현황 확인을 수행합니다.</p>
                        </div>
                        <button onclick="switchTab('${activeTab}', false)" class="px-4 py-2 rounded-lg border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50">
                            새로고침
                        </button>
                    </div>
                </div>

                ${renderPlatformAdminBody(activeTab, requests, orgs)}
            </div>
        `;
    } catch (error) {
        console.error('플랫폼 관리자 화면 렌더링 실패:', error);
        return `
            <div class="text-center py-20">
                <div class="text-6xl mb-4">❌</div>
                <h2 class="text-2xl font-bold text-gray-900 mb-2">관리자 화면을 불러오지 못했습니다</h2>
                <p class="text-gray-600">${escapeHtml(error.message || '알 수 없는 오류')}</p>
            </div>
        `;
    }
}

async function handleApproveOrgCreationRequest(requestId) {
    if (!confirm('이 학생회 생성 요청을 승인하시겠습니까? 승인되면 실제 학생회와 회장 멤버십이 생성됩니다.')) {
        return;
    }
    
    try {
        await window.approveOrgCreationRequest(requestId);
        alert('학생회 생성 요청을 승인했습니다.');
        await renderMainContent();
    } catch (error) {
        console.error('학생회 생성 요청 승인 실패:', error);
        alert(`승인 실패: ${error.message}`);
    }
}

async function handleRejectOrgCreationRequest(requestId) {
    const reasonInput = prompt('반려 사유를 입력해주세요. 비워두면 기본 문구로 저장됩니다.');
    if (reasonInput === null) return;
    const reason = reasonInput.trim();
    
    try {
        await window.rejectOrgCreationRequest(requestId, reason);
        alert('학생회 생성 요청을 반려했습니다.');
        await renderMainContent();
    } catch (error) {
        console.error('학생회 생성 요청 반려 실패:', error);
        alert(`반려 실패: ${error.message}`);
    }
}

if (typeof window !== 'undefined') {
    window.renderPlatformAdmin = renderPlatformAdmin;
    window.handleApproveOrgCreationRequest = handleApproveOrgCreationRequest;
    window.handleRejectOrgCreationRequest = handleRejectOrgCreationRequest;
}
