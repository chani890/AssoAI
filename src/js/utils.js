// ==================== ICONS ====================
const icons = {
    messageCircle: '<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z"/>', // ✅ 수정
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    dollarSign: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    trello: '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><rect x="7" y="7" width="3" height="9"/><rect x="14" y="7" width="3" height="5"/>',
    mic: '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><circle cx="19" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    sparkles: '<path d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3z"/>',
    chevronRight: '<polyline points="9 18 15 12 9 6"/>',
    uploadCloud: '<polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/>',
    loader: '<circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 1 0 20"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
    award: '<circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    briefcase: '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
    edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    'edit-2': '<path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    chevronLeft: '<polyline points="15 18 9 12 15 6"/>',
    'trash-2': '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    'alert-circle': '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
    sun: '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    userCheck: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/>',
};

function icon(name, size = 18, className = "") {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="${className}">${icons[name] || ''}</svg>`;
}

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function formatAmount(amount) {
    return Number(amount || 0).toLocaleString('ko-KR');
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    try {
        const d = new Date(dateStr);
        return `${d.getMonth() + 1}.${d.getDate()}`;
    } catch (e) {
        return dateStr;
    }
}

// 연도별 기록 / 인박스 분류에 표시할 행사박스 타입 (학사일정 제외) // ✅ 수정
const YEARLY_RECORD_EVENT_TYPES = ['ORIENTATION', 'GENERAL_MEETING', 'FESTIVAL', 'GRADUATION', 'MT', 'RETREAT', 'OTHER']; // ✅ 수정

function isMeetingLikeEvent(event) { // ✅ 수정
    return /회의|회의록|meeting/i.test(event?.name || '') || event?.event_type === 'MEETING'; // ✅ 수정
} // ✅ 수정

function isYearlyRecordEvent(event) { // ✅ 수정
    return event && YEARLY_RECORD_EVENT_TYPES.includes(event.event_type) && !isMeetingLikeEvent(event); // ✅ 수정
} // ✅ 수정

function filterYearlyRecordEvents(events) { // ✅ 수정
    return (events || []).filter(isYearlyRecordEvent); // ✅ 수정
} // ✅ 수정

const MEETING_BOX_EVENT_NAME = '회의록 박스'; // ✅ 수정
const MEETING_BOX_SELECT_VALUE = '__meeting_box__'; // ✅ 수정

function isMeetingBoxEvent(event) { // ✅ 수정
    if (!event) return false; // ✅ 수정
    return event.name === MEETING_BOX_EVENT_NAME || (event.event_type === 'MEETING' && /회의록\s*박스/i.test(event.name || '')); // ✅ 수정
} // ✅ 수정

function isFileClassifiedToMeetingBox(file) { // ✅ 수정
    if (!file || file.inbox_tag !== 'MEETING') return false; // ✅ 수정
    if (!file.event_id) return true; // ✅ 수정
    const linked = (typeof EVENTS !== 'undefined' ? EVENTS : []).find(e => e.id === file.event_id); // ✅ 수정
    return !linked || isMeetingBoxEvent(linked); // ✅ 수정
} // ✅ 수정

async function getOrCreateMeetingBoxEvent(year) { // ✅ 수정
    const y = Number(year); // ✅ 수정
    if (!y) throw new Error('연도를 선택해주세요.'); // ✅ 수정
    const existing = (typeof EVENTS !== 'undefined' ? EVENTS : []).find(e => isMeetingBoxEvent(e) && Number(e.year) === y); // ✅ 수정
    if (existing) return existing; // ✅ 수정
    const newEvent = await createEvent({ // ✅ 수정
        name: MEETING_BOX_EVENT_NAME, // ✅ 수정
        event_type: 'MEETING', // ✅ 수정
        start_date: null, // ✅ 수정
        end_date: null, // ✅ 수정
        year: y // ✅ 수정
    }); // ✅ 수정
    EVENTS.unshift(newEvent); // ✅ 수정
    if (typeof invalidateCache === 'function') invalidateCache('EVENTS'); // ✅ 수정
    return newEvent; // ✅ 수정
} // ✅ 수정

// ==================== TEXT UTILS ====================
function splitIntoChunks(text, chunkSize = 500) {
    const chunks = [];
    let current = 0;
    while (current < text.length) {
        chunks.push(text.slice(current, current + chunkSize));
        current += chunkSize;
    }
    return chunks;
}

function sanitizeForPostgresText(input) {
    if (!input) return '';
    return String(input)
        .replace(/\0/g, '') // NULL 문자 제거 (Postgres 대입 불가)
        .replace(/\u0000/g, '');
}

function isLowQualityText(text) {
    if (!text) return true;
    const trimmed = text.trim();
    const len = trimmed.length;
    
    // 1. 너무 짧은 텍스트
    if (len < 50) return true;
    
    // 2. 실패 메시지 포함
    if (len < 100 && (text.includes('실패') || text.includes('추출할 수'))) return true;
    
    // 3. 🚨 한글 깨짐 감지: 같은 글자가 과도하게 반복됨
    const charFrequency = {};
    let maxFreq = 0;
    for (const char of trimmed) {
        if (char.match(/[가-힣]/)) { // 한글만 체크
            charFrequency[char] = (charFrequency[char] || 0) + 1;
            maxFreq = Math.max(maxFreq, charFrequency[char]);
        }
    }
    
    // 한 글자가 전체 텍스트의 30% 이상 차지하면 깨진 것으로 판단
    const koreanChars = trimmed.match(/[가-힣]/g) || [];
    if (koreanChars.length > 100 && maxFreq / koreanChars.length > 0.3) {
        console.warn(`⚠️ 한글 깨짐 감지: 특정 글자가 ${Math.round(maxFreq / koreanChars.length * 100)}% 반복됨`);
        return true;
    }
    
    // 4. 🚨 연속된 같은 글자 패턴 감지 ("학학학학학...")
    const repeatedPattern = trimmed.match(/(.)\1{4,}/g); // 같은 글자가 5번 이상 연속
    if (repeatedPattern && repeatedPattern.length > 3) {
        console.warn(`⚠️ 한글 깨짐 감지: 연속 반복 패턴 발견 (${repeatedPattern.length}개)`);
        return true;
    }
    
    // 5. 🚨 의미 없는 2글자 반복 패턴 ("학학학학학학...")
    const twoCharPattern = trimmed.match(/(.{2})\1{3,}/g); // 2글자가 4번 이상 반복
    if (twoCharPattern && twoCharPattern.length > 2) {
        console.warn(`⚠️ 한글 깨짐 감지: 2글자 반복 패턴 발견 (${twoCharPattern.length}개)`);
        return true;
    }
    
    return false;
}

function stripVisionBoilerplate(text) {
    if (!text) return '';
    return text
        .replace(/^```markdown\n/i, '')
        .replace(/^```\n/i, '')
        .replace(/\n```$/i, '')
        .trim();
}

