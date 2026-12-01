// ==================== INBOX RENDERING & FILE HANDLING ====================

function renderInboxView() {
    const inboxYears = [...new Set([new Date().getFullYear(), ...filterYearlyRecordEvents(EVENTS).map(event => parseInt(event.year)).filter(Boolean)])].sort((a, b) => b - a); // ✅ 수정

    return `
        <div class="max-w-5xl mx-auto space-y-6">
            <!-- Upload Area -->
            <div 
                id="drop-zone"
                class="bg-white border-2 border-dashed border-gray-200 rounded-[28px] p-12 text-center hover:border-gray-400 hover:bg-gray-50 transition-all cursor-pointer group"
                onclick="document.getElementById('file-input').click()"
                onover="this.classList.add('border-gray-400', 'bg-gray-50')"
                onout="this.classList.remove('border-gray-400', 'bg-gray-50')"
                ondrop="handleFileDrop(event)"
                ondragover="event.preventDefault(); this.classList.add('border-gray-400', 'bg-gray-50')"
                ondragleave="this.classList.remove('border-gray-400', 'bg-gray-50')"
            >
                <input type="file" id="file-input" class="hidden" multiple onchange="handleFileUpload(event)">
                <div class="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                    ${icon('uploadCloud', 32, 'text-gray-600')}
                </div>
                <h3 class="text-lg font-bold text-gray-900 mb-1">여기에 파일을 끌어다 놓으세요</h3>
                <p class="text-sm text-gray-500 mb-6">회의록, 영수증, 공문, 발표자료 등 무엇이든 좋습니다.</p>
                <div class="flex items-center justify-center gap-4 text-xs font-medium text-gray-400">
                    <span class="flex items-center gap-1">${icon('check', 14)} PDF, DOCX</span>
                    <span class="flex items-center gap-1">${icon('check', 14)} 이미지, 오디오</span>
                </div>
                <div class="mt-3 text-xs text-gray-500 bg-gray-50 border border-gray-200 px-3 py-1.5 rounded-xl inline-block">
                    HWPX는 텍스트 추출을 지원합니다. HWP는 파일에 따라 PDF 변환이 필요할 수 있습니다. PPTX는 텍스트 추출 후 필요시 OCR로 보강합니다.
                </div>
            </div>

            <!-- Upload Progress (Hidden by default) -->
            <div id="upload-progress" class="hidden bg-white rounded-2xl p-4 border border-gray-200 shadow-sm">
                <div class="flex justify-between text-sm mb-2">
                    <span id="upload-status" class="font-medium text-gray-700">업로드 중...</span>
                    <span id="progress-percent" class="text-gray-900 font-bold">0%</span>
                </div>
                <div class="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div id="progress-bar" class="h-full bg-gray-900 transition-all duration-300" style="width: 0%"></div>
                </div>
            </div>

            <!-- File List -->
            <div class="bg-white rounded-[28px] border border-gray-200 shadow-sm overflow-hidden">
                <div class="p-6 border-b border-gray-100 flex justify-between items-center">
                    <h3 class="font-bold text-gray-900">처리 대기열</h3>
                    <div class="flex gap-2">
                        <select id="year-selector" onchange="updateEventSelector()" class="text-sm border-gray-200 rounded-xl px-2 py-1 focus:ring-gray-300 focus:border-gray-300">
                            ${inboxYears.map(year => `<option value="${year}">${year}년</option>`).join('')}
                        </select>
                        <select id="event-selector" class="text-sm border-gray-200 rounded-xl px-2 py-1 focus:ring-gray-300 focus:border-gray-300">
                            <option value="">미분류 (나중에 정리)</option>
                        </select>
                    </div>
                </div>
                <div class="divide-y divide-gray-50">
                    ${MOCK_FILES.length === 0 ? `
                        <div class="p-12 text-center text-gray-400">
                            <div class="mb-4 opacity-20">${icon('inbox', 48, 'mx-auto')}</div>
                            <p>아직 업로드된 파일이 없습니다.</p>
                        </div>
                    ` : MOCK_FILES.map(file => `
                        <div class="p-4 hover:bg-gray-50 transition flex items-center gap-4" data-file-id="${file.id}">
                            <div class="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center text-gray-400">
                                ${icon(file.type === 'pdf' ? 'fileText' : file.type === 'audio' ? 'mic' : 'inbox')}
                            </div>
                            <div class="flex-1 min-w-0">
                                <div class="flex items-center gap-2 mb-1">
                                    <span class="text-sm font-bold text-gray-900 truncate">${escapeHtml(file.name)}</span>
                                    <span class="text-[10px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full font-medium">${file.tag}</span>
                                </div>
                                <p class="text-xs text-gray-500 truncate">${file.summary}</p>
                                <div class="flex items-center gap-2 mt-2">
                                    <span class="text-[10px] text-gray-400 flex items-center gap-1">${icon('clock', 10)} ${file.date}</span>
                                    ${PDF_VISION_JOBS[file.id] ? `
                                        <button onclick="continuePdfVisionAnalysis('${file.id}')" class="text-[10px] text-gray-600 hover:underline font-bold flex items-center gap-0.5">
                                            ${icon('sparkles', 10)} 나머지 페이지 분석하기
                                        </button>
                                    ` : ''}
                                </div>
                            </div>
                            <div class="flex items-center gap-2">
                                <!-- 📁 분류 버튼 -->
                                <button 
                                    onclick="openClassifyFileModal('${file.id}', '${escapeHtml(file.name)}')"
                                    class="px-2.5 py-1.5 text-[10px] font-medium ${file.event_id ? 'text-gray-700 bg-gray-100 border-gray-200' : 'text-gray-600 bg-white border-gray-200'} rounded-xl border hover:border-gray-300 transition shadow-sm flex items-center gap-1">
                                    ${icon('folder', 12)} ${file.event_id ? '분류됨' : '분류'}
                                </button>
                                
                                <!-- 원본 보기 버튼 -->
                                <button 
                                    data-file-id="${file.id}"
                                    data-file-name="${escapeHtml(file.name)}"
                                    onclick="showExtractedText(this.dataset.fileId, this.dataset.fileName, false)" 
                                    class="px-2.5 py-1.5 text-[10px] font-medium text-gray-600 bg-white rounded-xl border border-gray-200 hover:border-gray-300 transition shadow-sm">
                                    원본 보기
                                </button>

                                ${file.status === 'failed' ? `
                                    <button
                                        onclick="reprocessStoredFile('${file.id}')"
                                        class="px-2.5 py-1.5 text-[10px] font-medium text-red-600 bg-red-50 rounded-xl border border-red-100 hover:border-red-200 transition shadow-sm flex items-center gap-1">
                                        ${icon('search', 12)} 다시 분석
                                    </button>
                                ` : ''}
                                
                                <!-- AI 정리 버튼 (조건부) -->
                                ${REFINING_IN_PROGRESS[file.id] ? `
                                    <span class="px-2.5 py-1.5 text-[10px] text-gray-600 bg-gray-100 rounded-xl border border-gray-200 font-medium flex items-center gap-1 shadow-sm">
                                        <span class="inline-block w-2 h-2 border border-amber-500 border-t-transparent rounded-full animate-spin"></span>
                                        정리 중 ${REFINING_PROGRESS[file.id] || 0}%
                                    </span>
                                ` : REFINED_TEXT_CACHE[file.id] ? `
                                    <button 
                                        data-file-id="${file.id}"
                                        data-file-name="${escapeHtml(file.name)}"
                                        onclick="showExtractedText(this.dataset.fileId, this.dataset.fileName, true)" 
                                        class="px-2.5 py-1.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 rounded-xl border border-emerald-200 hover:border-emerald-300 transition shadow-sm flex items-center gap-1">
                                        ${icon('check', 12)} AI 정리본
                                    </button>
                                ` : `
                                    <button 
                                        data-file-id="${file.id}"
                                        data-file-name="${escapeHtml(file.name)}"
                                        onclick="refineTextInBackground(this.dataset.fileId, this.dataset.fileName)" 
                                        class="px-2.5 py-1.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 rounded-xl border border-emerald-200 hover:border-emerald-300 transition shadow-sm flex items-center gap-1">
                                        ${icon('sparkles', 12)} AI로 정리
                                    </button>
                                `}
                                
                                <!-- 삭제 버튼 -->
                                <button onclick="deleteFile('${file.id}', '${escapeHtml(file.name)}')" class="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition">
                                    ${icon('trash', 18)}
                                </button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;
}

