// ==================== YEARLY RECORDS (EVENTS) RENDERING ====================

function isMeetingRecordFile(file) { // ✅ 수정
    const tagText = `${file.inbox_tag || ''} ${file.tag || ''} ${file.classification || ''} ${file.name || ''}`.toLowerCase(); // ✅ 수정
    return file.inbox_tag === 'MEETING' || tagText.includes('회의록') || tagText.includes('meeting'); // ✅ 수정
} // ✅ 수정

function getRecordFileYear(file) { // ✅ 수정
    const linkedEvent = EVENTS.find(event => event.id === file.event_id); // ✅ 수정
    if (linkedEvent?.year) return Number(linkedEvent.year); // ✅ 수정
    if (file.created_at) { // ✅ 수정
        const createdAt = new Date(file.created_at); // ✅ 수정
        if (!Number.isNaN(createdAt.getTime())) return createdAt.getFullYear(); // ✅ 수정
    } // ✅ 수정
    return new Date().getFullYear(); // ✅ 수정
} // ✅ 수정

function getMeetingFilesByYear(year) { // ✅ 수정
    return MOCK_FILES.filter(file => isMeetingRecordFile(file) && getRecordFileYear(file) === Number(year)); // ✅ 수정
} // ✅ 수정

function openMeetingBox(year) { // ✅ 수정
    selectedMeetingYear = Number(year); // ✅ 수정
    selectedEventId = null; // ✅ 수정
    renderMainContent(); // ✅ 수정
} // ✅ 수정

function closeMeetingBox() { // ✅ 수정
    selectedMeetingYear = null; // ✅ 수정
    renderMainContent(); // ✅ 수정
} // ✅ 수정