function isVisionRefusal(text) {
    const t = String(text || '').toLowerCase();
    return t.includes('이미지를 분석할 수') || t.includes('추출하기 어렵') || t.includes('지원되지 않는');
}

function isNoisyPptxXmlText(text) {
    const t = String(text || '');
    return t.includes('http://schemas.openxmlformats.org') || (t.match(/\{/g) || []).length > 20;
}

async function getPdfDocument(arrayBuffer) {
    if (typeof pdfjsLib === 'undefined') {
        throw new Error('PDF.js 라이브러리가 로드되지 않았습니다.');
    }
    return await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
}

// ==================== MODAL UTILS ====================

window.openModal = function(title, contentHtml) {
    const backdrop = document.getElementById('modal-backdrop');
    const container = document.getElementById('modal-container');
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    
    if (!backdrop || !container) return;
    
    titleEl.textContent = title;
    bodyEl.innerHTML = contentHtml;
    
    // 모달 열 때 히스토리에 추가 (뒤로가기로 모달 닫기 가능)
    window.history.pushState({ modal: true }, '', window.location.href);
    
    backdrop.classList.remove('hidden');
    // For transition effect
    setTimeout(() => {
        container.classList.remove('scale-95', 'opacity-0');
        container.classList.add('scale-100', 'opacity-100');
    }, 10);
}

// showModal은 openModal의 별칭 (calendar.js에서 사용)
window.showModal = window.openModal;

window.closeModal = function() {
    const backdrop = document.getElementById('modal-backdrop');
    const container = document.getElementById('modal-container');
    
    if (!backdrop || !container) return;

    if (window.__activeRefineModalFileId) { // ✅ 수정
        window.__refineModalDismissed = window.__refineModalDismissed || {}; // ✅ 수정
        window.__refineModalDismissed[window.__activeRefineModalFileId] = true; // ✅ 수정
        window.__activeRefineModalFileId = null; // ✅ 수정
    } // ✅ 수정
    
    // 모달이 열려있는 상태 확인
    const isOpen = !backdrop.classList.contains('hidden');
    
    container.classList.remove('scale-100', 'opacity-100');
    container.classList.add('scale-95', 'opacity-0');
    
    setTimeout(() => {
        backdrop.classList.add('hidden');
    }, 300);
    
    // 모달이 히스토리에 있으면 뒤로가기 (자연스러운 흐름)
    if (isOpen && window.history.state && window.history.state.modal) {
        window.history.back();
    }
}

function updateRefiningProgress(fileId, percent) { // ✅ 수정
    REFINING_PROGRESS[fileId] = Math.max(0, Math.min(100, Math.round(percent))); // ✅ 수정
    if (activeTab === 'inbox' || activeTab === 'events') { // ✅ 수정
        renderMainContent(); // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

function startRefiningProgressAnimation(fileId, startPercent = 55, targetPercent = 88) { // ✅ 수정
    stopRefiningProgressAnimation(fileId); // ✅ 수정
    updateRefiningProgress(fileId, startPercent); // ✅ 수정
    REFINING_PROGRESS_TIMERS[fileId] = setInterval(() => { // ✅ 수정
        const current = REFINING_PROGRESS[fileId] || startPercent; // ✅ 수정
        if (current >= targetPercent || !REFINING_IN_PROGRESS[fileId]) { // ✅ 수정
            stopRefiningProgressAnimation(fileId); // ✅ 수정
            return; // ✅ 수정
        } // ✅ 수정
        updateRefiningProgress(fileId, current + 1); // ✅ 수정
    }, 700); // ✅ 수정
} // ✅ 수정

function stopRefiningProgressAnimation(fileId) { // ✅ 수정
    if (REFINING_PROGRESS_TIMERS[fileId]) { // ✅ 수정
        clearInterval(REFINING_PROGRESS_TIMERS[fileId]); // ✅ 수정
        delete REFINING_PROGRESS_TIMERS[fileId]; // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

window.showExtractedText = async function(fileId, fileName = '', showRefined = null) {
    // 작은 로딩 표시
    openModal(fileName || '텍스트 추출 결과', `
        <div class="flex items-center justify-center py-12">
            <div class="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin"></div>
        </div>
    `);

    try {
        const rawText = await getExtractedText(fileId);
        
        if (!rawText || rawText.trim().length === 0) {
            openModal(fileName || '텍스트 추출 결과', `
                <div class="p-12 text-center text-gray-400">
                    <div class="mb-4 opacity-20">${icon('fileText', 48, 'mx-auto')}</div>
                    <p>추출된 텍스트가 없습니다.</p>
                    <p class="text-xs mt-2">파일이 분석 중이거나 텍스트가 없는 파일입니다.</p>
                </div>
            `);
            return;
        }

        // 캐시된 정리 텍스트 확인
        const refinedText = REFINED_TEXT_CACHE[fileId];
        const hasRefined = !!refinedText;
        
        // showRefined가 명시되지 않았으면, 정리된 텍스트가 있으면 그걸 보여줌
        const displayRefined = showRefined === null ? hasRefined : showRefined;
        const textToShow = displayRefined && refinedText ? refinedText : rawText;
        
        const fileExtension = (String(fileName || '').split('.').pop() || 'txt').toUpperCase();
        const lineCount = textToShow.split('\n').filter(line => line.trim().length > 0).length;
        const charCount = textToShow.trim().length;
        const formattedText = textToShow.split('\n').map(line => 
            `<p class="mb-2">${escapeHtml(line) || '&nbsp;'}</p>`
        ).join('');
        
        openModal(fileName || '텍스트 추출 결과', `
            <div class="space-y-5">
                <section class="rounded-2xl border border-gray-200 bg-gradient-to-br from-gray-50 via-white to-gray-50/80 p-5">
                    <div class="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                        <div class="min-w-0">
                            <div class="flex items-center gap-3 mb-3">
                                <span class="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-gray-200 text-primary shadow-sm">
                                    ${icon(displayRefined ? 'sparkles' : 'fileText', 16)}
                                </span>
                                <div class="min-w-0">
                                    <p class="text-[11px] font-black uppercase tracking-[0.18em] ${displayRefined ? 'text-emerald-600' : 'text-gray-500'}">
                                        ${displayRefined ? 'AI Refined Copy' : 'Original File Preview'}
                                    </p>
                                    <h4 class="text-lg font-black text-gray-900 truncate">${escapeHtml(fileName || '텍스트 추출 결과')}</h4>
                                </div>
                            </div>
                            <div class="flex flex-wrap gap-2">
                                <span class="inline-flex items-center rounded-full bg-white border border-gray-200 px-3 py-1 text-xs font-semibold text-gray-600">${fileExtension}</span>
                                <span class="inline-flex items-center rounded-full bg-white border border-gray-200 px-3 py-1 text-xs font-semibold text-gray-600">${lineCount.toLocaleString('ko-KR')} lines</span>
                                <span class="inline-flex items-center rounded-full bg-white border border-gray-200 px-3 py-1 text-xs font-semibold text-gray-600">${charCount.toLocaleString('ko-KR')} chars</span>
                                ${displayRefined ? `<span class="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">${icon('check', 12, 'mr-1')}AI 정리본</span>` : `<span class="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600">원본 텍스트</span>`}
                            </div>
                        </div>
                        <div class="flex items-center gap-2">
                            ${displayRefined ? `
                                <button 
                                    data-file-id="${fileId}"
                                    data-file-name="${escapeHtml(fileName)}"
                                    onclick="showExtractedText(this.dataset.fileId, this.dataset.fileName, false)" 
                                    class="px-3.5 py-2 bg-white border border-gray-200 text-gray-700 rounded-xl text-sm font-semibold hover:bg-gray-50 transition">
                                    원본 보기
                                </button>
                            ` : hasRefined ? `
                                <button 
                                    data-file-id="${fileId}"
                                    data-file-name="${escapeHtml(fileName)}"
                                    onclick="showExtractedText(this.dataset.fileId, this.dataset.fileName, true)" 
                                    class="px-3.5 py-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-sm font-semibold hover:bg-emerald-100 transition flex items-center gap-1.5">
                                    ${icon('check', 14)}
                                    정리본 보기
                                </button>
                            ` : ''}
                            ${!displayRefined ? `
                                <button 
                                    data-file-id="${fileId}"
                                    data-file-name="${escapeHtml(fileName)}"
                                    onclick="refineTextWithAI(this.dataset.fileId, this.dataset.fileName)" 
                                    class="px-4 py-2 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary-600 transition flex items-center gap-2 shadow-sm">
                                    ${icon('sparkles', 16)}
                                    AI로 정리하기
                                </button>
                            ` : ''}
                        </div>
                    </div>
                </section>
                <section class="rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-sm">
                    <div class="flex items-center justify-between px-5 py-3 border-b border-gray-100 bg-gray-50/80">
                        <div class="flex items-center gap-2 text-sm text-gray-600 font-semibold">
                            ${icon('book', 15)}
                            <span>${displayRefined ? '정리된 텍스트' : '원본 텍스트'}</span>
                        </div>
                        <span class="text-[11px] font-medium text-gray-400">스크롤하여 전체 내용 보기</span>
                    </div>
                    <div id="text-content-${fileId}" class="max-h-[62vh] overflow-y-auto bg-white">
                        <div class="mx-auto max-w-4xl px-5 py-6">
                            <div class="rounded-2xl border border-gray-100 bg-gradient-to-b from-white to-gray-50/40 px-5 py-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]">
                                <div class="font-mono text-[14px] leading-7 text-gray-800 whitespace-pre-wrap break-words">
                                    ${formattedText}
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </div>
        `);
    } catch (err) {
        console.error('텍스트 추출 실패:', err);
        openModal('오류 발생', `
            <div class="p-6 text-center">
                <p class="text-red-600 font-medium mb-2">텍스트를 불러올 수 없습니다</p>
                <p class="text-sm text-gray-500">${err.message}</p>
                <button onclick="closeModal()" class="mt-4 px-4 py-2 bg-primary text-white rounded-lg">닫기</button>
            </div>
        `);
    }
}

window.refineTextWithAI = async function(fileId, fileName) {
    window.__refineModalDismissed = window.__refineModalDismissed || {}; // ✅ 수정
    window.__refineModalDismissed[fileId] = false; // ✅ 수정
    window.__activeRefineModalFileId = fileId; // ✅ 수정
    REFINING_IN_PROGRESS[fileId] = true; // ✅ 수정
    updateRefiningProgress(fileId, 10); // ✅ 수정

    // 모달 전체를 로딩 상태로 변경
    openModal(fileName || 'AI 텍스트 정리', `
        <div class="flex flex-col items-center justify-center py-20 text-gray-500">
            <div class="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4"></div>
            <p class="font-medium text-gray-600">AI가 텍스트를 정리하고 있습니다...</p>
            <p class="text-xs text-gray-400 mt-2">잠시만 기다려주세요</p>
            <p class="text-xs text-primary font-semibold mt-2">10%</p>
        </div>
    `);

    try {
        const rawText = await getExtractedText(fileId);
        if (!rawText) throw new Error('텍스트를 찾을 수 없습니다');
        updateRefiningProgress(fileId, 35); // ✅ 수정

        if (!aiClient) throw new Error('AI 클라이언트가 초기화되지 않았습니다');
        updateRefiningProgress(fileId, 55); // ✅ 수정
        startRefiningProgressAnimation(fileId, 55, 88); // ✅ 수정

        // OpenAI API 호출하여 텍스트 정리
        const response = await aiClient.request('/chat/completions', {
            model: 'gpt-4.1-mini',
            messages: [
                {
                    role: 'system',
                    content: '당신은 문서 텍스트를 깔끔하게 정리하는 전문가입니다. 주어진 텍스트에서 불필요한 공백, 특수문자, 중복 내용을 제거하고 문단을 구조화하여 읽기 쉽게 만드세요. 원본 내용의 의미는 절대 바꾸지 말고, 단지 형식만 다듬으세요. 마크다운 포맷을 사용하지 말고 일반 텍스트로 출력하세요.'
                },
                {
                    role: 'user',
                    content: `다음 텍스트를 깔끔하게 정리해주세요:\n\n${rawText.substring(0, 8000)}` // 토큰 제한 고려
                }
            ],
            temperature: 0.3,
            max_tokens: 4000
        });
        stopRefiningProgressAnimation(fileId); // ✅ 수정
        updateRefiningProgress(fileId, 90); // ✅ 수정
        
        const refinedText = response.choices[0].message.content;

        // 캐시에 저장
        REFINED_TEXT_CACHE[fileId] = refinedText;
        
        // 로컬 스토리지에도 저장
        try {
            const cached = JSON.parse(localStorage.getItem('refined_text_cache') || '{}');
            cached[fileId] = refinedText;
            localStorage.setItem('refined_text_cache', JSON.stringify(cached));
        } catch (e) {
            console.warn('로컬 스토리지 저장 실패:', e);
        }

        updateRefiningProgress(fileId, 100); // ✅ 수정

        // 정리된 텍스트를 보여주는 모달로 재렌더링 (사용자가 닫지 않은 경우에만)
        const dismissed = !!window.__refineModalDismissed?.[fileId]; // ✅ 수정
        if (!dismissed) { // ✅ 수정
            showExtractedText(fileId, fileName, true); // ✅ 수정
            window.__activeRefineModalFileId = null; // ✅ 수정
        } // ✅ 수정

    } catch (err) {
        console.error('AI 정리 실패:', err);
        stopRefiningProgressAnimation(fileId); // ✅ 수정
        openModal('AI 정리 실패', `
            <div class="p-12 text-center">
                <p class="text-red-600 font-medium mb-2">AI 정리에 실패했습니다</p>
                <p class="text-sm text-gray-500 mb-4">${err.message}</p>
                <button 
                    data-file-id="${fileId}"
                    data-file-name="${escapeHtml(fileName)}"
                    onclick="showExtractedText(this.dataset.fileId, this.dataset.fileName, false)" 
                    class="px-4 py-2 bg-primary text-white rounded-lg text-sm font-bold hover:bg-primary-600 transition">
                    원본 텍스트 보기
                </button>
            </div>
        `);
        updateRefiningProgress(fileId, 0); // ✅ 수정
    } finally { // ✅ 수정
        stopRefiningProgressAnimation(fileId); // ✅ 수정
        REFINING_IN_PROGRESS[fileId] = false; // ✅ 수정
        if (REFINING_PROGRESS[fileId] >= 100) { // ✅ 수정
            delete REFINING_PROGRESS[fileId]; // ✅ 수정
        } // ✅ 수정
        if (window.__activeRefineModalFileId === fileId) { // ✅ 수정
            window.__activeRefineModalFileId = null; // ✅ 수정
        } // ✅ 수정
        if (activeTab === 'inbox' || activeTab === 'events') { // ✅ 수정
            renderMainContent(); // ✅ 수정
        } // ✅ 수정
    }
}

window.refineTextInBackground = async function(fileId, fileName) {
    if (REFINING_IN_PROGRESS[fileId]) {
        console.log(`⏭️ 이미 정리 진행 중: ${fileName}`);
        return; // 이미 진행 중
    }
    
    if (REFINED_TEXT_CACHE[fileId]) {
        console.log(`✅ 이미 정리 완료됨: ${fileName}`);
        return; // 이미 완료됨
    }
    
    // 즉시 UI 업데이트 (정리 중 상태로)
    REFINING_IN_PROGRESS[fileId] = true;
    updateRefiningProgress(fileId, 10); // ✅ 수정
    if (activeTab === 'inbox' || activeTab === 'events') {
        renderMainContent();
    }
    
    console.log(`🔄 [백그라운드] AI 텍스트 정리 시작: ${fileName}`);
    
    try {
        const rawText = await window.getExtractedText(fileId);
        updateRefiningProgress(fileId, 35); // ✅ 수정
        
        if (!rawText) {
            throw new Error('텍스트를 추출할 수 없습니다. 파일이 아직 처리 중이거나 텍스트가 없는 파일일 수 있습니다.');
        }
        
        if (!window.aiClient) {
            throw new Error('OpenAI API 키가 설정되지 않았습니다. config/env.js를 확인해주세요.');
        }

        updateRefiningProgress(fileId, 55); // ✅ 수정
        startRefiningProgressAnimation(fileId, 55, 88); // ✅ 수정

        const response = await window.aiClient.request('/chat/completions', {
            model: 'gpt-4.1-mini',
            messages: [
                {
                    role: 'system',
                    content: '당신은 문서 텍스트를 깔끔하게 정리하는 전문가입니다. 주어진 텍스트에서 불필요한 공백, 특수문자, 중복 내용을 제거하고 문단을 구조화하여 읽기 쉽게 만드세요. 원본 내용의 의미는 절대 바꾸지 말고, 단지 형식만 다듬으세요.'
                },
                {
                    role: 'user',
                    content: `다음 텍스트를 깔끔하게 정리해주세요:\n\n${rawText.substring(0, 8000)}`
                }
            ],
            temperature: 0.3,
            max_tokens: 4000
        });
        stopRefiningProgressAnimation(fileId); // ✅ 수정
        updateRefiningProgress(fileId, 90); // ✅ 수정
        
        const refinedText = response.choices[0].message.content;
        
        // 캐시에 저장
        REFINED_TEXT_CACHE[fileId] = refinedText;
        
        // 로컬 스토리지에도 저장
        try {
            const cached = JSON.parse(localStorage.getItem('refined_text_cache') || '{}');
            cached[fileId] = refinedText;
            localStorage.setItem('refined_text_cache', JSON.stringify(cached));
        } catch (e) {
            console.warn('로컬 스토리지 저장 실패:', e);
        }

        updateRefiningProgress(fileId, 100); // ✅ 수정
        
        console.log(`✅ [백그라운드] AI 텍스트 정리 완료: ${fileName}`);
        
    } catch (err) {
        console.error(`❌ [백그라운드] AI 텍스트 정리 실패: ${fileName}`, err);
        stopRefiningProgressAnimation(fileId); // ✅ 수정
        updateRefiningProgress(fileId, 0); // ✅ 수정
    } finally {
        stopRefiningProgressAnimation(fileId); // ✅ 수정
        REFINING_IN_PROGRESS[fileId] = false;
        if (REFINING_PROGRESS[fileId] >= 100) { // ✅ 수정
            delete REFINING_PROGRESS[fileId]; // ✅ 수정
        } // ✅ 수정
        
        // UI 업데이트 (현재 탭에서만)
        if (activeTab === 'inbox' || activeTab === 'events') {
            renderMainContent();
        }
    }
}

function getFileKind(mimeType, ext) {
    if (mimeType.startsWith('audio/') || ['mp3', 'm4a', 'wav', 'ogg'].includes(ext)) return 'AUDIO';
    if (mimeType.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) return 'IMAGE';
    if (mimeType === 'application/pdf' || ext === 'pdf') return 'PDF';
    if (['xls', 'xlsx'].includes(ext) || mimeType.includes('spreadsheet') || mimeType === 'application/vnd.ms-excel' || mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') return 'DOC';
    if (['doc', 'docx', 'hwp', 'hwpx', 'txt', 'rtf', 'odt', 'ppt', 'pptx'].includes(ext)) return 'DOC';
    if (mimeType.includes('officedocument') || mimeType.includes('msword') || mimeType.includes('presentation')) return 'DOC';
    if (mimeType === 'application/x-hwp' || mimeType === 'application/haansofthwp' || mimeType === 'application/vnd.hancom.hwp') return 'DOC';
    if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext) || mimeType.includes('zip') || mimeType.includes('compressed')) return 'ARCHIVE';
    if (mimeType.startsWith('text/')) return 'TEXT';
    return 'OTHER';
}
