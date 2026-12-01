// ==================== 🚀 Optimistic Updates (부분 업데이트) ====================
// 목적: 전체 renderMainContent() 호출 없이 필요한 부분만 업데이트

/**
 * 특정 이벤트의 file_count를 증가시키고 UI 부분 업데이트
 */
function incrementEventFileCount(eventId) {
    // EVENTS 배열에서 해당 이벤트 찾아서 file_count 증가
    const event = EVENTS.find(e => e.id === eventId);
    if (event) {
        event.file_count = (event.file_count || 0) + 1;
        
        // 연도별 기록 탭에 있으면 해당 이벤트 카드만 업데이트
        if (activeTab === 'events') {
            updateEventCardFileCount(eventId, event.file_count);
        }
    }
}

/**
 * 특정 이벤트의 file_count를 감소시키고 UI 부분 업데이트
 */
function decrementEventFileCount(eventId) {
    const event = EVENTS.find(e => e.id === eventId);
    if (event) {
        event.file_count = Math.max((event.file_count || 0) - 1, 0);
        
        if (activeTab === 'events') {
            updateEventCardFileCount(eventId, event.file_count);
        }
    }
}

/**
 * DOM에서 특정 이벤트 카드의 파일 개수 표시만 업데이트
 */
function updateEventCardFileCount(eventId, newCount) {
    // 이벤트 리스트에서 해당 카드의 파일 개수 badge 찾기
    const badge = document.querySelector(`[data-event-id="${eventId}"] .file-count-badge`);
    if (badge) {
        badge.textContent = `파일 ${newCount}개`;
    }
    
    // 상세 페이지에 있으면 상세 페이지 파일 개수도 업데이트
    const detailCount = document.querySelector('.event-detail-file-count');
    if (detailCount && selectedEventId === eventId) {
        detailCount.textContent = `${newCount}개`;
    }
}

/**
 * MOCK_FILES에 새 파일 추가 (Optimistic Update)
 */
function addFileToInbox(fileData) {
    const newFile = {
        id: fileData.id,
        name: fileData.original_name,
        type: fileData.file_kind?.toLowerCase() || 'pdf',
        tag: '분류 중...',
        status: 'processing',
        summary: `파일 크기: ${(fileData.size_bytes / 1024).toFixed(1)} KB`,
        date: '방금',
        event_id: fileData.event_id
    };
    
    // 맨 앞에 추가 (최신순)
    MOCK_FILES.unshift(newFile);
    
    // 받은 파일함 탭에 있으면 즉시 렌더링
    if (activeTab === 'inbox') {
        renderMainContent();
    }
    
    // event_id가 있으면 해당 이벤트의 file_count 증가
    if (fileData.event_id) {
        incrementEventFileCount(fileData.event_id);
    }
}

/**
 * MOCK_FILES에서 파일 제거 (Optimistic Update)
 */
function removeFileFromInbox(fileId, eventId) {
    const index = MOCK_FILES.findIndex(f => f.id === fileId);
    if (index !== -1) {
        MOCK_FILES.splice(index, 1);
        
        // 받은 파일함 탭에 있으면 즉시 렌더링
        if (activeTab === 'inbox') {
            renderMainContent();
        }
    }
    
    // event_id가 있으면 해당 이벤트의 file_count 감소
    if (eventId) {
        decrementEventFileCount(eventId);
    }
}

/**
 * 파일 상태 업데이트 (processing → analyzed)
 */
function updateFileStatus(fileId, status, summary) {
    const file = MOCK_FILES.find(f => f.id === fileId);
    if (file) {
        file.status = status;
        if (summary) file.summary = summary;
        
        // 받은 파일함 탭에 있으면 해당 파일 카드만 업데이트
        if (activeTab === 'inbox') {
            const fileCard = document.querySelector(`[data-file-id="${fileId}"]`);
            if (fileCard) {
                // 상태 badge만 교체
                const statusBadge = fileCard.querySelector('.status-badge');
                if (statusBadge) {
                    statusBadge.className = `status-badge ${status}`;
                    statusBadge.textContent = status === 'analyzed'
                        ? '분석 완료'
                        : status === 'failed'
                            ? '분석 실패'
                            : '처리 중';
                }
            }
        }
    }
}

/**
 * 🔥 실무 패턴: 백그라운드에서 DB 최신 상태 revalidate
 */
async function revalidateEventFileCount(eventId) {
    try {
        const { data, error } = await supabaseClient
            .from('events')
            .select('file_count')
            .eq('id', eventId)
            .single();
        
        if (error) throw error;
        
        // DB의 정확한 file_count로 동기화
        const event = EVENTS.find(e => e.id === eventId);
        if (event && data) {
            event.file_count = data.file_count;
            
            if (activeTab === 'events') {
                updateEventCardFileCount(eventId, data.file_count);
            }
        }
    } catch (error) {
        console.warn('⚠️ file_count revalidate 실패 (무시):', error);
    }
}



