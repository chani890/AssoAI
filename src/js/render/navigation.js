// ==================== NAVIGATION RENDERING ====================
function renderNavMenu() {
    if (typeof renderMobileBottomNav === "function") renderMobileBottomNav(); // ✅ 수정
    const isPlatformMode = typeof window.isPlatformOnlyMode === 'function' && window.isPlatformOnlyMode();
    
    if (isPlatformMode) {
        const navMenuEl = document.getElementById('nav-menu');
        if (!navMenuEl) return;
        
        const platformItems = [
            { id: 'platform-admin', icon: 'home', label: '플랫폼 개요' },
            { id: 'platform-requests', icon: 'inbox', label: '학생회 생성 요청' },
            { id: 'platform-orgs', icon: 'calendar', label: '조직 현황' },
            { id: 'team-chat', icon: 'users', label: '팀 채팅' }, // ✅ 수정
            { id: 'mypage', icon: 'user', label: '마이페이지' },
        ];
        
        navMenuEl.innerHTML = `
            <div class="px-3 py-2 text-[11px] font-semibold text-gray-400 uppercase tracking-[0.18em]">플랫폼 관리자</div>
            ${platformItems.map(item => `
                <button onclick="switchTab('${item.id}')" class="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-medium ${activeTab === item.id ? 'bg-primary-50 text-primary font-semibold' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}">
                    ${icon(item.icon)}
                    ${item.label}
                </button>
            `).join('')}
        `;
        return;
    }
    
    const navItems = [
        { id: 'home', icon: 'home', label: '홈' },
        { id: 'inbox', icon: 'inbox', label: '문서함' },
        { id: 'ai-assistant', icon: 'sparkles', label: 'AI 도우미' }, // ✅ 수정
        { id: 'team-chat', icon: 'users', label: '팀 채팅' }, // ✅ 수정
        { id: 'events', icon: 'calendar', label: '연도별 기록' },
    ];
    const classicItems = [
        { id: 'calendar', icon: 'calendar', label: '일정' },
        { id: 'budget', icon: 'dollarSign', label: '예산 관리' },
    ]; // ✅ 수정
    
    if (MY_ROLE !== 'OWNER') {
        classicItems.push({ id: 'org-info', icon: 'info', label: '조직 정보' });
    }
    
    // 🔥 성능 개선: 전역 변수(MY_ROLE) 사용 (DB 재조회 X)
    const ownerItems = [];
    
    // 회장(OWNER)만 접근 가능
    if (MY_ROLE === 'OWNER') {
        ownerItems.push({ id: 'members', icon: 'users', label: '조직원 관리' });
        ownerItems.push({ id: 'approval', icon: 'userCheck', label: '승인 관리' });
        ownerItems.push({ id: 'org-settings', icon: 'settings', label: '조직 설정' });
    }
    
    const platformAdminItems = [];
    if (IS_PLATFORM_ADMIN) {
        platformAdminItems.push({ id: 'platform-admin', icon: 'settings', label: '학생회 생성 승인' });
    }
    
    // 🆕 설정 메뉴 (모든 사용자)
    const settingsItems = [
        { id: 'mypage', icon: 'user', label: '마이페이지' },
    ];

    const navMenuEl = document.getElementById('nav-menu');
    if (!navMenuEl) return;

    navMenuEl.innerHTML = `
        <div class="px-3 py-2 text-[11px] font-semibold text-gray-400 uppercase tracking-[0.18em]">메뉴</div>
        ${navItems.map(item => `
            <button onclick="switchTab('${item.id}')" class="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-medium ${activeTab === item.id ? 'bg-primary-50 text-primary font-semibold' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}">
                ${icon(item.icon)}
                ${item.label}
            </button>
        `).join('')}
        <div class="px-3 py-2 mt-4 text-[11px] font-semibold text-gray-400 uppercase tracking-[0.18em]">조직 운영</div>
        ${classicItems.map(item => `
            <button onclick="switchTab('${item.id}')" class="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-medium ${activeTab === item.id ? 'bg-primary-50 text-primary font-semibold' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}">
                ${icon(item.icon)}
                ${item.label}
            </button>
        `).join('')}
        ${ownerItems.length > 0 ? `
            <div class="px-3 py-2 mt-4 text-[11px] font-semibold text-gray-400 uppercase tracking-[0.18em]">회장</div>
            ${ownerItems.map(item => `
                <button onclick="switchTab('${item.id}')" class="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-medium ${activeTab === item.id ? 'bg-primary-50 text-primary font-semibold' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}">
                    ${icon(item.icon)}
                    ${item.label}
                </button>
            `).join('')}
        ` : ''}
        ${platformAdminItems.length > 0 ? `
            <div class="px-3 py-2 mt-4 text-[11px] font-semibold text-gray-400 uppercase tracking-[0.18em]">플랫폼 관리자</div>
            ${platformAdminItems.map(item => `
                <button onclick="switchTab('${item.id}')" class="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-medium ${activeTab === item.id ? 'bg-primary-50 text-primary font-semibold' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}">
                    ${icon(item.icon)}
                    ${item.label}
                </button>
            `).join('')}
        ` : ''}
        <div class="px-3 py-2 mt-4 text-[11px] font-semibold text-gray-400 uppercase tracking-[0.18em]">내 계정</div>
        ${settingsItems.map(item => `
            <button onclick="switchTab('${item.id}')" class="w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all text-sm font-medium ${activeTab === item.id ? 'bg-primary-50 text-primary font-semibold' : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'}">
                ${icon(item.icon)}
                ${item.label}
            </button>
        `).join('')}
    `;
}

function updatePageTitle() {
    const titleEl = document.getElementById('page-title');
    if (titleEl) {
        titleEl.textContent = activeTab === 'home' ? '' : (PAGE_TITLES[activeTab] || 'Asso AI'); // ✅ 수정
    }
}
