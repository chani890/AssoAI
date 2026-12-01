// ==================== HOME (DASHBOARD) RENDERING ====================

/**
 * 오늘 업로드된 파일 수
 */
function getTodayUploadedFiles() {
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    return MOCK_FILES.filter(file => {
        if (!file.date) return false;
        const fileDate = file.date.replace(/\./g, '-'); // 2025.03.14 → 2025-03-14
        return fileDate === today;
    }).length;
}

/**
 * 이번 주 행사 수 (7일 이내)
 */
function getThisWeekEvents() {
    const now = new Date();
    const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    
    // EVENTS_DATA가 있으면 사용
    if (typeof EVENTS_DATA !== 'undefined' && EVENTS_DATA.length > 0) {
        return EVENTS_DATA.filter(event => {
            const eventDate = new Date(event.date);
            return eventDate >= now && eventDate <= sevenDaysLater;
        }).length;
    }
    
    // 없으면 MOCK_FILES에서 이벤트 관련 파일 카운트
    const eventKeywords = ['행사', '이벤트', 'OT', '총회', '축제', '대동제'];
    return MOCK_FILES.filter(file => {
        const fileName = file.name.toLowerCase();
        return eventKeywords.some(kw => fileName.includes(kw.toLowerCase()));
    }).length;
}

// ✅ 수정: 모바일 홈과 같은 인사·바로가기·목록 구성. 실제 조직 데이터만 표시합니다.
function renderHomeView() {
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const displayName = document.getElementById('user-name')?.textContent || '사용자';
    const orgName = CURRENT_ORG?.org_name || CURRENT_ORG?.name || 'AssoAI';
    const upcoming = (EVENTS || []).filter(event => {
        const date = new Date(event.end_date || event.start_date || event.date || '');
        return Number.isFinite(date.getTime()) && date >= today;
    }).sort((a, b) => new Date(a.start_date || a.date) - new Date(b.start_date || b.date)).slice(0, 3);
    const expenses = (BUDGET_TXNS || []).filter(txn => String(txn.type).toUpperCase() === 'EXPENSE').slice().sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 3);
    const section = (title, label, tab) => `<div class="mobile-section-heading"><h3>${title}</h3><button onclick="switchTab('${tab}')">${label}${icon('chevronRight', 13)}</button></div>`;
    return `<div class="mobile-home">
        <section class="mobile-welcome"><p>${escapeHtml(orgName)}</p><div><h2>${escapeHtml(displayName)}님, 반가워요</h2><time>${today.toLocaleDateString('ko-KR', { month:'long', day:'numeric', weekday:'short' })}</time></div></section>
        <nav class="mobile-shortcuts" aria-label="업무 바로가기">
            <button onclick="switchTab('inbox'); document.getElementById('file-input')?.click()"><span class="shortcut-icon">${icon('plus', 24)}</span>문서 업로드</button>
            <button onclick="switchTab('${MY_ROLE === 'OWNER' ? 'members' : 'org-info'}')"><span class="shortcut-icon">${icon('users', 24)}</span>조직 관리</button>
            <button onclick="switchTab('budget')"><span class="shortcut-icon">${icon('fileText', 24)}</span>예산·증빙</button>
            <button onclick="switchTab('team-chat')"><span class="shortcut-icon">${icon('messageCircle', 24)}</span>팀 채팅</button>
        </nav>
        <section>${section('다가오는 일정', '달력 보기', 'calendar')}
            ${upcoming.length ? upcoming.map(event => { const date = new Date(event.start_date || event.date); return `<button class="mobile-home-row" onclick="switchTab('calendar')"><span class="mobile-date-box"><strong>${date.getDate()}</strong><small>${date.getMonth() + 1}월</small></span><span class="mobile-row-copy"><strong>${escapeHtml(event.name || event.title || '일정')}</strong><small>${date.toLocaleDateString('ko-KR', { month:'long', day:'numeric', weekday:'short' })}</small></span>${icon('chevronRight', 16)}</button>`; }).join('') : '<p class="mobile-empty">다가오는 일정이 없습니다.</p>'}
        </section>
        <section>${section('최근 문서', '문서함 보기', 'inbox')}
            ${MOCK_FILES.slice(0,3).map(file => `<button class="mobile-home-row" data-source-name="${escapeHtml(file.name)}" onclick="openChatSource(this.dataset.sourceName)"><span class="mobile-file-icon">${icon('fileText', 24)}</span><span class="mobile-row-copy"><strong>${escapeHtml(file.name)}</strong><small>${escapeHtml(file.date || '')}${file.tag ? ' · '+escapeHtml(file.tag) : ''}</small></span>${icon('chevronRight', 16)}</button>`).join('') || '<p class="mobile-empty">아직 등록된 문서가 없습니다.</p>'}
        </section>
        <section>${section('최근 지출', '예산 보기', 'budget')}
            ${expenses.map(txn => `<button class="mobile-home-row" onclick="switchTab('budget')"><span class="mobile-row-copy"><strong>${escapeHtml(txn.name || txn.title || txn.description || '지출')}</strong><small>${escapeHtml(txn.date || '')}${txn.category ? ' · '+escapeHtml(txn.category) : ''}</small></span><span class="mobile-expense-amount">${formatAmount(Number(txn.amount) || 0)}원</span></button>`).join('') || '<p class="mobile-empty">등록된 지출이 없습니다.</p>'}
        </section>
    </div>`;
}