function renderEventsView() {
    if (selectedMeetingYear) { // ✅ 수정
        return renderMeetingBoxDetailView(selectedMeetingYear); // ✅ 수정
    } // ✅ 수정

    if (selectedEventId) {
        return renderEventDetailView(selectedEventId);
    }

    const filteredEvents = filterYearlyRecordEvents(EVENTS); // ✅ 수정

    const eventsByYear = {};
    filteredEvents.forEach(event => {
        if (!eventsByYear[event.year]) eventsByYear[event.year] = [];
        eventsByYear[event.year].push(event);
    });
    
    // 각 년도 내에서 날짜순 정렬 (오름차순 - 빠른 날짜가 먼저)
    Object.keys(eventsByYear).forEach(year => {
        eventsByYear[year].sort((a, b) => {
            const dateA = new Date(a.start_date);
            const dateB = new Date(b.start_date);
            return dateA - dateB; // 오름차순 (2월 → 12월)
        });
    });
    
    const currentYear = new Date().getFullYear(); // ✅ 수정
    const allYears = [...new Set([String(currentYear), ...Object.keys(eventsByYear)])].sort((a, b) => b - a); // ✅ 수정
    const years = selectedYearFilter ? allYears.filter(y => y === selectedYearFilter.toString()) : allYears;
    
    return `
        <div class="max-w-6xl mx-auto p-8">
            <!-- Header with Year Filter and Add Event Button -->
            <div class="flex items-center justify-between mb-8">
                <div class="flex items-center gap-4">
                    <div>
                        <h1 class="text-3xl font-black text-gray-900 mb-2">연도별 기록</h1>
                        <p class="text-sm text-gray-500">행사별로 정리된 자료를 확인하세요</p>
                    </div>
                    <div class="relative">
                        <label class="text-xs font-bold text-gray-500 mb-1 block">연도</label>
                        <select 
                            onchange="setYearFilter(this.value)"
                            class="px-4 py-2 pr-8 rounded-xl border border-gray-200 bg-white text-sm font-bold text-gray-700 hover:border-primary transition cursor-pointer appearance-none">
                            <option value="">전체 보기</option>
                            ${allYears.map(y => `
                                <option value="${y}" ${selectedYearFilter && selectedYearFilter.toString() === y ? 'selected' : ''}>
                                    ${y}년
                                </option>
                            `).join('')}
                        </select>
                        <div class="absolute right-2 top-[30px] pointer-events-none text-gray-400">
                            ${icon('chevronRight', 14)}
                        </div>
                    </div>
                </div>
                <button onclick="openAddEventModal()" class="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-xl hover:bg-primary-dark transition shadow-lg font-bold">
                    ${icon('plus', 18)} 새 행사 추가
                </button>
            </div>

            ${IS_LOADING_DATA ? `
                <div class="text-center py-24 bg-white rounded-2xl shadow-sm border border-gray-100">
                    <div class="inline-block animate-spin text-primary mb-4">${icon('loader', 48)}</div>
                    <p class="text-gray-500 font-medium text-lg">데이터를 불러오는 중입니다...</p>
                </div>
            ` : years.map(year => `
                <div class="mb-12">
                    <div class="flex items-center gap-4 mb-8">
                        <h2 class="text-3xl font-black text-gray-900">${year}년</h2>
                        <div class="h-px flex-1 bg-gradient-to-r from-gray-200 to-transparent"></div>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <!-- 회의록 박스 (특별 대우) -->
                        <div onclick="openMeetingBox('${year}')" class="group bg-white rounded-3xl p-6 border border-gray-100 shadow-sm hover:shadow-xl transition-all cursor-pointer relative overflow-hidden"> <!-- ✅ 수정 -->
                            <div class="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2 group-hover:scale-110 transition-transform"></div>
                            <div class="relative">
                                <div class="w-12 h-12 bg-primary-50 rounded-2xl flex items-center justify-center text-primary mb-4 group-hover:bg-primary group-hover:text-white transition-colors">
                                    ${icon('fileText', 24)}
                                </div>
                                <h3 class="text-xl font-bold text-gray-900 mb-2">회의록 박스</h3>
                                <p class="text-sm text-gray-500 mb-4">${year}년도 모든 정기/임시 회의 기록</p>
                                <div class="flex items-center justify-between">
                                    <span class="text-xs font-bold text-primary bg-primary-50 px-3 py-1 rounded-full">상시 기록</span>
                                    <span class="text-xs text-gray-400">파일 ${getMeetingFilesByYear(year).length}개</span> <!-- ✅ 수정 -->
                                </div>
                            </div>
                        </div>

                        <!-- 일반 행사 카드 -->
                        ${(eventsByYear[year] || []).filter(e => e.event_type !== 'MEETING').map(event => {
                            // 🔥 응급처치: 파일 개수 계산 제거 (N+1 쿼리 방지)
                            // const fileCount = MOCK_FILES.filter(f => f.event_id === event.id).length;
                            return `
                            <div onclick="selectEvent('${event.id}')" class="group bg-white rounded-3xl p-6 border border-gray-100 shadow-sm hover:shadow-xl transition-all cursor-pointer">
                                <div class="flex items-start justify-between mb-4">
                                    <div class="w-12 h-12 bg-gray-50 rounded-2xl flex items-center justify-center text-gray-400 group-hover:bg-primary-50 group-hover:text-primary transition-all">
                                        ${icon(EVENT_TYPE_ICONS[event.event_type] || 'folder', 24)}
                                    </div>
                                    <span class="text-[10px] font-bold text-gray-400 bg-gray-50 px-2 py-1 rounded-md uppercase tracking-wider">${event.event_type}</span>
                                </div>
                                <h3 class="text-lg font-bold text-gray-900 mb-1 group-hover:text-primary transition-colors">${escapeHtml(event.name)}</h3>
                                <p class="text-xs text-gray-500 mb-4">${formatRecordEventPeriod(event)}</p>
                                <div class="flex items-center justify-between">
                                    <div class="flex -space-x-2">
                                        <div class="w-6 h-6 rounded-full border-2 border-white bg-gray-100"></div>
                                        <div class="w-6 h-6 rounded-full border-2 border-white bg-gray-200"></div>
                                    </div>
                                    <!-- 🔥 응급처치: 파일 개수 표시 숨김 -->
                                    <span class="text-xs text-gray-400">-</span>
                                </div>
                            </div>
                        `;}).join('')}
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function renderMeetingBoxDetailView(year) { // ✅ 수정
    const meetingFiles = getMeetingFilesByYear(year); // ✅ 수정
    return `
        <div class="max-w-5xl mx-auto p-8 space-y-6">
            <button onclick="closeMeetingBox()" class="flex items-center gap-2 text-sm text-gray-500 hover:text-primary font-medium transition">
                ${icon('chevronLeft', 16)} 연도별 기록으로 돌아가기
            </button>

            <div class="bg-white rounded-3xl p-8 border border-gray-100 shadow-sm">
                <div class="flex items-start justify-between mb-8 gap-4">
                    <div>
                        <div class="flex items-center gap-3 mb-2">
                            <span class="text-xs font-bold text-primary bg-primary-50 px-2 py-1 rounded-md uppercase tracking-wider">MEETING</span>
                            <span class="text-sm text-gray-400">${year}년</span>
                        </div>
                        <h2 class="text-3xl font-black text-gray-900">회의록 박스</h2>
                        <p class="text-sm text-gray-500 mt-2">인박스에서 회의록으로 분류된 자료를 한곳에 모아둡니다.</p>
                    </div>
                    <div class="w-16 h-16 bg-primary-50 rounded-2xl flex items-center justify-center text-primary">
                        ${icon('fileText', 32)}
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                    <div class="bg-gray-50 p-4 rounded-2xl">
                        <p class="text-xs text-gray-400 font-bold mb-1 uppercase">회의록 자료</p>
                        <p class="text-xl font-bold text-gray-900">${meetingFiles.length}개</p>
                    </div>
                    <div class="bg-gray-50 p-4 rounded-2xl">
                        <p class="text-xs text-gray-400 font-bold mb-1 uppercase">보관 방식</p>
                        <p class="text-xl font-bold text-primary">파일 보관</p>
                    </div>
                </div>

                <div class="space-y-4">
                    <h3 class="font-bold text-gray-900 flex items-center gap-2">
                        ${icon('fileText', 18)} 회의록 자료
                    </h3>

                    ${meetingFiles.length === 0 ? `
                        <div class="py-12 text-center text-gray-400 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                            <p>아직 ${year}년에 분류된 회의록이 없습니다.</p>
                            <button onclick="switchTab('inbox')" class="mt-4 px-5 py-2 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary-dark transition">
                                인박스에서 업로드하기
                            </button>
                        </div>
                    ` : `
                        <div class="grid grid-cols-1 gap-3">
                            ${meetingFiles.map(file => `
                                <div class="flex items-center justify-between p-4 bg-gray-50 hover:bg-white border border-transparent hover:border-gray-200 rounded-2xl transition shadow-sm group">
                                    <div class="flex items-center gap-4 flex-1 min-w-0">
                                        <div class="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-gray-400 group-hover:text-primary transition-colors shadow-sm">
                                            ${icon(file.type === 'pdf' ? 'fileText' : 'inbox', 20)}
                                        </div>
                                        <div class="flex-1 min-w-0">
                                            <button onclick="downloadFile('${file.id}', '${escapeHtml(file.name)}')" class="text-sm font-bold text-gray-900 hover:text-primary transition text-left truncate w-full">
                                                ${icon('download', 14, 'inline mr-1')} ${escapeHtml(file.name)}
                                            </button>
                                            <p class="text-xs text-gray-500">${file.summary || 'AI 요약 정보 없음'}</p>
                                        </div>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <button 
                                            data-file-id="${file.id}"
                                            data-file-name="${escapeHtml(file.name)}"
                                            onclick="showExtractedText(this.dataset.fileId, this.dataset.fileName, false)" 
                                            class="px-3 py-1.5 text-[10px] font-medium text-gray-600 bg-white rounded-lg border border-gray-100 hover:border-gray-300 transition shadow-sm">
                                            원본 보기
                                        </button>
                                        ${REFINING_IN_PROGRESS[file.id] ? `
                                            <span class="px-3 py-1.5 text-[10px] text-amber-600 bg-amber-50 rounded-lg border border-amber-200 font-medium flex items-center gap-1.5 shadow-sm">
                                                <span class="inline-block w-2 h-2 border border-amber-500 border-t-transparent rounded-full animate-spin"></span>
                                                정리 중 ${REFINING_PROGRESS[file.id] || 0}%
                                            </span>
                                        ` : REFINED_TEXT_CACHE[file.id] ? `
                                            <button 
                                                data-file-id="${file.id}"
                                                data-file-name="${escapeHtml(file.name)}"
                                                onclick="showExtractedText(this.dataset.fileId, this.dataset.fileName, true)" 
                                                class="px-3 py-1.5 text-[10px] font-bold text-emerald-600 bg-emerald-50 rounded-lg border border-emerald-200 hover:border-emerald-300 transition shadow-sm flex items-center gap-1">
                                                ${icon('check', 12)} AI 정리본
                                            </button>
                                        ` : `
                                            <button 
                                                data-file-id="${file.id}"
                                                data-file-name="${escapeHtml(file.name)}"
                                                onclick="refineTextInBackground(this.dataset.fileId, this.dataset.fileName)" 
                                                class="px-3 py-1.5 text-[10px] font-bold text-primary bg-white rounded-lg border border-gray-100 hover:border-primary transition shadow-sm flex items-center gap-1">
                                                ${icon('sparkles', 12)} AI로 정리
                                            </button>
                                        `}
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    `}
                </div>
            </div>
        </div>
    `;
} // ✅ 수정

function renderEventDetailView(eventId) {
    const event = EVENTS.find(e => e.id === eventId);
    if (!event) return '<div class="p-8">행사를 찾을 수 없습니다.</div>';

    // 🔍 디버그: 파일 필터링 확인
    console.log(`📋 [연도별 기록] 행사 상세 로딩: ${event.name} (${eventId})`);
    console.log(`📂 전체 파일 수: ${MOCK_FILES.length}`);
    console.log(`🔍 샘플 파일 event_id:`, MOCK_FILES.slice(0, 3).map(f => ({ name: f.name, event_id: f.event_id })));
    
    // 해당 행사에 속한 파일들 필터링
    const eventFiles = MOCK_FILES.filter(f => f.event_id === eventId);
    
    console.log(`✅ 필터링된 파일 수: ${eventFiles.length}개`);
    if (eventFiles.length === 0) {
        console.warn(`⚠️ 이 행사에 연결된 파일이 없습니다. event_id를 확인하세요.`);
    }

    return `
        <div class="max-w-5xl mx-auto p-8 space-y-6">
            <button onclick="selectEvent(null)" class="flex items-center gap-2 text-sm text-gray-500 hover:text-primary font-medium transition">
                ${icon('chevronLeft', 16)} 돌아가기
            </button>
            
            <div class="bg-white rounded-3xl p-8 border border-gray-100 shadow-sm">
                <div class="flex items-start justify-between mb-6">
                    <div class="flex-1">
                        <div class="flex items-center gap-3 mb-2">
                            <span class="text-xs font-bold text-primary bg-primary-50 px-2 py-1 rounded-md uppercase tracking-wider">${event.event_type}</span>
                            <span class="text-sm text-gray-400">${formatRecordEventPeriod(event)}</span>
                        </div>
                        <h2 class="text-3xl font-black text-gray-900">${escapeHtml(event.name)}</h2>
                    </div>
                    <div class="flex items-center gap-3">
                        <button onclick="openEditEventModal('${event.id}')" class="px-4 py-2 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition font-bold text-sm flex items-center gap-2">
                            ${icon('edit', 16)} 수정
                        </button>
                        <button onclick="deleteEventConfirm('${event.id}')" class="px-4 py-2 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition font-bold text-sm flex items-center gap-2">
                            ${icon('trash-2', 16)} 삭제
                        </button>
                        <div class="w-16 h-16 bg-primary-50 rounded-2xl flex items-center justify-center text-primary">
                            ${icon(EVENT_TYPE_ICONS[event.event_type] || 'folder', 32)}
                        </div>
                    </div>
                </div>
                
                <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                    <div class="bg-gray-50 p-4 rounded-2xl">
                        <p class="text-xs text-gray-400 font-bold mb-1 uppercase">자료 개수</p>
                        <p class="text-xl font-bold text-gray-900">${eventFiles.length}개</p>
                    </div>
                    <div class="bg-gray-50 p-4 rounded-2xl">
                        <p class="text-xs text-gray-400 font-bold mb-1 uppercase">상태</p>
                        <p class="text-xl font-bold text-emerald-500">정리 완료</p>
                    </div>
                </div>
                
                <div class="space-y-4">
                    <h3 class="font-bold text-gray-900 flex items-center gap-2">
                        ${icon('fileText', 18)} 관련 자료
                    </h3>
                    
                    ${eventFiles.length === 0 ? `
                        <div class="py-12 text-center text-gray-400 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                            <p>이 행사에 업로드된 자료가 없습니다.</p>
                        </div>
                    ` : `
                        <div class="grid grid-cols-1 gap-3">
                            ${eventFiles.map(file => `
                                <div class="flex items-center justify-between p-4 bg-gray-50 hover:bg-white border border-transparent hover:border-gray-200 rounded-2xl transition shadow-sm group">
                                    <div class="flex items-center gap-4 flex-1 min-w-0">
                                        <div class="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-gray-400 group-hover:text-primary transition-colors shadow-sm">
                                            ${icon(file.type === 'pdf' ? 'fileText' : 'inbox', 20)}
                                        </div>
                                        <div class="flex-1 min-w-0">
                                            <button onclick="downloadFile('${file.id}', '${escapeHtml(file.name)}')" class="text-sm font-bold text-gray-900 hover:text-primary transition text-left truncate w-full">
                                                ${icon('download', 14, 'inline mr-1')} ${escapeHtml(file.name)}
                                            </button>
                                            <p class="text-xs text-gray-500">${file.summary || 'AI 요약 정보 없음'}</p>
                                        </div>
                                    </div>
                                    <div class="flex items-center gap-2">
                                        <button 
                                            data-file-id="${file.id}"
                                            data-file-name="${escapeHtml(file.name)}"
                                            onclick="showExtractedText(this.dataset.fileId, this.dataset.fileName, false)" 
                                            class="px-3 py-1.5 text-[10px] font-medium text-gray-600 bg-white rounded-lg border border-gray-100 hover:border-gray-300 transition shadow-sm">
                                            원본 보기
                                        </button>
                                        ${REFINING_IN_PROGRESS[file.id] ? `
                                            <span class="px-3 py-1.5 text-[10px] text-amber-600 bg-amber-50 rounded-lg border border-amber-200 font-medium flex items-center gap-1.5 shadow-sm">
                                                <span class="inline-block w-2 h-2 border border-amber-500 border-t-transparent rounded-full animate-spin"></span>
                                                정리 중 ${REFINING_PROGRESS[file.id] || 0}%
                                            </span>
                                        ` : REFINED_TEXT_CACHE[file.id] ? `
                                            <button 
                                                data-file-id="${file.id}"
                                                data-file-name="${escapeHtml(file.name)}"
                                                onclick="showExtractedText(this.dataset.fileId, this.dataset.fileName, true)" 
                                                class="px-3 py-1.5 text-[10px] font-bold text-emerald-600 bg-emerald-50 rounded-lg border border-emerald-200 hover:border-emerald-300 transition shadow-sm flex items-center gap-1">
                                                ${icon('check', 12)} AI 정리본
                                            </button>
                                        ` : `
                                            <button 
                                                data-file-id="${file.id}"
                                                data-file-name="${escapeHtml(file.name)}"
                                                onclick="refineTextInBackground(this.dataset.fileId, this.dataset.fileName)" 
                                                class="px-3 py-1.5 text-[10px] font-bold text-primary bg-white rounded-lg border border-gray-100 hover:border-primary transition shadow-sm flex items-center gap-1">
                                                ${icon('sparkles', 12)} AI로 정리
                                            </button>
                                        `}
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    `}
                </div>
            </div>
        </div>
    `;
}

function selectEvent(eventId) {
    selectedEventId = eventId;
    renderMainContent();
}

function setYearFilter(year) {
    selectedYearFilter = year ? parseInt(year) : null;
    renderMainContent();
}

function openEditEventModal(eventId) {
    const event = EVENTS.find(e => e.id === eventId);
    if (!event) return;
    
    const eventTypes = [
        { value: 'ORIENTATION', label: '신입생오티', icon: '🎓' },
        { value: 'GENERAL_MEETING', label: '총회', icon: '👥' },
        { value: 'FESTIVAL', label: '축제', icon: '🎵' },
        { value: 'GRADUATION', label: '졸업식', icon: '🎓' },
        { value: 'MT', label: 'MT', icon: '🏕️' },
        { value: 'OTHER', label: '기타', icon: '📁' }
    ];
    
    openModal('행사 수정', `
        <form onsubmit="submitEditEvent(event, '${eventId}')" class="space-y-6">
            <div>
                <label class="block text-sm font-bold text-gray-700 mb-2">행사명 *</label>
                <input type="text" id="edit-event-name" required value="${escapeHtml(event.name)}"
                    class="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition"
                    placeholder="예: 2025 봄 대동제">
            </div>
            
            <div>
                <label class="block text-sm font-bold text-gray-700 mb-2">행사 유형 *</label>
                <select id="edit-event-type" required 
                    class="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition">
                    ${eventTypes.map(type => `
                        <option value="${type.value}" ${event.event_type === type.value ? 'selected' : ''}>${type.icon} ${type.label}</option>
                    `).join('')}
                </select>
            </div>
            
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="block text-sm font-bold text-gray-700 mb-2">시작일 *</label>
                    <input type="date" id="edit-event-start-date" required value="${event.start_date}"
                        class="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition">
                </div>
                <div>
                    <label class="block text-sm font-bold text-gray-700 mb-2">종료일 *</label>
                    <input type="date" id="edit-event-end-date" required value="${event.end_date}"
                        class="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition">
                </div>
            </div>
            
            <div class="flex gap-3 pt-4">
                <button type="button" onclick="closeModal()" class="flex-1 px-6 py-3 rounded-xl border border-gray-200 text-gray-700 font-bold hover:bg-gray-50 transition">
                    취소
                </button>
                <button type="submit" class="flex-1 px-6 py-3 rounded-xl bg-primary text-white font-bold hover:bg-primary-dark transition shadow-lg">
                    ${icon('check', 16, 'inline mr-1')} 저장
                </button>
            </div>
        </form>
    `);
}

async function submitEditEvent(e, eventId) {
    e.preventDefault();
    
    const name = document.getElementById('edit-event-name').value.trim();
    const type = document.getElementById('edit-event-type').value;
    const startDate = document.getElementById('edit-event-start-date').value;
    const endDate = document.getElementById('edit-event-end-date').value;
    
    if (new Date(startDate) > new Date(endDate)) {
        alert('종료일은 시작일보다 이후여야 합니다.');
        return;
    }
    
    // 1. 즉시 로컬 state 업데이트 (사용자가 기다릴 필요 없음)
    const event = EVENTS.find(e => e.id === eventId);
    const oldData = event ? { ...event } : null; // 롤백용 백업
    
    if (event) {
        event.name = name;
        event.event_type = type;
        event.start_date = startDate;
        event.end_date = endDate;
    }
    
    // 2. 즉시 UI 업데이트
    closeModal();
    renderMainContent();
    
    // 3. 백그라운드에서 DB 저장
    try {
        const { error } = await supabaseClient
            .from('events')
            .update({
                name: name,
                event_type: type,
                start_date: startDate,
                end_date: endDate
            })
            .eq('id', eventId)
            .eq('org_id', getCurrentOrgId()); // ✅ 수정
        
        if (error) throw error;
        
        console.log(`✅ 행사 "${name}" 저장 완료`);
        
    } catch (error) {
        console.error('행사 저장 실패:', error);
        
        // 에러 발생 시 롤백
        if (event && oldData) {
            Object.assign(event, oldData);
            renderMainContent();
        }
        
        alert(`행사 저장 실패: ${error.message}`);
    }
}

async function downloadFile(fileId, fileName) {
    if (!confirm(`"${fileName}" 파일을 다운로드하시겠습니까?`)) return;
    
    try {
        // DB에서 storage_key 가져오기
        const { data: file, error } = await supabaseClient
            .from('files')
            .select('storage_key')
            .eq('id', fileId)
            .eq('org_id', getCurrentOrgId()) // ✅ 수정
            .single();
        
        if (error) throw error;
        if (!file) throw new Error('파일을 찾을 수 없습니다');
        
        // Supabase Storage에서 파일 다운로드
        const { data: blob, error: downloadError } = await supabaseClient
            .storage
            .from('asso-files')
            .download(file.storage_key);
        
        if (downloadError) throw downloadError;
        
        // 브라우저에서 다운로드 트리거
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        console.log(`✅ 파일 다운로드 완료: ${fileName}`);
        
    } catch (error) {
        console.error('파일 다운로드 실패:', error);
        alert(`파일 다운로드 실패: ${error.message}`);
    }
}

function openAddEventModal() {
    const eventTypes = [
        { value: 'ORIENTATION', label: '신입생 오티', icon: '🎓' },
        { value: 'GENERAL_MEETING', label: '총회', icon: '🏛️' },
        { value: 'FESTIVAL', label: '축제', icon: '🎉' },
        { value: 'GRADUATION', label: '졸업식', icon: '🎓' },
        { value: 'PROJECT', label: '프로젝트', icon: '💼' },
        { value: 'CUSTOM', label: '직접 입력', icon: '✏️' }
    ];
    
    const currentYear = new Date().getFullYear();
    
    const modalContent = `
        <form onsubmit="submitNewEvent(event)" class="space-y-6">
            <div>
                <label class="block text-sm font-bold text-gray-700 mb-2">년도 *</label>
                <input type="number" id="event-year" required min="2000" max="2100" value="${currentYear}"
                    class="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition"
                    placeholder="예: ${currentYear}">
            </div>
            
            <div>
                <label class="block text-sm font-bold text-gray-700 mb-2">행사명 *</label>
                <input type="text" id="event-name" required 
                    class="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition"
                    placeholder="예: 2025 봄 대동제">
            </div>
            
            <div>
                <label class="block text-sm font-bold text-gray-700 mb-2">행사 유형 *</label>
                <select id="event-type-select" onchange="toggleCustomEventType()" required 
                    class="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition">
                    ${eventTypes.map(type => `
                        <option value="${type.value}">${type.icon} ${type.label}</option>
                    `).join('')}
                </select>
                <input type="text" id="event-type-custom" 
                    class="hidden w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition mt-2"
                    placeholder="행사 유형을 입력하세요 (예: 워크샵, 세미나, 캠페인 등)">
            </div>
            
            <div class="grid grid-cols-2 gap-4">
                <div>
                    <label class="block text-sm font-bold text-gray-700 mb-2">시작일 *</label>
                    <input type="date" id="event-start-date" required 
                        class="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition">
                </div>
                <div>
                    <label class="block text-sm font-bold text-gray-700 mb-2">종료일 *</label>
                    <input type="date" id="event-end-date" required 
                        class="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent transition">
                </div>
            </div>
            
            <div class="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button type="button" onclick="closeModal()" 
                    class="px-6 py-2.5 rounded-xl border border-gray-200 text-sm font-bold text-gray-700 hover:bg-gray-50 transition">
                    취소
                </button>
                <button type="submit" 
                    class="px-6 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary-dark transition shadow-sm">
                    ${icon('plus', 16, 'inline')} 행사 추가
                </button>
            </div>
        </form>
    `;
    
    openModal('새 행사 추가', modalContent);
}

function toggleCustomEventType() {
    const selectEl = document.getElementById('event-type-select');
    const customEl = document.getElementById('event-type-custom');
    
    if (!selectEl || !customEl) return;
    
    if (selectEl.value === 'CUSTOM') {
        customEl.classList.remove('hidden');
        customEl.required = true;
        customEl.focus();
    } else {
        customEl.classList.add('hidden');
        customEl.required = false;
        customEl.value = '';
    }
}

async function submitNewEvent(event) {
    event.preventDefault();
    
    const year = document.getElementById('event-year').value;
    const name = document.getElementById('event-name').value.trim();
    const typeSelect = document.getElementById('event-type-select').value;
    const typeCustom = document.getElementById('event-type-custom').value.trim();
    const startDate = document.getElementById('event-start-date').value;
    const endDate = document.getElementById('event-end-date').value;
    
    // 행사 유형 결정: CUSTOM이면 사용자 입력값, 아니면 선택값
    const type = (typeSelect === 'CUSTOM' && typeCustom) ? typeCustom : typeSelect;
    
    if (!year || !name || !type || !startDate || !endDate) {
        alert('모든 필수 항목을 입력해주세요.');
        return;
    }
    
    if (typeSelect === 'CUSTOM' && !typeCustom) {
        alert('행사 유형을 직접 입력해주세요.');
        return;
    }
    
    if (new Date(startDate) > new Date(endDate)) {
        alert('종료일은 시작일보다 이후여야 합니다.');
        return;
    }
    
    try {
        // 버튼 비활성화
        const submitBtn = event.target.querySelector('button[type="submit"]');
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = `${icon('loader', 16, 'inline animate-spin')} 저장 중...`;
        }
        
        // DB에 저장
        const newEvent = await createEvent({
            org_id: getCurrentOrgId(),  // 🔒 동적 조직 ID
            name: name,
            event_type: type,
            start_date: startDate,
            end_date: endDate,
            year: parseInt(year)
        });
        
        // 🔥 EVENTS 캐시 무효화 (새로고침 시 최신 상태 반영)
        invalidateCache('EVENTS');
        
        // 로컬 state 업데이트
        EVENTS.push({
            id: newEvent.id,
            name: name,
            event_type: type,
            start_date: startDate,
            end_date: endDate,
            year: parseInt(year),
            file_count: 0
        });
        
        // 성공 메시지로 즉시 전환 (모달 재사용, 렌더링 1회로 최적화)
        openModal('행사 추가 완료', `
            <div class="text-center py-8">
                <div class="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <div class="text-emerald-500">${icon('check', 32)}</div>
                </div>
                <h3 class="text-xl font-bold text-gray-900 mb-2">"${escapeHtml(name)}" 행사가 추가되었습니다!</h3>
                <p class="text-sm text-gray-500">이제 인박스에서 파일을 업로드할 때 이 행사를 선택할 수 있습니다.</p>
            </div>
            <div class="flex justify-center mt-6">
                <button onclick="closeModal(); renderMainContent();" class="px-6 py-2.5 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary-dark transition shadow-sm">
                    확인
                </button>
            </div>
        `);
        
    } catch (error) {
        console.error('행사 추가 실패:', error);
        alert(`행사 추가 실패: ${error.message}`);
    }
}

function formatRecordEventPeriod(event) { // ✅ 수정
    if (!event.start_date) return escapeHtml(event.description?.match(/^기록 일정: (.+)$/m)?.[1] || '날짜 미정'); // ✅ 수정
    const start = formatDate(event.start_date); // ✅ 수정
    return event.end_date && event.end_date !== event.start_date ? `${start} - ${formatDate(event.end_date)}` : start; // ✅ 수정
} // ✅ 수정
