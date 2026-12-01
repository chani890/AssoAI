// ✅ 수정: 모바일 AI 화면과 동일한 대화 중심 구성. 기존 대화 보관과 전송 로직을 재사용합니다.
function renderAIAssistantView() {
    const activeThread = typeof ensureAiThread === 'function' ? ensureAiThread() : null;
    const threads = typeof loadAiThreads === 'function' ? loadAiThreads() : [];
    return `<section class="mobile-ai-view">
        <header class="mobile-ai-header"><div><h2>AI 도우미</h2><p>${escapeHtml(CURRENT_ORG?.org_name || CURRENT_ORG?.name || '현재 조직')}의 업무를 함께 정리해요</p></div>
            <div class="mobile-ai-actions"><details class="mobile-ai-history"><summary class="mobile-ai-button">대화 기록</summary><div>${threads.length ? threads.map(thread => `<div class="mobile-ai-thread ${thread.id === activeThread?.id ? 'active' : ''}"><button type="button" onclick="switchAiThread('${thread.id}')"><span>${escapeHtml(thread.title || '새 대화')}</span><small>${formatAiThreadTime(thread.updatedAt)}</small></button><button type="button" onclick="deleteAiThread('${thread.id}')" aria-label="대화 삭제">${icon('trash',14)}</button></div>`).join('') : '<p class="mobile-empty">저장된 대화가 없습니다.</p>'}</div></details><button type="button" class="mobile-ai-button" onclick="createAiThread()">새 대화</button></div>
        </header>
        <div class="mobile-ai-prompts"><div id="suggested-prompts"></div></div>
        <div class="mobile-ai-messages scrollbar-hide" id="chat-messages" role="log" aria-label="AI 대화" aria-live="polite"></div>
        <div class="mobile-ai-compose"><input type="text" id="chat-input" aria-label="AI에게 질문" placeholder="무엇이 궁금한가요?" onkeydown="if(event.key==='Enter' && !event.isComposing) sendMessage(this.value)"><button type="button" onclick="sendMessage(document.getElementById('chat-input').value)" aria-label="질문 보내기"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m5 12 7-7 7 7M12 5v14"/></svg></button></div>
    </section>`;
}
function formatAiThreadTime(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return `${date.getMonth() + 1}.${date.getDate()} ${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`;
}