function formatFileSize(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    while (size >= 1024 && unitIndex < units.length - 1) {
        size /= 1024;
        unitIndex += 1;
    }
    return `${size.toFixed(size >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function getUploadErrorMessage(file, error) {
    const rawMessage = error?.message || '';
    const fileSizeLabel = formatFileSize(file?.size || 0);
    
    if (/maximum allowed size|exceeded the maximum allowed size/i.test(rawMessage)) {
        return `${file.name} 업로드 실패: 파일 크기(${fileSizeLabel})가 현재 스토리지 업로드 제한을 초과했습니다. PDF 압축 또는 파일 분할 후 다시 시도해주세요.`;
    }
    
    return `${file.name} 업로드 실패: ${rawMessage || '알 수 없는 오류가 발생했습니다.'}`;
}

async function handleFileUpload(event) {
    const files = Array.from(event.target.files);
    if (files.length === 0) return;
    await processFiles(files);
}

async function handleFileDrop(event) {
    event.preventDefault();
    event.currentTarget.classList.remove('border-primary', 'bg-primary-50/50');
    const files = Array.from(event.dataTransfer.files);
    if (files.length === 0) return;
    await processFiles(files);
}

async function processFiles(files) {
    if (initError || !supabaseClient) {
        alert('시스템 초기화 오류로 파일을 업로드할 수 없습니다.');
        return;
    }
    
    let eventId = document.getElementById('event-selector')?.value || null; // ✅ 수정
    let uploadAsMeetingBox = eventId === MEETING_BOX_SELECT_VALUE; // ✅ 수정
    if (uploadAsMeetingBox) { // ✅ 수정
        const year = Number(document.getElementById('year-selector')?.value || new Date().getFullYear()); // ✅ 수정
        const meetingEvent = await getOrCreateMeetingBoxEvent(year); // ✅ 수정
        eventId = meetingEvent.id; // ✅ 수정
    } // ✅ 수정
    const progressDiv = document.getElementById('upload-progress');
    const statusText = document.getElementById('upload-status');
    const progressBar = document.getElementById('progress-bar');
    const percentText = document.getElementById('progress-percent');
    
    progressDiv.classList.remove('hidden');
    
    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const currentOrgId = getCurrentOrgId(); // ✅ 수정
        if (!currentOrgId) { // ✅ 수정
            alert('현재 조직을 찾을 수 없어 업로드를 중단합니다. 새로고침 후 다시 시도해 주세요.'); // ✅ 수정
            break; // ✅ 수정
        } // ✅ 수정
        const baseProgress = (i / files.length) * 100;
        const stepProgress = 100 / files.length;
        
        try {
            statusText.textContent = `${file.name} 업로드 중...`;
            const fileExt = file.name.split('.').pop().toLowerCase();
            const safeFileName = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
            const filePath = `inbox/${safeFileName}`;
            
            const { data: uploadData, error: uploadError } = await supabaseClient.storage
                .from('asso-files')
                .upload(filePath, file);
                
            if (uploadError) throw uploadError;
            
            const fileKind = getFileKind(file.type, fileExt);
            const { data: fileRecord, error: dbError } = await supabaseClient
                .from('files')
                .insert({
                    org_id: currentOrgId,  // 🔒 동적 조직 ID // ✅ 수정
                    event_id: eventId,
                    inbox_tag: uploadAsMeetingBox ? 'MEETING' : null, // ✅ 수정
                    original_name: file.name,
                    mime_type: file.type || 'application/octet-stream',
                    file_kind: fileKind,
                    storage_key: filePath,
                    size_bytes: file.size,
                    status: 'PROCESSING'
                })
                .select().single();
                
            if (dbError) throw dbError;
            
            MOCK_FILES.unshift({
                id: fileRecord.id,
                name: file.name,
                type: fileKind.toLowerCase(),
                tag: 'AI 분석 중...',
                status: 'processing',
                summary: `파일 크기: ${(file.size / 1024).toFixed(1)} KB`,
                date: '방금',
                created_at: fileRecord.created_at || new Date().toISOString(), // ✅ 수정
                inbox_tag: uploadAsMeetingBox ? 'MEETING' : null, // ✅ 수정
                tag: uploadAsMeetingBox ? '회의록 후보' : 'AI 분석 중...', // ✅ 수정
                org_id: currentOrgId, // ✅ 수정
                event_id: eventId
            });
            if (typeof setCachedData === 'function') setCachedData('FILES', MOCK_FILES); // ✅ 수정
            
            // 🔧 백그라운드 처리 (AI 클라이언트 없어도 파일 처리는 진행)
            embedAndStoreFile(fileRecord.id, file).catch(err => {
                console.error('파일 처리 실패:', err);
                // ✅ 수정: 원본은 보존하고 분석 실패로 표시
                updateFileStatus(fileRecord.id, 'failed', '원문 분석 실패');
            });
            
            // 📋 파일 분류 (AI 또는 기본 규칙)
            if (window.aiClient) {
                classifyFileInBackground(fileRecord.id, file.name, fileKind).catch(err => {
                    console.warn('AI 분류 실패, 기본 분류 적용:', err);
                    setDefaultFileTag(fileRecord.id, file.name, fileKind);
                });
            } else {
                // AI 클라이언트가 없으면 기본 분류 적용
                setDefaultFileTag(fileRecord.id, file.name, fileKind);
            }
            
            progressBar.style.width = `${((i + 1) / files.length) * 100}%`;
            percentText.textContent = `${Math.round(((i + 1) / files.length) * 100)}%`;
            
        } catch (error) {
            console.error('업로드 오류:', error);
            alert(getUploadErrorMessage(file, error));
        }
    }
    
    setTimeout(() => {
        progressDiv.classList.add('hidden');
        if (activeTab === 'inbox') renderMainContent();
    }, 1500);
}

// showExtractedText는 utils.js에서 window.showExtractedText로 정의됨
// 여기서는 삭제하고 global 함수를 사용

async function deleteFile(fileId, fileName) {
    if (!confirm(`"${fileName}" 파일을 삭제하시겠습니까?`)) return;
    try {
        // 🔧 1. files 테이블에서 storage_key 조회
        const { data: file, error: selectError } = await supabaseClient
            .from('files')
            .select('storage_key')
            .eq('id', fileId)
            .eq('org_id', getCurrentOrgId()) // ✅ 수정
            .single();
        
        if (selectError) throw new Error(`파일 정보 조회 실패: ${selectError.message}`);
        
        // 🔧 2. Storage에서 파일 제거
        if (file?.storage_key) {
            const { error: storageError } = await supabaseClient.storage
                .from('asso-files')
                .remove([file.storage_key]);
            
            if (storageError) {
                console.warn('Storage 삭제 실패:', storageError);
                // Storage 삭제 실패해도 계속 진행 (이미 없을 수 있음)
            }
        }
        
        // 🔧 3. files 테이블에서 행 삭제
        const { error: deleteError } = await supabaseClient
            .from('files')
            .delete()
            .eq('id', fileId)
            .eq('org_id', getCurrentOrgId()); // ✅ 수정
        
        if (deleteError) throw new Error(`DB 삭제 실패: ${deleteError.message}`);
        
        // 🔧 4. UI에서 제거 (성공 시에만)
        MOCK_FILES = MOCK_FILES.filter(f => f.id !== fileId);
        if (typeof setCachedData === 'function') setCachedData('FILES', MOCK_FILES); // ✅ 수정
        if (activeTab === 'inbox') renderMainContent();
        
        console.log(`✅ 파일 삭제 완료: ${fileName}`);
    } catch (e) {
        console.error('❌ 삭제 실패:', e);
        alert(`삭제 실패: ${e.message}\n\n권한이 없거나 파일이 이미 삭제되었을 수 있습니다.`);
    }
}

function updateEventSelector() {
    const yearSelector = document.getElementById('year-selector');
    const eventSelector = document.getElementById('event-selector');
    if (!yearSelector || !eventSelector) return;
    
    const selectedYear = yearSelector.value;
    eventSelector.innerHTML = '<option value="">미분류 (나중에 정리)</option>';
    
    const filteredEvents = filterYearlyRecordEvents(EVENTS).filter(event => event.year.toString() === selectedYear); // ✅ 수정
    const typeIcons = { 'ORIENTATION': '🎓', 'GENERAL_MEETING': '🏛️', 'FESTIVAL': '🎉', 'GRADUATION': '🎓', 'MT': '⛺', 'RETREAT': '⛺', 'MEETING': '📝', 'PROJECT': '💼', 'OTHER': '📁' };

    const meetingOption = document.createElement('option'); // ✅ 수정
    meetingOption.value = MEETING_BOX_SELECT_VALUE; // ✅ 수정
    meetingOption.textContent = '📝 회의록 박스'; // ✅ 수정
    eventSelector.appendChild(meetingOption); // ✅ 수정
    
    filteredEvents.forEach(event => {
        const option = document.createElement('option');
        option.value = event.id;
        option.textContent = `${typeIcons[event.event_type] || '📁'} ${event.name}`;
        eventSelector.appendChild(option);
    });
}

// 📁 파일 분류 모달 열기
window.openClassifyFileModal = function(fileId, fileName) {
    const file = MOCK_FILES.find(f => f.id === fileId);
    const isMeetingBox = isFileClassifiedToMeetingBox(file); // ✅ 수정
    const currentEventId = isMeetingBox ? MEETING_BOX_SELECT_VALUE : (file?.event_id || ''); // ✅ 수정
    const linkedEvent = file?.event_id ? EVENTS.find(e => e.id === file.event_id) : null; // ✅ 수정
    const currentYear = isMeetingBox // ✅ 수정
        ? (typeof getRecordFileYear === 'function' ? getRecordFileYear(file) : new Date().getFullYear()) // ✅ 수정
        : (linkedEvent?.year || new Date().getFullYear()); // ✅ 수정
    
    // 연도별 기록 행사박스만 표시 (학사일정·시험 일정 제외) // ✅ 수정
    const yearlyEvents = filterYearlyRecordEvents(EVENTS); // ✅ 수정
    const thisYear = new Date().getFullYear(); // ✅ 수정
    const years = [...new Set([...yearlyEvents.map(e => parseInt(e.year)), thisYear])].filter(Boolean).sort((a, b) => b - a); // ✅ 수정
    console.log(`📅 사용 가능한 연도:`, years);
    
    // 🎯 현재 연도에 해당하는 행사 필터링
    let currentYearEvents = yearlyEvents.filter(e => parseInt(e.year) === parseInt(currentYear));
    
    // 🔥 이미 분류된 행사가 필터에서 제외되었다면 추가 (중요!)
    if (!isMeetingBox && linkedEvent && !currentYearEvents.find(e => e.id === file.event_id)) { // ✅ 수정
        console.log(`⚠️ 분류된 행사가 필터에서 제외됨, 수동 추가: ${linkedEvent.name}`); // ✅ 수정
        currentYearEvents.push(linkedEvent); // ✅ 수정
    } // ✅ 수정
    
    console.log(`📋 ${currentYear}년 연도별 기록 행사:`, currentYearEvents.map(e => e.name));
    
    const typeIcons = { 
        'ORIENTATION': '🎓', 
        'GENERAL_MEETING': '🏛️', 
        'FESTIVAL': '🎉', 
        'GRADUATION': '🎓',
        'MT': '⛺',
        'RETREAT': '⛺',
        'MEETING': '📝', 
        'PROJECT': '💼', 
        'MIDTERM': '📝',
        'FINAL': '📝',
        'OTHER': '📁' 
    };
    
    // 🎯 초기 행사 옵션 생성 (선택된 연도에 해당하는 것만, 이미 분류된 경우 선택 상태)
    const eventOptions = `
        <option value="${MEETING_BOX_SELECT_VALUE}" ${currentEventId === MEETING_BOX_SELECT_VALUE ? 'selected' : ''}>📝 회의록 박스</option>
        ${currentYearEvents.map(event => 
        `<option value="${event.id}" ${event.id === currentEventId ? 'selected' : ''}>
            ${typeIcons[event.event_type] || '📁'} ${escapeHtml(event.name)}
        </option>`
    ).join('')}`; // ✅ 수정
    
    openModal('파일 분류', `
        <form onsubmit="classifyFile(event, '${fileId}')" class="space-y-6">
            <div class="bg-gray-50 p-4 rounded-xl">
                <p class="text-sm text-gray-600">파일명</p>
                <p class="font-bold text-gray-900 truncate">${escapeHtml(fileName)}</p>
                ${currentEventId ? `<p class="text-xs text-emerald-600 mt-1">✅ 이미 분류된 파일입니다${isMeetingBox ? ': 회의록 박스' : linkedEvent ? `: ${escapeHtml(linkedEvent.name)}` : ''}</p>` : ''} <!-- ✅ 수정 -->
            </div>
            
            <div>
                <label class="block text-sm font-bold text-gray-700 mb-2">📅 연도 선택</label>
                <select id="classify-year" onchange="handleClassifyYearChange('${currentEventId || ''}')" required class="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
                    ${years.map(year => `<option value="${year}" ${year == currentYear ? 'selected' : ''}>${year}년</option>`).join('')}
                    <option value="__new_year__">+ 신규 연도 추가...</option>
                </select>
                <p class="text-xs text-gray-500 mt-2">💡 필요한 연도가 없으면 목록에서 신규 연도를 추가하세요</p>
            </div>
            
            <div>
                <div class="flex items-center justify-between gap-3 mb-2"><label id="classify-event-label" for="classify-event" class="text-sm font-bold text-gray-700">🎯 행사 선택 (${currentYear}년)</label><button type="button" onclick="showClassifyEventCreator()" class="text-sm font-bold text-primary hover:underline">+ 새 행사 추가</button></div> <!-- ✅ 수정 -->
                <select id="classify-event" data-selected-event="${currentEventId}" onchange="handleClassifyEventChange()" required class="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"> <!-- ✅ 수정 -->
                    <option value="">선택하세요</option>
                    ${eventOptions}
                    <option value="__new_event__">+ 새 행사 추가...</option> <!-- ✅ 수정 -->
                </select>
                <div id="classify-new-event-panel" class="hidden mt-3 rounded-xl border border-emerald-100 bg-emerald-50/50 p-3 space-y-2"> <!-- ✅ 수정 -->
                    <label for="classify-new-event-name" class="block text-xs font-bold text-gray-700">새 행사 이름</label> <!-- ✅ 수정 -->
                    <input id="classify-new-event-name" type="text" maxlength="80" placeholder="예: 1학년 대면식, 시험기간 간식이벤트" onkeydown="if(event.key === 'Enter'){event.preventDefault();createClassifyEventBox();}" class="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-primary focus:border-transparent"> <!-- ✅ 수정 -->
                    <div class="grid grid-cols-2 gap-2"> <!-- ✅ 수정 -->
                        <label class="text-xs text-gray-700">시작일 (선택)<input id="classify-new-event-start" type="date" class="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm"></label> <!-- ✅ 수정 -->
                        <label class="text-xs text-gray-700">종료일 (선택)<input id="classify-new-event-end" type="date" class="w-full mt-1 px-3 py-2 border border-gray-200 rounded-lg text-sm"></label> <!-- ✅ 수정 -->
                    </div> <!-- ✅ 수정 -->
                    <p class="text-xs text-gray-500">날짜를 모르면 비워두세요. 날짜 미정으로 보관됩니다.</p> <!-- ✅ 수정 -->
                    <p id="classify-new-event-error" role="alert" class="text-xs text-red-600"></p> <!-- ✅ 수정 -->
                    <div class="flex justify-end gap-2"><button type="button" onclick="hideClassifyEventCreator()" class="px-3 py-2 text-sm text-gray-600">취소</button><button id="classify-new-event-save" type="button" onclick="createClassifyEventBox()" class="px-3 py-2 rounded-lg bg-primary text-white text-sm font-bold disabled:opacity-50">추가하고 선택</button></div> <!-- ✅ 수정 -->
                </div> <!-- ✅ 수정 -->
                <p id="classify-event-feedback" role="status" class="text-xs text-emerald-700 mt-2"></p> <!-- ✅ 수정 -->
            </div>
            
            <div class="flex gap-3 pt-4">
                <button type="button" onclick="closeModal()" class="flex-1 px-4 py-3 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200 transition font-bold">
                    취소
                </button>
                <button id="classify-submit" type="submit" class="flex-1 px-4 py-3 bg-primary text-white rounded-xl hover:bg-primary-dark transition font-bold disabled:opacity-50"> <!-- ✅ 수정 -->
                    ${currentEventId ? '재분류' : '분류하기'}
                </button>
            </div>
        </form>
    `);
    
    console.log(`✅ 파일 분류 모달 열림 - ${currentYear}년 행사 ${currentYearEvents.length}개 표시${currentEventId ? ' (이미 분류됨)' : ''}`);
};

window.handleClassifyYearChange = function(currentEventId = '') { // ✅ 수정
    const select = document.getElementById('classify-year'); // ✅ 수정
    if (!select) return; // ✅ 수정
 // ✅ 수정
    if (select.value !== '__new_year__') { // ✅ 수정
        updateClassifyEventSelector(currentEventId); // ✅ 수정
        return; // ✅ 수정
    } // ✅ 수정
 // ✅ 수정
    const year = Number(prompt('추가할 연도를 입력해주세요. 예: 2026')); // ✅ 수정
    if (!Number.isInteger(year) || year < 2000 || year > 2100) { // ✅ 수정
        alert('2000년부터 2100년 사이의 연도를 입력해주세요.'); // ✅ 수정
        select.value = String(new Date().getFullYear()); // ✅ 수정
        updateClassifyEventSelector(currentEventId); // ✅ 수정
        return; // ✅ 수정
    } // ✅ 수정
 // ✅ 수정
    if (![...select.options].some(option => Number(option.value) === year)) { // ✅ 수정
        const option = document.createElement('option'); // ✅ 수정
        option.value = String(year); // ✅ 수정
        option.textContent = `${year}년`; // ✅ 수정
        select.insertBefore(option, select.querySelector('option[value="__new_year__"]')); // ✅ 수정
    } // ✅ 수정
 // ✅ 수정
    select.value = String(year); // ✅ 수정
    updateClassifyEventSelector(currentEventId); // ✅ 수정
}; // ✅ 수정

let isCreatingClassifyEventBox = false; // ✅ 수정

window.showClassifyEventCreator = function() { // ✅ 수정
    if (isCreatingClassifyEventBox) return; // ✅ 수정
    const select = document.getElementById('classify-event'); // ✅ 수정
    const panel = document.getElementById('classify-new-event-panel'); // ✅ 수정
    if (!select || !panel) return; // ✅ 수정
    if (select.value !== '__new_event__') select.dataset.selectedEvent = select.value; // ✅ 수정
    select.value = '__new_event__'; // ✅ 수정
    panel.classList.remove('hidden'); // ✅ 수정
    document.getElementById('classify-new-event-error').textContent = ''; // ✅ 수정
    document.getElementById('classify-event-feedback').textContent = ''; // ✅ 수정
    document.getElementById('classify-new-event-name').focus(); // ✅ 수정
}; // ✅ 수정

window.hideClassifyEventCreator = function(restoreSelection = true) { // ✅ 수정
    if (isCreatingClassifyEventBox) return; // ✅ 수정
    const select = document.getElementById('classify-event'); // ✅ 수정
    const panel = document.getElementById('classify-new-event-panel'); // ✅ 수정
    if (panel) panel.classList.add('hidden'); // ✅ 수정
    if (restoreSelection && select?.value === '__new_event__') select.value = select.dataset.selectedEvent || ''; // ✅ 수정
    const input = document.getElementById('classify-new-event-name'); // ✅ 수정
    if (input) input.value = ''; // ✅ 수정
    ['classify-new-event-start', 'classify-new-event-end'].forEach(id => { const input = document.getElementById(id); if (input) input.value = ''; }); // ✅ 수정
    const error = document.getElementById('classify-new-event-error'); // ✅ 수정
    if (error) error.textContent = ''; // ✅ 수정
}; // ✅ 수정

window.handleClassifyEventChange = function() { // ✅ 수정
    const select = document.getElementById('classify-event'); // ✅ 수정
    if (!select) return; // ✅ 수정
    if (select.value === '__new_event__') { showClassifyEventCreator(); return; } // ✅ 수정
    select.dataset.selectedEvent = select.value; // ✅ 수정
    hideClassifyEventCreator(false); // ✅ 수정
    document.getElementById('classify-event-feedback').textContent = ''; // ✅ 수정
}; // ✅ 수정

window.createClassifyEventBox = async function() { // ✅ 수정
    if (isCreatingClassifyEventBox) return null; // ✅ 수정
    const yearSelect = document.getElementById('classify-year'); // ✅ 수정
    const eventSelect = document.getElementById('classify-event'); // ✅ 수정
    const nameInput = document.getElementById('classify-new-event-name'); // ✅ 수정
    const errorLabel = document.getElementById('classify-new-event-error'); // ✅ 수정
    if (!yearSelect || !eventSelect || !nameInput || !errorLabel) return null; // ✅ 수정
    const year = Number(yearSelect.value); // ✅ 수정
    const name = nameInput.value.trim(); // ✅ 수정
    if (!Number.isInteger(year) || year < 2000 || year > 2100) { errorLabel.textContent = '2000~2100년 사이의 연도를 먼저 선택해주세요.'; return null; } // ✅ 수정
    if (!name || name.length > 80) { errorLabel.textContent = '행사명을 1~80자로 입력해주세요.'; nameInput.focus(); return null; } // ✅ 수정
    const startInput = document.getElementById('classify-new-event-start'); // ✅ 수정
    const endInput = document.getElementById('classify-new-event-end'); // ✅ 수정
    const startDate = startInput?.value || null; // ✅ 수정
    const endDate = endInput?.value || startDate; // ✅ 수정
    const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(value).getTime()) && new Date(value).toISOString().slice(0, 10) === value; // ✅ 수정
    if ((startDate && (!validDate(startDate) || Number(startDate.slice(0, 4)) !== year)) || (endDate && (!startDate || !validDate(endDate) || endDate < startDate))) { errorLabel.textContent = '선택한 연도의 시작일과 그 이후의 종료일을 입력해주세요.'; return null; } // ✅ 수정
    const orgId = getCurrentOrgId(); // ✅ 수정
    if (!orgId) { errorLabel.textContent = '현재 조직을 확인해주세요.'; return null; } // ✅ 수정
    const normalize = value => String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase(); // ✅ 수정
    const existing = EVENTS.find(item => Number(item.year) === year && normalize(item.name) === normalize(name)); // ✅ 수정
    const button = document.getElementById('classify-new-event-save'); // ✅ 수정
    const submit = document.getElementById('classify-submit'); // ✅ 수정
    isCreatingClassifyEventBox = true; // ✅ 수정
    errorLabel.textContent = ''; // ✅ 수정
    [button, submit, yearSelect, eventSelect, nameInput, startInput, endInput].forEach(element => { if (element) element.disabled = true; }); // ✅ 수정
    if (button) button.textContent = '추가 중…'; // ✅ 수정
    let saved = null; // ✅ 수정
    try { // ✅ 수정
        saved = existing || await createEvent({ // ✅ 수정
            org_id: orgId, // ✅ 수정
            name, // ✅ 수정
            event_type: /회의|회의록|정기회의|임시회의|meeting/i.test(name) ? 'MEETING' : 'OTHER', // ✅ 수정
            start_date: startDate, // ✅ 수정
            end_date: endDate, // ✅ 수정
            year // ✅ 수정
        }); // ✅ 수정
        if (getCurrentOrgId() !== orgId || document.getElementById('classify-event') !== eventSelect) return null; // ✅ 수정
        if (!existing) { EVENTS.unshift(saved); invalidateCache('EVENTS'); } // ✅ 수정
        updateClassifyEventSelector(saved.id); // ✅ 수정
        eventSelect.value = saved.id; // ✅ 수정
        eventSelect.dataset.selectedEvent = saved.id; // ✅ 수정
        document.getElementById('classify-new-event-panel')?.classList.add('hidden'); // ✅ 수정
        nameInput.value = ''; // ✅ 수정
        if (startInput) startInput.value = ''; if (endInput) endInput.value = ''; // ✅ 수정
        document.getElementById('classify-event-feedback').textContent = existing ? '같은 연도의 기존 행사를 선택했습니다.' : `“${name}” 행사를 추가하고 선택했습니다.`; // ✅ 수정
        return saved; // ✅ 수정
    } catch (error) { // ✅ 수정
        console.error('행사박스 생성 실패:', error); // ✅ 수정
        errorLabel.textContent = '행사를 추가하지 못했습니다: ' + (error.message || '다시 시도해주세요.'); // ✅ 수정
        return null; // ✅ 수정
    } finally { // ✅ 수정
        isCreatingClassifyEventBox = false; // ✅ 수정
        [button, submit, yearSelect, eventSelect, nameInput, startInput, endInput].forEach(element => { if (element) element.disabled = false; }); // ✅ 수정
        if (button) button.textContent = '추가하고 선택'; // ✅ 수정
    } // ✅ 수정
}; // ✅ 수정

// 📁 분류 모달의 행사 선택 업데이트
window.updateClassifyEventSelector = function(currentEventId = '') {
    const yearSelect = document.getElementById('classify-year');
    const eventSelect = document.getElementById('classify-event');
    if (!yearSelect || !eventSelect) return;
    
    const selectedYear = parseInt(yearSelect.value);
    
    console.log(`📅 선택된 연도: ${selectedYear}년`);
    console.log(`📋 전체 행사 수: ${EVENTS.length}개`);
    
    let filteredEvents = filterYearlyRecordEvents(EVENTS).filter(event => // ✅ 수정
        parseInt(event.year) === selectedYear // ✅ 수정
    ); // ✅ 수정
    
    // 🔥 이미 분류된 행사가 필터에서 제외되었다면 추가 (중요!)
    if (currentEventId) {
        const currentEvent = EVENTS.find(e => e.id === currentEventId && parseInt(e.year) === selectedYear);
        if (currentEvent && !filteredEvents.find(e => e.id === currentEventId)) {
            console.log(`⚠️ 분류된 행사가 필터에서 제외됨, 수동 추가: ${currentEvent.name}`);
            filteredEvents.push(currentEvent);
        }
    }
    
    console.log(`✅ ${selectedYear}년 연도별 기록 행사: ${filteredEvents.length}개`);
    if (filteredEvents.length > 0) {
        console.log(`  행사 목록:`, filteredEvents.map(e => `${e.name} (${e.event_type})`));
    }
    
    // 🏷️ 레이블 업데이트 (연도 표시)
    const label = document.getElementById('classify-event-label') || eventSelect.previousElementSibling; // ✅ 수정
    if (label && label.tagName === 'LABEL') {
        label.textContent = `🎯 행사 선택 (${selectedYear}년)`;
    }
    
    // 🔄 행사 목록 초기화
    eventSelect.innerHTML = '<option value="">선택하세요</option>';

    const meetingOption = document.createElement('option'); // ✅ 수정
    meetingOption.value = MEETING_BOX_SELECT_VALUE; // ✅ 수정
    meetingOption.textContent = '📝 회의록 박스'; // ✅ 수정
    if (currentEventId === MEETING_BOX_SELECT_VALUE) meetingOption.selected = true; // ✅ 수정
    eventSelect.appendChild(meetingOption); // ✅ 수정
    
    const typeIcons = { 
        'ORIENTATION': '🎓', 
        'GENERAL_MEETING': '🏛️', 
        'FESTIVAL': '🎉', 
        'GRADUATION': '🎓',
        'MT': '⛺',
        'RETREAT': '⛺',
        'MEETING': '📝', 
        'PROJECT': '💼',
        'MIDTERM': '📝',
        'FINAL': '📝',
        'OTHER': '📁' 
    };
    
    filteredEvents.forEach(event => { // ✅ 수정
        const option = document.createElement('option'); // ✅ 수정
        option.value = event.id; // ✅ 수정
        option.textContent = `${typeIcons[event.event_type] || '📁'} ${event.name}`; // ✅ 수정
        if (event.id === currentEventId) option.selected = true; // ✅ 수정
        eventSelect.appendChild(option); // ✅ 수정
    }); // ✅ 수정
    console.log(`✅ 회의록 박스 + ${filteredEvents.length}개 행사 드롭다운에 추가 완료`); // ✅ 수정

    const newEventOption = document.createElement('option'); // ✅ 수정
    newEventOption.value = '__new_event__'; // ✅ 수정
    newEventOption.textContent = '+ 새 행사 추가...'; // ✅ 수정
    eventSelect.appendChild(newEventOption); // ✅ 수정
    eventSelect.dataset.selectedEvent = eventSelect.value; // ✅ 수정
    hideClassifyEventCreator(false); // ✅ 수정
};

// 📋 기본 파일 태그 설정 (AI 없이도 작동)
async function setDefaultFileTag(fileId, fileName, fileKind) {
    try {
        console.log(`📋 기본 태그 설정: ${fileName}`);
        
        // 파일명과 확장자 기반 분류
        const lowerName = fileName.toLowerCase();
        let inboxTag = 'OTHER';
        let tagDisplay = '기타';
        let summary = '';
        
        // 엑셀 파일 → 예산/영수증
        if (fileKind === 'XLSX' || lowerName.includes('.xlsx') || lowerName.includes('.xls') || lowerName.includes('.csv')) {
            inboxTag = 'BUDGET';
            tagDisplay = '예산·영수증';
            summary = '엑셀 파일 (예산/회계 자료)';
        }
        // 회의 관련 키워드 → 회의록
        else if (lowerName.includes('회의') || lowerName.includes('총회') || lowerName.includes('mt') || lowerName.includes('meeting')) {
            inboxTag = 'MEETING';
            tagDisplay = '회의록 후보';
            summary = '회의 관련 문서';
        }
        // 마크다운 → 문서
        else if (fileKind === 'MD' || lowerName.endsWith('.md')) {
            inboxTag = 'DOCUMENT';
            tagDisplay = '공문 후보';
            summary = '마크다운 문서';
        }
        // 이미지 → 기타
        else if (fileKind === 'IMAGE' || lowerName.match(/\.(jpg|jpeg|png|gif|webp)$/)) {
            inboxTag = 'OTHER';
            tagDisplay = '기타';
            summary = '이미지 파일';
        }
        // PDF → 문서
        else if (fileKind === 'PDF') {
            inboxTag = 'DOCUMENT';
            tagDisplay = '공문 후보';
            summary = 'PDF 문서';
        }
        // 텍스트 파일 → 문서
        else if (fileKind === 'TXT') {
            inboxTag = 'DOCUMENT';
            tagDisplay = '공문 후보';
            summary = '텍스트 문서';
        }
        
        // DB 업데이트
        const { error } = await supabaseClient
            .from('files')
            .update({ 
                inbox_tag: inboxTag // ✅ 수정: 태그 분류는 분석 완료와 별개
            })
            .eq('id', fileId)
            .eq('org_id', getCurrentOrgId()); // ✅ 수정
        
        if (error) throw error;
        
        // UI 업데이트
        const file = MOCK_FILES.find(f => f.id === fileId);
        if (file) {
            file.tag = tagDisplay;
            file.inbox_tag = inboxTag; // ✅ 수정
            file.summary = summary;
            // ✅ 수정: 분류 중에도 원문 처리 상태 유지
            if (typeof setCachedData === 'function') setCachedData('FILES', MOCK_FILES); // ✅ 수정
            if (activeTab === 'inbox') {
                renderMainContent();
            }
        }
        
        console.log(`✅ 기본 태그 설정 완료: ${tagDisplay}`);
    } catch (error) {
        console.error('기본 태그 설정 실패:', error);
    }
}

// 📁 파일 분류 실행
window.classifyFile = async function(event, fileId) {
    event.preventDefault();
    
    const selectedYear = Number(document.getElementById('classify-year')?.value); // ✅ 수정
    let eventId = document.getElementById('classify-event').value;
    let classifyAsMeetingBox = eventId === MEETING_BOX_SELECT_VALUE; // ✅ 수정

    if (eventId === '__new_event__') { // ✅ 수정
        await createClassifyEventBox(); // ✅ 수정
        eventId = document.getElementById('classify-event').value; // ✅ 수정
        classifyAsMeetingBox = eventId === MEETING_BOX_SELECT_VALUE; // ✅ 수정
    } // ✅ 수정

    if (classifyAsMeetingBox) { // ✅ 수정
        const meetingEvent = await getOrCreateMeetingBoxEvent(selectedYear); // ✅ 수정
        eventId = meetingEvent.id; // ✅ 수정
    } // ✅ 수정
    
    if (!eventId || eventId === '__new_event__' || eventId === MEETING_BOX_SELECT_VALUE) { // ✅ 수정
        alert('행사를 선택해주세요.');
        return;
    }
    
    try {
        console.log(`📁 파일 분류 시작: ${fileId} → ${eventId}${classifyAsMeetingBox ? ' (회의록 박스)' : ''}`); // ✅ 수정
        
        // 🔥 기존 파일 정보 조회 (inbox_tag 보존용)
        const { data: existingFile } = await supabaseClient
            .from('files')
            .select('inbox_tag, status')
            .eq('id', fileId)
            .eq('org_id', getCurrentOrgId()) // ✅ 수정
            .single();
        
        // 🔥 DB 업데이트 (event_id만 업데이트, status는 유지)
        const updateData = { 
            event_id: eventId
            // status는 CHECK constraint 때문에 업데이트하지 않음
        };
        
        if (classifyAsMeetingBox) { // ✅ 수정
            updateData.inbox_tag = 'MEETING'; // ✅ 수정
        } else if (!existingFile?.inbox_tag || existingFile.inbox_tag === null) { // ✅ 수정
            updateData.inbox_tag = 'DOCUMENT'; // ✅ 수정
        } else if (existingFile.inbox_tag === 'MEETING') { // ✅ 수정
            updateData.inbox_tag = 'DOCUMENT'; // ✅ 수정
        } // ✅ 수정
        
        console.log(`🔥 DB 업데이트 시도:`, { fileId, updateData });
        
        // 🔥 .select() 추가로 업데이트 결과 확인
        const { data: updateResult, error } = await supabaseClient
            .from('files')
            .update(updateData)
            .eq('id', fileId)
            .eq('org_id', getCurrentOrgId()) // ✅ 수정
            .select();  // ← 결과 반환!
        
        if (error) {
            console.error('❌ DB 업데이트 실패:', error);
            throw error;
        }
        
        if (!updateResult || updateResult.length === 0) {
            console.error('❌ DB 업데이트 실패: 0 rows affected');
            throw new Error('파일을 업데이트할 수 없습니다. RLS 정책을 확인하세요.');
        }
        
        console.log(`✅ DB 업데이트 성공 (${updateResult.length}개 행):`, updateResult[0]);
        
        // 🔥 FILES 캐시 무효화 (새로고침 시 최신 상태 반영)
        invalidateCache('FILES');
        
        // 🔥 MOCK_FILES 직접 업데이트 (DB 재조회 대신)
        const fileIndex = MOCK_FILES.findIndex(f => f.id === fileId);
        if (fileIndex !== -1) {
            // inbox_tag 매핑
            const tagMap = {
                'MEETING': '회의록 후보',
                'BUDGET': '예산·영수증',
                'DOCUMENT': '공문 후보',
                'PROJECT': '프로젝트',
                'OTHER': '기타'
            };
            
            // 🔥 업데이트한 값으로 직접 설정
            MOCK_FILES[fileIndex].event_id = eventId;  // ← DB 재조회 없이 직접 설정!
            MOCK_FILES[fileIndex].status = 'analyzed';
            if (updateData.inbox_tag) {
                MOCK_FILES[fileIndex].inbox_tag = updateData.inbox_tag;
                MOCK_FILES[fileIndex].tag = tagMap[updateData.inbox_tag] || updateData.inbox_tag;
            } else if (existingFile?.inbox_tag) {
                MOCK_FILES[fileIndex].inbox_tag = existingFile.inbox_tag; // ✅ 수정
                MOCK_FILES[fileIndex].tag = tagMap[existingFile.inbox_tag] || existingFile.inbox_tag;
            }
            if (typeof setCachedData === 'function') setCachedData('FILES', MOCK_FILES); // ✅ 수정
            
            console.log(`✅ MOCK_FILES[${fileIndex}] 업데이트 완료:`, {
                name: MOCK_FILES[fileIndex].name,
                event_id: MOCK_FILES[fileIndex].event_id,
                tag: MOCK_FILES[fileIndex].tag,
                status: MOCK_FILES[fileIndex].status
            });
        } else {
            console.error(`❌ MOCK_FILES에서 파일을 찾을 수 없음: ${fileId}`);
        }
        
        console.log(`✅ 파일 분류 완료 (event_id: ${eventId}, status: READY)`);
        
        // 🔥 모달 닫고 UI 업데이트 (alert 전에!)
        closeModal();
        
        // 🔥 강제로 inbox 탭으로 전환 후 렌더링
        if (activeTab !== 'inbox') {
            console.log(`📌 탭 전환: ${activeTab} → inbox`);
            activeTab = 'inbox';
        }
        
        console.log(`🎨 renderMainContent() 호출...`);
        renderMainContent();
        console.log(`✅ renderMainContent() 완료`);
        
        // 🔥 비동기로 alert 표시 (렌더링 완료 후)
        setTimeout(() => {
            alert('파일이 분류되었습니다!');
        }, 100);
    } catch (error) {
        console.error('❌ 파일 분류 실패:', error);
        alert(`분류 실패: ${error.message}`);
    }
};