// 예산 데이터 요약 위젯
function renderBudgetSummaryWidget() {
    const summary = computeBudgetSummary(BUDGET_TXNS);
    
    // 행사별 지출 상위 3개
    const topEvents = Object.entries(summary.byEvent)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);
    
    // 태그별 지출 상위 3개
    const topTags = Object.entries(summary.byTag)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);
    
    const maxExpense = Math.max(...topEvents.map(e => e[1]), 1);
    
    return `
        <!-- 수입/지출 요약 -->
        <div class="grid grid-cols-2 gap-3 mb-5">
            <div class="bg-gray-50 p-4 rounded-2xl border border-gray-200">
                <p class="text-xs text-gray-500 font-bold mb-1">총 수입</p>
                <p class="text-xl font-black text-gray-900">${formatAmount(summary.totalIncome)}원</p>
            </div>
            <div class="bg-gray-50 p-4 rounded-2xl border border-gray-200">
                <p class="text-xs text-gray-500 font-bold mb-1">총 지출</p>
                <p class="text-xl font-black text-gray-900">${formatAmount(summary.totalExpense)}원</p>
            </div>
        </div>
        
        <div class="bg-gray-50 p-4 rounded-2xl mb-5 border border-gray-200">
            <div class="flex justify-between items-center mb-2">
                <p class="text-xs text-gray-600 font-bold">잔액</p>
                ${summary.missingProofCount > 0 ? `
                    <span class="text-[10px] bg-gray-200 text-gray-700 px-2 py-0.5 rounded-full font-bold">
                        증빙 누락 ${summary.missingProofCount}건
                    </span>
                ` : ''}
            </div>
            <p class="text-2xl font-black ${summary.balance >= 0 ? 'text-gray-900' : 'text-red-600'}">
                ${formatAmount(summary.balance)}원
            </p>
        </div>
        
        <!-- 행사별 지출 -->
        ${topEvents.length > 0 ? `
            <div class="mb-4">
                <p class="text-xs text-gray-500 font-bold mb-3">주요 행사별 지출</p>
                <div class="space-y-3">
                    ${topEvents.map(([event, amount]) => `
                        <div>
                            <div class="flex justify-between text-xs mb-1.5">
                                <span class="text-gray-700 font-medium">${escapeHtml(event)}</span>
                                <span class="text-gray-900 font-bold">${formatAmount(amount)}원</span>
                            </div>
                            <div class="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                <div class="h-full bg-gray-900 rounded-full transition-all duration-500" 
                                     style="width: ${(amount / maxExpense) * 100}%"></div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        ` : ''}
        
        <!-- 태그별 지출 -->
        ${topTags.length > 0 ? `
            <div>
                <p class="text-xs text-gray-500 font-bold mb-2">주요 지출 카테고리</p>
                <div class="flex flex-wrap gap-2">
                    ${topTags.map(([tag, amount]) => `
                        <div class="bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-xl">
                            <p class="text-[10px] text-gray-500 font-bold mb-0.5">#${escapeHtml(tag)}</p>
                            <p class="text-xs font-black text-gray-900">${formatAmount(amount)}원</p>
                        </div>
                    `).join('')}
                </div>
            </div>
        ` : ''}
    `;
}
