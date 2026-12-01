// ==================== CHAT RENDERING & LOGIC ====================
function renderSuggestedPrompts() {
    const prompts = CONTEXT_PROMPTS[activeTab] || [];
    const suggestedPromptsEl = document.getElementById('suggested-prompts');
    if (!suggestedPromptsEl) return;

    suggestedPromptsEl.innerHTML = prompts.map(prompt => `
        <button onclick="sendMessage('${prompt}')" class="text-xs bg-white border border-gray-200 text-primary px-3 py-1.5 rounded-full hover:bg-primary-50 hover:border-primary-200 transition shadow-sm font-medium">
            ${prompt}
        </button>
    `).join('');
}

const CHAT_SOURCE_CACHE = {}; // ✅ 수정
let AI_THREADS_DB_SYNCING = false; // ✅ 수정
let AI_THREADS_DB_READY_SCOPE = ''; // ✅ 수정

// ✅ 수정: 모바일 Assistant와 같은 짧은 문단·표·번호 단계·근거 중심 답변.
const CHAT_ANSWER_STYLE_GUIDE = `# 답변 스타일
- 사용자의 대화 맥락을 이어받아 자연스러운 한국어로, 첫 문장에 결론을 답하세요.
- 짧은 문단과 bullet을 사용하고, 내용이 길 때만 필요한 제목을 붙이세요. 정해진 섹션을 억지로 채우지 마세요.
- 예산·지출·비교는 Markdown 표(|항목|내용|금액|), 절차·준비는 1. 2. 3. 번호 단계로 정리하세요.
- 사용자가 물은 범위에 집중하고 확인된 금액, 날짜, 담당자 등 구체적인 사실을 유지하세요.
- 문서명이나 과거 AI 답변만으로 사실을 추정하지 마세요. 조회 실패나 자료 부족은 짧고 명확하게 알리세요.
- 출처는 실제로 근거로 사용한 문서 본문이 있을 때만 파일명 그대로 마지막에 '출처: 파일명1, 파일명2'로 표시하세요. 출처를 만들지 마세요.
- 필요한 정보가 딱 하나 부족할 때만 짧게 되묻고, 가능한 다음 행동을 제안하세요.`;
const CHAT_BUDGET_SPEND_STYLE_GUIDE = `${CHAT_ANSWER_STYLE_GUIDE}
# 지출 질문
첫 문장에 확인된 총 지출액과 거래 건수를 답하고, 주요 사용처와 금액을 짧은 표로 정리하세요.
질문하지 않은 수입·잔액·향후 관리 방안은 덧붙이지 마세요. 금액은 제공된 예산 DB 값만 사용하세요.`;

function parseChatMessageSources(text = '') { // ✅ 수정
    const sourcePattern = /(^|\n)\s*(?:📄|💰)?\s*(출처|참고(?: 문서)?)\s*[:：]\s*([^\n]+)/g; // ✅ 수정 // ✅ 수정
    const sources = []; // ✅ 수정
    const body = String(text || '').replace(sourcePattern, (_, prefix, label, names) => { // ✅ 수정
        names.split(',').map(name => name.trim()).filter(Boolean).forEach(name => sources.push(name)); // ✅ 수정
        return prefix || ''; // ✅ 수정
    }).trim(); // ✅ 수정
    return { body, sources: [...new Set(sources)] }; // ✅ 수정
} // ✅ 수정

function renderMessageBody(text = '') { // ✅ 수정
    return window.renderMobileAIAnswer ? window.renderMobileAIAnswer(text) : `<p>${escapeHtml(text)}</p>`; // ✅ 수정
} // ✅ 수정

function renderSourceCards(sources = []) { // ✅ 수정
    if (!sources.length) return '';
    return `<section class="asso-answer-sources"><p>출처</p>${[...new Set(sources)].map(sourceName => /^(?:예산 관리 DB|재무 시스템 데이터|시스템 등록 정보)$/.test(sourceName.trim())
        ? `<span>${icon('fileText', 14)}${escapeHtml(sourceName)}</span>`
        : `<button type="button" data-source-name="${escapeHtml(sourceName)}" onclick="openChatSource(this.dataset.sourceName)">${icon('fileText', 14)}${escapeHtml(sourceName)}${icon('chevronRight', 12)}</button>`).join('')}</section>`;
} // ✅ 수정

function renderChatMessageContent(msg) { // ✅ 수정
    if (msg.role === 'user') return `<div class="whitespace-pre-line">${escapeHtml(msg.text)}</div>`; // ✅ 수정
    const parsed = parseChatMessageSources(msg.text); // ✅ 수정
    const bodyHtml = parsed.body ? `<div class="asso-chat-answer">${renderMessageBody(parsed.body)}</div>` : ''; // ✅ 수정
    return `${bodyHtml}${renderSourceCards(parsed.sources)}`; // ✅ 수정
} // ✅ 수정

function formatChatMessageTime(value) { // ✅ 수정
    if (!value) return ''; // ✅ 수정
    const date = new Date(value); // ✅ 수정
    if (Number.isNaN(date.getTime())) return ''; // ✅ 수정
    const today = new Date(); // ✅ 수정
    const sameDay = date.toDateString() === today.toDateString(); // ✅ 수정
    const time = date.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }); // ✅ 수정
    return sameDay ? time : `${date.getMonth() + 1}.${date.getDate()} ${time}`; // ✅ 수정
} // ✅ 수정

function renderChatMessages() {
    const chatMessagesEl = document.getElementById('chat-messages');
    if (!chatMessagesEl) return;

    chatMessagesEl.innerHTML = chatMessages.length ? chatMessages.map(msg => `
        <div class="asso-message-row ${msg.role === 'user' ? 'user' : 'assistant'}">
            ${msg.role !== 'user' ? '<span class="asso-message-avatar" aria-hidden="true">A</span>' : ''}
            <div class="asso-message-bubble">${renderChatMessageContent(msg)}${formatChatMessageTime(msg.timestamp) ? `<time class="asso-message-time">${formatChatMessageTime(msg.timestamp)}</time>` : ''}</div>
        </div>
    `).join('') : '<div class="asso-ai-empty"><strong>무엇을 도와드릴까요?</strong><p>우리 조직의 문서, 예산, 일정을 바탕으로 답변해요.</p></div>'; // ✅ 수정

    // Scroll to bottom
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
}

window.openChatSource = async function (sourceName) { // ✅ 수정
    const normalizedName = String(sourceName || '').trim(); // ✅ 수정
    if (!normalizedName) return; // ✅ 수정
    const localFile = (MOCK_FILES || []).find(file => file.name === normalizedName || file.original_name === normalizedName); // ✅ 수정
    if (localFile?.id && typeof showExtractedText === 'function') { // ✅ 수정
        showExtractedText(localFile.id, localFile.name || normalizedName, null); // ✅ 수정
        return; // ✅ 수정
    } // ✅ 수정
    if (window.supabaseClient && typeof getCurrentOrgId === 'function' && getCurrentOrgId()) { // ✅ 수정
        try { // ✅ 수정
            const { data: file } = await window.supabaseClient // ✅ 수정
                .from('files') // ✅ 수정
                .select('id, original_name') // ✅ 수정
                .eq('org_id', getCurrentOrgId()) // ✅ 수정
                .eq('original_name', normalizedName) // ✅ 수정
                .maybeSingle(); // ✅ 수정
            if (file?.id && typeof showExtractedText === 'function') { // ✅ 수정
                showExtractedText(file.id, file.original_name, null); // ✅ 수정
                return; // ✅ 수정
            } // ✅ 수정
        } catch (e) { // ✅ 수정
            console.warn('출처 파일 조회 실패:', e); // ✅ 수정
        } // ✅ 수정
    } // ✅ 수정
    const cachedSource = CHAT_SOURCE_CACHE[normalizedName]; // ✅ 수정
    if (cachedSource && typeof openModal === 'function') { // ✅ 수정
        openModal(normalizedName, `<div class="bg-white rounded-xl border border-gray-100 p-6 max-h-[60vh] overflow-y-auto"><div class="font-mono text-sm leading-relaxed text-gray-800 whitespace-pre-wrap">${escapeHtml(cachedSource)}</div></div>`); // ✅ 수정
        return; // ✅ 수정
    } // ✅ 수정
    if (typeof openModal === 'function') { // ✅ 수정
        openModal(normalizedName, '<div class="p-10 text-center text-gray-500">문서 내용을 불러오지 못했습니다. 인박스에서 파일 처리 상태를 확인해 주세요.</div>'); // ✅ 수정
    } // ✅ 수정
}; // ✅ 수정

let rightPanelMode = 'ai'; // ✅ 수정
let activeRightChatRoomId = ''; // ✅ 수정
let TEAM_CHAT_ROOMS = []; // ✅ 수정
let TEAM_CHAT_MEMBERS = []; // ✅ 수정
let TEAM_CHAT_LOADING = false; // ✅ 수정
let TEAM_CHAT_MEMBERS_LOADING = false; // ✅ 수정
let TEAM_CHAT_BOOTSTRAPPED_SCOPE = ''; // ✅ 수정
let TEAM_CHAT_MEMBERS_SCOPE = ''; // ✅ 수정
let TEAM_CHAT_REALTIME_CHANNEL = null; // ✅ 수정
let TEAM_CHAT_REALTIME_SCOPE = ''; // ✅ 수정
let TEAM_CHAT_RELOAD_TIMER = null; // ✅ 수정
let TEAM_CHAT_POLL_TIMER = null; // ✅ 수정
let TEAM_CHAT_POLL_SCOPE = ''; // ✅ 수정
let TEAM_CHAT_DRAFTS = { main: '', right: '' }; // ✅ 수정
let TEAM_CHAT_FILE_UPLOAD_STATE = { main: false, right: false }; // ✅ 수정
let TEAM_CHAT_IMAGE_URL_CACHE = {}; // ✅ 수정

function getTeamChatCurrentUserId() {
    return window.CURRENT_USER_ID || ''; // ✅ 수정
} // ✅ 수정

function formatTeamChatTime(value) {
    if (!value) return ''; // ✅ 수정
    try { // ✅ 수정
        const date = new Date(value); // ✅ 수정
        const now = new Date(); // ✅ 수정
        const sameDay = date.toDateString() === now.toDateString(); // ✅ 수정
        const time = date.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }); // ✅ 수정
        if (sameDay) { // ✅ 수정
            return time; // ✅ 수정
        } // ✅ 수정
        return `${date.getMonth() + 1}.${date.getDate()} ${time}`; // ✅ 수정
    } catch (e) { // ✅ 수정
        return ''; // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

function buildDirectRoomKey(userA, userB) {
    return [String(userA || ''), String(userB || '')].filter(Boolean).sort().join(':'); // ✅ 수정
} // ✅ 수정

function getTeamChatOrgDisplayName() { // ✅ 수정
    const orgName = CURRENT_ORG?.org_name || '현재 조직'; // ✅ 수정
    return String(orgName).replace(/\s*대화만\s*표시\s*$/u, '').trim() || '현재 조직'; // ✅ 수정
} // ✅ 수정

function getTeamChatMemberName(userId) {
    const member = TEAM_CHAT_MEMBERS.find(item => item.user_id === userId); // ✅ 수정
    return member?.profiles?.display_name || member?.display_name || '이름 미입력'; // ✅ 수정
} // ✅ 수정

function getTeamChatRoomAvatar(room) { // ✅ 수정
    if (!room) return { label: '?', tone: 'bg-gray-200 text-gray-600', icon: '' }; // ✅ 수정
    return { // ✅ 수정
        label: escapeHtml((room.name || '#').trim().slice(0, 1) || '#'), // ✅ 수정
        tone: 'bg-gray-100 text-gray-700 border border-gray-200', // ✅ 수정
        icon: '' // ✅ 수정
    }; // ✅ 수정
} // ✅ 수정

function getTeamChatRoomMeta(room) { // ✅ 수정
    if (!room) return ''; // ✅ 수정
    if (room.roomType === 'DIRECT' || room.type === '1:1') { // ✅ 수정
        const roleText = TEAM_CHAT_MEMBERS.find(item => item.user_id === room.memberIds?.find(id => id !== getTeamChatCurrentUserId()))?.role || '조직원'; // ✅ 수정
        return `${room.type} · ${roleText}`; // ✅ 수정
    } // ✅ 수정
    return `${room.members.length}명 참여`; // ✅ 수정
} // ✅ 수정

function getTeamChatPreviewText(room) { // ✅ 수정
    const lastMessage = room?.messages?.[room.messages.length - 1]; // ✅ 수정
    if (!lastMessage) return '아직 메시지가 없습니다.'; // ✅ 수정
    const payload = parseTeamChatMessagePayload(lastMessage.text); // ✅ 수정
    if (payload.type === 'file') return `${lastMessage.mine ? '나' : lastMessage.sender}: 파일을 보냈습니다`; // ✅ 수정
    return `${lastMessage.mine ? '나' : lastMessage.sender}: ${lastMessage.text}`; // ✅ 수정
} // ✅ 수정

function getTeamChatRoomBadge(room) { // ✅ 수정
    if (!room) return ''; // ✅ 수정
    if (room.roomType === 'DIRECT' || room.type === '1:1') return 'DM'; // ✅ 수정
    if (room.title === '전체방') return '전체'; // ✅ 수정
    return '그룹'; // ✅ 수정
} // ✅ 수정

function buildTeamChatMessageGroups(messages = []) { // ✅ 수정
    return messages.map((message, index) => { // ✅ 수정
        const prev = messages[index - 1]; // ✅ 수정
        const next = messages[index + 1]; // ✅ 수정
        const samePrevSender = prev && prev.senderUserId === message.senderUserId; // ✅ 수정
        const sameNextSender = next && next.senderUserId === message.senderUserId; // ✅ 수정
        return { // ✅ 수정
            ...message, // ✅ 수정
            showAvatar: !message.mine && !sameNextSender, // ✅ 수정
            showSender: !message.mine && !samePrevSender, // ✅ 수정
            compactTop: samePrevSender, // ✅ 수정
            compactBottom: sameNextSender, // ✅ 수정
            showTime: !sameNextSender // ✅ 수정
        }; // ✅ 수정
    }); // ✅ 수정
} // ✅ 수정

function parseTeamChatMessagePayload(text = '') { // ✅ 수정
    const raw = String(text || ''); // ✅ 수정
    if (!raw.startsWith('__CHAT_FILE__')) return { type: 'text', text: raw }; // ✅ 수정
    try { // ✅ 수정
        return { type: 'file', ...JSON.parse(raw.replace('__CHAT_FILE__', '')) }; // ✅ 수정
    } catch (e) { // ✅ 수정
        return { type: 'text', text: raw }; // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

function formatChatAttachmentSize(sizeBytes = 0) { // ✅ 수정
    const size = Number(sizeBytes || 0); // ✅ 수정
    if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`; // ✅ 수정
    if (size >= 1024) return `${Math.round(size / 1024)} KB`; // ✅ 수정
    return `${size} B`; // ✅ 수정
} // ✅ 수정

function isTeamChatImageAttachment(payload = {}) { // ✅ 수정
    const mimeType = String(payload.mimeType || '').toLowerCase(); // ✅ 수정
    const fileName = String(payload.fileName || '').toLowerCase(); // ✅ 수정
    return mimeType.startsWith('image/') || /\.(jpe?g|png|gif|webp|heic|heif)$/i.test(fileName); // ✅ 수정
} // ✅ 수정

function renderTeamChatAttachmentCard(payload, mine = false) { // ✅ 수정
    const isImage = isTeamChatImageAttachment(payload); // ✅ 수정
    const storageKey = payload.storageKey || ''; // ✅ 수정
    const imageId = `team-chat-image-${String(storageKey).replace(/[^a-zA-Z0-9_-]/g, '-').slice(-80)}`; // ✅ 수정
    const cachedUrl = TEAM_CHAT_IMAGE_URL_CACHE[storageKey]; // ✅ 수정
    if (isImage) { // ✅ 수정
        if (!cachedUrl) setTimeout(() => loadTeamChatImagePreview(imageId, storageKey), 0); // ✅ 수정
        return ` 
        <button onclick="downloadTeamChatAttachment('${escapeHtml(storageKey)}', '${escapeHtml(payload.fileName || '사진')}')" class="block overflow-hidden rounded-2xl border ${mine ? 'border-gray-700 bg-gray-800' : 'border-gray-200 bg-white'} hover:shadow-sm transition">
            <div id="${imageId}" class="w-[220px] h-[160px] bg-gray-100 flex items-center justify-center text-xs font-bold ${mine ? 'text-white/70 bg-white/10' : 'text-gray-400'}">
                ${cachedUrl ? `<img src="${escapeHtml(cachedUrl)}" alt="채팅 이미지" class="w-full h-full object-cover">` : '이미지 불러오는 중'}
            </div>
        </button>
    `; // ✅ 수정
    } // ✅ 수정
    return `
        <button onclick="downloadTeamChatAttachment('${escapeHtml(payload.storageKey || '')}', '${escapeHtml(payload.fileName || '첨부파일')}')" class="w-full min-w-[220px] max-w-[280px] text-left rounded-2xl border ${mine ? 'border-gray-700 bg-gray-800 text-white' : 'border-gray-200 bg-white text-gray-900'} px-4 py-3 hover:shadow-sm transition">
            <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl ${mine ? 'bg-white/10 text-white' : 'bg-gray-100 text-gray-600'} flex items-center justify-center flex-shrink-0">${icon('fileText', 16)}</div>
                <div class="min-w-0 flex-1">
                    <p class="text-sm font-semibold truncate">${escapeHtml(payload.fileName || '첨부파일')}</p>
                    <p class="text-[11px] ${mine ? 'text-white/70' : 'text-gray-500'} mt-1">${escapeHtml(formatChatAttachmentSize(payload.sizeBytes))}</p>
                </div>
                <div class="${mine ? 'text-white/70' : 'text-gray-400'} flex-shrink-0">${icon('download', 14)}</div>
            </div>
        </button>
    `; // ✅ 수정
} // ✅ 수정

async function loadTeamChatImagePreview(elementId, storageKey) { // ✅ 수정
    if (!storageKey) return; // ✅ 수정
    const target = document.getElementById(elementId); // ✅ 수정
    if (!target) return; // ✅ 수정
    try { // ✅ 수정
        if (TEAM_CHAT_IMAGE_URL_CACHE[storageKey]) { // ✅ 수정
            target.innerHTML = `<img src="${escapeHtml(TEAM_CHAT_IMAGE_URL_CACHE[storageKey])}" alt="채팅 이미지" class="w-full h-full object-cover">`; // ✅ 수정
            return; // ✅ 수정
        } // ✅ 수정
        const { data, error } = await window.supabaseClient.storage.from('asso-files').createSignedUrl(storageKey, 60 * 10); // ✅ 수정
        if (error) throw error; // ✅ 수정
        TEAM_CHAT_IMAGE_URL_CACHE[storageKey] = data.signedUrl; // ✅ 수정
        target.innerHTML = `<img src="${escapeHtml(data.signedUrl)}" alt="채팅 이미지" class="w-full h-full object-cover">`; // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('채팅 이미지 미리보기 실패:', e); // ✅ 수정
        target.textContent = '이미지를 불러오지 못했습니다'; // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

function renderTeamChatComposer(inputId, sendHandlerName) { // ✅ 수정
    const draftValue = inputId === 'team-chat-input' ? TEAM_CHAT_DRAFTS.main : TEAM_CHAT_DRAFTS.right; // ✅ 수정
    const scope = inputId === 'team-chat-input' ? 'main' : 'right'; // ✅ 수정
    const fileInputId = `${inputId}-file`; // ✅ 수정
    return `
        <div class="border-t border-gray-200 bg-white px-5 py-4">
            <div class="rounded-2xl border border-gray-200 bg-white shadow-[0_8px_24px_rgba(15,23,42,0.06)] px-3 py-3">
                <div class="flex items-end gap-3">
                    <input id="${fileInputId}" type="file" class="hidden" onchange="window.handleTeamChatFileSelect('${scope}', this.files)">
                    <button onclick="document.getElementById('${fileInputId}')?.click()" class="w-10 h-10 rounded-xl bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center transition" title="파일 첨부">
                        ${icon('plus', 16)}
                    </button>
                    <div class="min-w-0 flex-1">
                        <input id="${inputId}" value="${escapeHtml(draftValue)}" oninput="window.updateTeamChatDraft(this.id, this.value)" onkeydown="if(event.key==='Enter' && !event.shiftKey){ event.preventDefault(); ${sendHandlerName}(this.value) }" type="text" placeholder="메시지 보내기" class="w-full bg-transparent border-0 px-1 h-10 text-sm text-gray-900 placeholder:text-gray-400 focus:ring-0 focus:outline-none">
                    </div>
                    <button onclick="${sendHandlerName}(document.getElementById('${inputId}')?.value || '')" class="w-10 h-10 rounded-xl bg-primary text-white hover:opacity-90 flex items-center justify-center shadow-sm transition ${TEAM_CHAT_FILE_UPLOAD_STATE[scope] ? 'opacity-60 cursor-wait' : ''}" title="전송">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                    </button>
                </div>
                ${TEAM_CHAT_FILE_UPLOAD_STATE[scope] ? `<div class="mt-3 text-[11px] text-gray-500">파일 업로드 중...</div>` : ''}
            </div>
        </div>
    `; // ✅ 수정
} // ✅ 수정

function renderTeamChatMessageStack(room, compact = false) { // ✅ 수정
    const groupedMessages = buildTeamChatMessageGroups(room?.messages || []); // ✅ 수정
    if (!groupedMessages.length) { // ✅ 수정
        return `
            <div class="h-full flex items-center justify-center py-16">
                <div class="text-center">
                    <div class="w-12 h-12 rounded-2xl bg-white border border-gray-200 text-gray-400 flex items-center justify-center mx-auto mb-4">${icon('users', 20)}</div>
                    <p class="text-sm font-semibold text-gray-700">첫 메시지를 보내서 대화를 시작해 보세요.</p>
                </div>
            </div>
        `; // ✅ 수정
    } // ✅ 수정
    return groupedMessages.map(message => `
        <div class="flex ${message.mine ? 'justify-end' : 'justify-start'} ${message.compactTop ? 'mt-1.5' : 'mt-4'}">
            <div class="max-w-[${compact ? '86' : '70'}%] flex items-end gap-2 ${message.mine ? 'flex-row-reverse' : ''}">
                ${message.mine ? `<span class="text-[11px] text-gray-400 ${message.showTime ? '' : 'opacity-0'}">${message.time || ''}</span>` : `
                    <div class="w-8 flex-shrink-0">
                        ${message.showAvatar ? `<div class="w-8 h-8 rounded-2xl bg-white border border-gray-200 text-gray-700 flex items-center justify-center text-xs font-black">${escapeHtml((message.sender || '?').slice(0, 1))}</div>` : '<div class="w-8 h-8"></div>'}
                    </div>
                `}
                <div class="min-w-0">
                    ${!message.mine && message.showSender ? `<p class="text-[11px] font-bold text-gray-500 mb-1.5 px-1">${escapeHtml(message.sender)}</p>` : ''}
                    <div class="flex items-end gap-2 ${message.mine ? 'justify-end' : ''}">
                        ${(() => { const payload = parseTeamChatMessagePayload(message.text); return payload.type === 'file' ? renderTeamChatAttachmentCard(payload, message.mine) : `<div class="px-4 py-2.5 text-sm leading-6 shadow-sm whitespace-pre-line break-words ${message.mine ? 'bg-gray-900 text-white rounded-[20px] rounded-br-md' : 'bg-white border border-gray-200 text-gray-800 rounded-[20px] rounded-bl-md'}">${escapeHtml(message.text)}</div>`; })()}
                        ${!message.mine ? `<span class="text-[11px] text-gray-400 ${message.showTime ? '' : 'opacity-0'}">${message.time || ''}</span>` : ''}
                    </div>
                </div>
            </div>
        </div>
    `).join(''); // ✅ 수정
} // ✅ 수정

function getTeamChatMainScrollEl() { // ✅ 수정
    return document.getElementById('team-chat-main-scroll'); // ✅ 수정
} // ✅ 수정

function snapshotTeamChatMainScroll() { // ✅ 수정
    const el = getTeamChatMainScrollEl(); // ✅ 수정
    if (!el) return null; // ✅ 수정
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight; // ✅ 수정
    return { top: el.scrollTop, nearBottom: distanceFromBottom < 96 }; // ✅ 수정
} // ✅ 수정

function restoreTeamChatMainScroll(snapshot) { // ✅ 수정
    if (!snapshot) return; // ✅ 수정
    requestAnimationFrame(() => { // ✅ 수정
        const el = getTeamChatMainScrollEl(); // ✅ 수정
        if (!el) return; // ✅ 수정
        el.scrollTop = snapshot.nearBottom ? el.scrollHeight : Math.min(snapshot.top, el.scrollHeight); // ✅ 수정
    }); // ✅ 수정
} // ✅ 수정

function refreshTeamChatUi() {
    if (isTeamChatComposerFocused()) return; // ✅ 수정
    const scrollSnapshot = activeTab === 'team-chat' ? snapshotTeamChatMainScroll() : null; // ✅ 수정
    if (activeTab === 'team-chat' && typeof renderMainContent === 'function') { // ✅ 수정
        Promise.resolve(renderMainContent()).then(() => restoreTeamChatMainScroll(scrollSnapshot)); // ✅ 수정
    } // ✅ 수정
    if (typeof renderRightPanelMode === 'function') { // ✅ 수정
        renderRightPanelMode(); // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

function getTeamChatComposerElements() { // ✅ 수정
    return { // ✅ 수정
        main: document.getElementById('team-chat-input'), // ✅ 수정
        right: document.getElementById('right-team-chat-input') // ✅ 수정
    }; // ✅ 수정
} // ✅ 수정

function syncTeamChatDraftsFromDom() { // ✅ 수정
    const { main, right } = getTeamChatComposerElements(); // ✅ 수정
    if (main) TEAM_CHAT_DRAFTS.main = main.value || ''; // ✅ 수정
    if (right) TEAM_CHAT_DRAFTS.right = right.value || ''; // ✅ 수정
} // ✅ 수정

function isTeamChatComposerFocused() { // ✅ 수정
    syncTeamChatDraftsFromDom(); // ✅ 수정
    const activeElement = document.activeElement; // ✅ 수정
    return activeElement?.id === 'team-chat-input' || activeElement?.id === 'right-team-chat-input'; // ✅ 수정
} // ✅ 수정

function scheduleTeamChatReload() {
    if (TEAM_CHAT_RELOAD_TIMER) { // ✅ 수정
        clearTimeout(TEAM_CHAT_RELOAD_TIMER); // ✅ 수정
    } // ✅ 수정
    TEAM_CHAT_RELOAD_TIMER = setTimeout(async () => { // ✅ 수정
        TEAM_CHAT_RELOAD_TIMER = null; // ✅ 수정
        await loadTeamChatRooms(true); // ✅ 수정
        refreshTeamChatUi(); // ✅ 수정
    }, 180); // ✅ 수정
} // ✅ 수정

function unsubscribeTeamChatRealtime() {
    if (!TEAM_CHAT_REALTIME_CHANNEL || !window.supabaseClient) return; // ✅ 수정
    try { // ✅ 수정
        window.supabaseClient.removeChannel(TEAM_CHAT_REALTIME_CHANNEL); // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('팀 채팅 실시간 구독 해제 실패:', e); // ✅ 수정
    } finally { // ✅ 수정
        TEAM_CHAT_REALTIME_CHANNEL = null; // ✅ 수정
        TEAM_CHAT_REALTIME_SCOPE = ''; // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

function ensureTeamChatRealtimeSubscription() {
    return; // ✅ 수정
} // ✅ 수정

function ensureTeamChatPolling() {
    const orgId = typeof getCurrentOrgId === 'function' ? getCurrentOrgId() : null; // ✅ 수정
    if (!orgId) return; // ✅ 수정
    if (TEAM_CHAT_POLL_SCOPE === orgId && TEAM_CHAT_POLL_TIMER) return; // ✅ 수정
    if (TEAM_CHAT_POLL_TIMER) clearInterval(TEAM_CHAT_POLL_TIMER); // ✅ 수정
    TEAM_CHAT_POLL_SCOPE = orgId; // ✅ 수정
    TEAM_CHAT_POLL_TIMER = setInterval(() => { // ✅ 수정
        if (TEAM_CHAT_LOADING) return; // ✅ 수정
        loadTeamChatRooms(true).then(() => { // ✅ 수정
            if (!isTeamChatComposerFocused()) refreshTeamChatUi(); // ✅ 수정
        }).catch((e) => console.warn('팀 채팅 자동 새로고침 실패:', e)); // ✅ 수정
    }, 4000); // ✅ 수정
} // ✅ 수정

function getRightPanelRooms() {
    return TEAM_CHAT_ROOMS; // ✅ 수정
} // ✅ 수정

function getTeamChatApiBase() {
    return window.ENV?.API_BASE_URL || 'http://localhost:3001'; // ✅ 수정
} // ✅ 수정

async function getTeamChatAuthHeaders() {
    if (!window.supabaseClient?.auth) throw new Error('Supabase 인증 세션을 찾을 수 없습니다.'); // ✅ 수정
    const { data: { session } } = await window.supabaseClient.auth.getSession(); // ✅ 수정
    if (!session?.access_token) throw new Error('로그인 세션이 없습니다. 다시 로그인해 주세요.'); // ✅ 수정
    return { // ✅ 수정
        'Content-Type': 'application/json', // ✅ 수정
        'Authorization': `Bearer ${session.access_token}` // ✅ 수정
    }; // ✅ 수정
} // ✅ 수정

async function fetchTeamChatApi(path, options = {}) {
    const headers = await getTeamChatAuthHeaders(); // ✅ 수정
    const response = await fetch(`${getTeamChatApiBase()}${path}`, { // ✅ 수정
        ...options, // ✅ 수정
        headers: { ...headers, ...(options.headers || {}) } // ✅ 수정
    }); // ✅ 수정
    const payload = await response.json().catch(() => ({})); // ✅ 수정
    if (!response.ok) throw new Error(payload?.error || `팀 채팅 API 요청 실패 (${response.status})`); // ✅ 수정
    return payload; // ✅ 수정
} // ✅ 수정

async function loadTeamChatMembers(force = false) {
    const orgId = typeof getCurrentOrgId === 'function' ? getCurrentOrgId() : null; // ✅ 수정
    if (!orgId || typeof window.getAllMembers !== 'function') { // ✅ 수정
        TEAM_CHAT_MEMBERS = []; // ✅ 수정
        return []; // ✅ 수정
    } // ✅ 수정
    if (!force && TEAM_CHAT_MEMBERS_SCOPE === orgId && TEAM_CHAT_MEMBERS.length) { // ✅ 수정
        return TEAM_CHAT_MEMBERS; // ✅ 수정
    } // ✅ 수정
    if (TEAM_CHAT_MEMBERS_LOADING) return TEAM_CHAT_MEMBERS; // ✅ 수정
    TEAM_CHAT_MEMBERS_LOADING = true; // ✅ 수정
    try { // ✅ 수정
        TEAM_CHAT_MEMBERS = await window.getAllMembers(orgId); // ✅ 수정
        TEAM_CHAT_MEMBERS_SCOPE = orgId; // ✅ 수정
        return TEAM_CHAT_MEMBERS; // ✅ 수정
    } finally { // ✅ 수정
        TEAM_CHAT_MEMBERS_LOADING = false; // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

async function markTeamChatRoomRead(roomId) {
    const orgId = typeof getCurrentOrgId === 'function' ? getCurrentOrgId() : null; // ✅ 수정
    const userId = getTeamChatCurrentUserId(); // ✅ 수정
    if (!orgId || !userId || !roomId) return; // ✅ 수정
    try { // ✅ 수정
        await fetchTeamChatApi(`/api/team-chat/rooms/${roomId}/read`, { // ✅ 수정
            method: 'POST', // ✅ 수정
            body: JSON.stringify({ orgId }) // ✅ 수정
        }); // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('채팅방 읽음 처리 실패:', e); // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

async function syncDefaultTeamChatRoom() {
    return; // ✅ 수정
} // ✅ 수정

function mapTeamChatRooms(rooms = [], memberships = [], messages = [], currentUserId = '') {
    const memberMapByRoom = memberships.reduce((acc, item) => { // ✅ 수정
        if (!acc[item.room_id]) acc[item.room_id] = []; // ✅ 수정
        acc[item.room_id].push(item); // ✅ 수정
        return acc; // ✅ 수정
    }, {}); // ✅ 수정

    const messagesByRoom = messages.reduce((acc, item) => { // ✅ 수정
        if (!acc[item.room_id]) acc[item.room_id] = []; // ✅ 수정
        acc[item.room_id].push(item); // ✅ 수정
        return acc; // ✅ 수정
    }, {}); // ✅ 수정

    return rooms.map(room => {
        const roomMembers = memberMapByRoom[room.id] || []; // ✅ 수정
        const roomMessages = (messagesByRoom[room.id] || []).map(message => ({ // ✅ 수정
            id: message.id, // ✅ 수정
            sender: getTeamChatMemberName(message.sender_user_id), // ✅ 수정
            senderUserId: message.sender_user_id, // ✅ 수정
            text: message.content || '', // ✅ 수정
            time: formatTeamChatTime(message.created_at), // ✅ 수정
            timestamp: message.created_at, // ✅ 수정
            mine: message.sender_user_id === currentUserId // ✅ 수정
        })); // ✅ 수정

        const myMembership = roomMembers.find(item => item.user_id === currentUserId); // ✅ 수정
        const otherMembers = roomMembers.filter(item => item.user_id !== currentUserId); // ✅ 수정
        const roomName = room.room_type === 'DIRECT'
            ? (otherMembers[0] ? getTeamChatMemberName(otherMembers[0].user_id) : '1:1 대화')
            : (room.title || '단체방'); // ✅ 수정
        const unread = myMembership?.last_read_at
            ? roomMessages.filter(message => !message.mine && message.timestamp > myMembership.last_read_at).length
            : roomMessages.filter(message => !message.mine).length; // ✅ 수정

        return { // ✅ 수정
            id: room.id, // ✅ 수정
            name: roomName, // ✅ 수정
            type: room.room_type === 'DIRECT' ? '1:1' : '단체', // ✅ 수정
            unread, // ✅ 수정
            memberIds: roomMembers.map(item => item.user_id), // ✅ 수정
            members: roomMembers.map(item => getTeamChatMemberName(item.user_id)), // ✅ 수정
            messages: roomMessages, // ✅ 수정
            title: room.title || '', // ✅ 수정
            roomType: room.room_type, // ✅ 수정
            lastReadAt: myMembership?.last_read_at || null, // ✅ 수정
            updatedAt: room.last_message_at || room.updated_at || room.created_at // ✅ 수정
        }; // ✅ 수정
    }).sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)); // ✅ 수정
} // ✅ 수정

function appendOptimisticTeamChatMessage(roomId, text, currentUserId) { // ✅ 수정
    const room = TEAM_CHAT_ROOMS.find(item => item.id === roomId); // ✅ 수정
    if (!room) return null; // ✅ 수정
    const optimisticId = `temp-${Date.now()}`; // ✅ 수정
    const timestamp = new Date().toISOString(); // ✅ 수정
    const optimisticMessage = { // ✅ 수정
        id: optimisticId, // ✅ 수정
        sender: getTeamChatMemberName(currentUserId), // ✅ 수정
        senderUserId: currentUserId, // ✅ 수정
        text, // ✅ 수정
        time: formatTeamChatTime(timestamp), // ✅ 수정
        timestamp, // ✅ 수정
        mine: true, // ✅ 수정
        optimistic: true // ✅ 수정
    }; // ✅ 수정
    room.messages.push(optimisticMessage); // ✅ 수정
    room.updatedAt = timestamp; // ✅ 수정
    TEAM_CHAT_ROOMS = [...TEAM_CHAT_ROOMS].sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)); // ✅ 수정
    return optimisticId; // ✅ 수정
} // ✅ 수정

function removeOptimisticTeamChatMessage(roomId, optimisticId) { // ✅ 수정
    const room = TEAM_CHAT_ROOMS.find(item => item.id === roomId); // ✅ 수정
    if (!room) return; // ✅ 수정
    room.messages = room.messages.filter(message => message.id !== optimisticId); // ✅ 수정
    TEAM_CHAT_ROOMS = [...TEAM_CHAT_ROOMS]; // ✅ 수정
} // ✅ 수정

async function uploadTeamChatAttachment(file, roomId) { // ✅ 수정
    const orgId = typeof getCurrentOrgId === 'function' ? getCurrentOrgId() : null; // ✅ 수정
    if (!file || !roomId || !orgId || !window.supabaseClient) throw new Error('파일 업로드 준비가 되지 않았습니다.'); // ✅ 수정
    const extension = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : 'bin'; // ✅ 수정
    const safeName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${extension}`; // ✅ 수정
    const storageKey = `chat/${orgId}/${roomId}/${safeName}`; // ✅ 수정
    const { error } = await window.supabaseClient.storage.from('asso-files').upload(storageKey, file); // ✅ 수정
    if (error) throw error; // ✅ 수정
    return { // ✅ 수정
        fileName: file.name, // ✅ 수정
        storageKey, // ✅ 수정
        sizeBytes: file.size, // ✅ 수정
        mimeType: file.type || 'application/octet-stream' // ✅ 수정
    }; // ✅ 수정
} // ✅ 수정

window.downloadTeamChatAttachment = async function (storageKey, fileName) { // ✅ 수정
    try { // ✅ 수정
        const { data, error } = await window.supabaseClient.storage.from('asso-files').download(storageKey); // ✅ 수정
        if (error) throw error; // ✅ 수정
        const blobUrl = URL.createObjectURL(data); // ✅ 수정
        const anchor = document.createElement('a'); // ✅ 수정
        anchor.href = blobUrl; // ✅ 수정
        anchor.download = fileName || 'attachment'; // ✅ 수정
        document.body.appendChild(anchor); // ✅ 수정
        anchor.click(); // ✅ 수정
        anchor.remove(); // ✅ 수정
        URL.revokeObjectURL(blobUrl); // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('채팅 첨부파일 다운로드 실패:', e); // ✅ 수정
        alert('파일을 다운로드하지 못했습니다.'); // ✅ 수정
    } // ✅ 수정
}; // ✅ 수정

window.handleTeamChatFileSelect = async function (scope, files) { // ✅ 수정
    const file = files?.[0]; // ✅ 수정
    const roomId = activeRightChatRoomId; // ✅ 수정
    if (!file || !roomId) return; // ✅ 수정
    TEAM_CHAT_FILE_UPLOAD_STATE[scope] = true; // ✅ 수정
    if (activeTab === 'team-chat' && typeof renderMainContent === 'function') renderMainContent(); // ✅ 수정
    if (typeof renderRightPanelMode === 'function') renderRightPanelMode(); // ✅ 수정
    try { // ✅ 수정
        const attachment = await uploadTeamChatAttachment(file, roomId); // ✅ 수정
        const payload = `__CHAT_FILE__${JSON.stringify(attachment)}`; // ✅ 수정
        await sendTeamChatMessageInternal(payload, roomId); // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('채팅 파일 전송 실패:', e); // ✅ 수정
        alert('파일을 전송하지 못했습니다.'); // ✅ 수정
    } finally { // ✅ 수정
        TEAM_CHAT_FILE_UPLOAD_STATE[scope] = false; // ✅ 수정
        const inputId = scope === 'main' ? 'team-chat-input-file' : 'right-team-chat-input-file'; // ✅ 수정
        const fileInput = document.getElementById(inputId); // ✅ 수정
        if (fileInput) fileInput.value = ''; // ✅ 수정
        if (activeTab === 'team-chat' && typeof renderMainContent === 'function') renderMainContent(); // ✅ 수정
        if (typeof renderRightPanelMode === 'function') renderRightPanelMode(); // ✅ 수정
    } // ✅ 수정
}; // ✅ 수정

async function loadTeamChatRooms(force = false) {
    const orgId = typeof getCurrentOrgId === 'function' ? getCurrentOrgId() : null; // ✅ 수정
    const userId = await getCurrentUserIdForChat(); // ✅ 수정
    if (!orgId || !userId) { // ✅ 수정
        TEAM_CHAT_ROOMS = []; // ✅ 수정
        return []; // ✅ 수정
    } // ✅ 수정
    if (!force && TEAM_CHAT_BOOTSTRAPPED_SCOPE === orgId && TEAM_CHAT_ROOMS.length) { // ✅ 수정
        return TEAM_CHAT_ROOMS; // ✅ 수정
    } // ✅ 수정
    if (TEAM_CHAT_LOADING) return TEAM_CHAT_ROOMS; // ✅ 수정

    TEAM_CHAT_LOADING = true; // ✅ 수정
    try { // ✅ 수정
        const payload = await fetchTeamChatApi(`/api/team-chat/rooms?orgId=${encodeURIComponent(orgId)}`); // ✅ 수정
        TEAM_CHAT_MEMBERS = payload.members || TEAM_CHAT_MEMBERS; // ✅ 수정
        TEAM_CHAT_MEMBERS_SCOPE = orgId; // ✅ 수정
        TEAM_CHAT_ROOMS = mapTeamChatRooms(payload.rooms || [], payload.memberships || [], payload.messages || [], payload.currentUserId || userId); // ✅ 수정
        TEAM_CHAT_BOOTSTRAPPED_SCOPE = orgId; // ✅ 수정
        ensureTeamChatPolling(); // ✅ 수정
        if (activeRightChatRoomId && !TEAM_CHAT_ROOMS.find(room => room.id === activeRightChatRoomId)) activeRightChatRoomId = ''; // ✅ 수정
        return TEAM_CHAT_ROOMS; // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('팀 채팅 로드 실패:', e); // ✅ 수정
        TEAM_CHAT_ROOMS = []; // ✅ 수정
        return []; // ✅ 수정
    } finally { // ✅ 수정
        TEAM_CHAT_LOADING = false; // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

function ensureTeamChatReady(force = false) {
    const orgId = typeof getCurrentOrgId === 'function' ? getCurrentOrgId() : null; // ✅ 수정
    if (!orgId || !window.supabaseClient) return; // ✅ 수정
    if (TEAM_CHAT_LOADING) return; // ✅ 수정
    if (!getTeamChatCurrentUserId()) { // ✅ 수정
        getCurrentUserIdForChat().then(() => ensureTeamChatReady(force)); // ✅ 수정
        return; // ✅ 수정
    } // ✅ 수정
    if (force || TEAM_CHAT_BOOTSTRAPPED_SCOPE !== orgId || !TEAM_CHAT_ROOMS.length) { // ✅ 수정
        loadTeamChatRooms(force).then(() => refreshTeamChatUi()); // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

function getTeamChatEmptyState(message) {
    return `
        <div class="flex-1 flex items-center justify-center bg-white">
            <div class="text-center px-6">
                <div class="w-14 h-14 rounded-2xl bg-gray-100 text-gray-400 flex items-center justify-center mx-auto mb-4">${icon('users', 24)}</div>
                <p class="text-sm font-bold text-gray-700">${message}</p>
            </div>
        </div>
    `; // ✅ 수정
} // ✅ 수정

function renderTeamChatSidebar(activeRoom) {
    const rooms = getRightPanelRooms(); // ✅ 수정
    return `
        <aside class="border-r border-gray-200 bg-[#f8fafc] flex flex-col min-h-0">
            <div class="p-5 border-b border-gray-200 bg-white">
                <div class="flex items-center justify-between mb-4">
                    <div>
                        <h2 class="text-lg font-black text-gray-900">팀 채팅</h2>
                        <p class="text-xs text-gray-500 mt-1 truncate max-w-[220px]">${escapeHtml(getTeamChatOrgDisplayName())}</p>
                    </div>
                    <button onclick="openCreateChatRoomModal()" class="px-3.5 h-10 rounded-2xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 transition" title="채팅방 만들기">새 대화</button>
                </div>
                <div class="rounded-2xl border border-gray-200 bg-gray-50 px-4 py-4">
                    <p class="text-[11px] font-bold text-gray-400 mb-1 tracking-[0.14em] uppercase">Workspace</p>
                    <p class="text-sm font-medium text-gray-700 leading-5">조직원 대화를 한 곳에서 이어가요.</p>
                </div>
            </div>
            <div class="px-4 pt-4 pb-2">
                <div class="flex items-center justify-between text-[11px] font-bold text-gray-400 uppercase tracking-[0.18em]">
                    <span>대화 목록</span>
                    <span>${rooms.length}</span>
                </div>
            </div>
            <div class="flex-1 overflow-y-auto px-3 pb-3 space-y-1.5 scrollbar-hide">
                ${rooms.map(room => {
                    const avatar = getTeamChatRoomAvatar(room);
                    return `
                        <button onclick="openTeamChatRoom('${room.id}')" class="w-full text-left rounded-2xl p-3 border transition ${activeRoom?.id === room.id ? 'bg-white border-gray-300 shadow-sm' : 'bg-transparent border-transparent hover:bg-white hover:border-gray-200'}">
                            <div class="flex items-start gap-3">
                                <div class="w-12 h-12 rounded-2xl ${avatar.tone} flex items-center justify-center text-sm font-black shadow-sm">${avatar.icon || avatar.label}</div>
                                <div class="min-w-0 flex-1">
                                    <div class="flex items-center justify-between gap-2">
                                        <p class="font-black text-gray-900 text-sm truncate">${escapeHtml(room.name)}</p>
                                        <span class="text-[11px] ${room.unread > 0 ? 'text-gray-700 font-semibold' : 'text-gray-400'} whitespace-nowrap">${room.messages[room.messages.length - 1]?.time || ''}</span>
                                    </div>
                                    <div class="flex items-center gap-2 mt-1.5">
                                        <span class="inline-flex items-center px-2 py-0.5 rounded-full border border-gray-200 bg-white text-[10px] font-semibold text-gray-500">${getTeamChatRoomBadge(room)}</span>
                                        <p class="text-[11px] font-medium text-gray-400 truncate">${getTeamChatRoomMeta(room)}</p>
                                    </div>
                                    <div class="flex items-center justify-between mt-2.5 gap-2">
                                        <p class="text-xs text-gray-500 truncate">${escapeHtml(getTeamChatPreviewText(room))}</p>
                                        ${room.unread > 0 ? `<span class="min-w-5 h-5 px-1.5 rounded-full bg-red-500 text-white text-[11px] font-bold flex items-center justify-center">${room.unread}</span>` : ''}
                                    </div>
                                </div>
                            </div>
                        </button>
                    `;
                }).join('')}
            </div>
        </aside>
    `; // ✅ 수정
} // ✅ 수정

// ✅ 수정: 모바일처럼 대화 목록을 접을 수 있어 작은 웹 화면도 대화에 집중합니다.
function renderTeamChatRoomsMenu(activeRoom) {
    return `<details class="mobile-chat-room-menu"><summary class="mobile-ai-button">대화 목록</summary><div>${renderTeamChatSidebar(activeRoom)}</div></details>`;
}

function renderTeamChatView() { // ✅ 수정
    ensureTeamChatReady(); // ✅ 수정
    const rooms = getRightPanelRooms(); // ✅ 수정
    const activeRoom = rooms.find(room => room.id === activeRightChatRoomId) || rooms[0]; // ✅ 수정
    if (activeRoom && !activeRightChatRoomId) activeRightChatRoomId = activeRoom.id; // ✅ 수정

    if (TEAM_CHAT_LOADING && !rooms.length) { // ✅ 수정
        return `
            <div class="mobile-team-chat h-full min-h-[calc(100vh-8rem)] bg-white border border-gray-200 rounded-[28px] overflow-hidden shadow-sm">
                ${renderTeamChatRoomsMenu(null)}
                ${getTeamChatEmptyState('팀 채팅을 불러오는 중입니다.')}
            </div>
        `; // ✅ 수정
    } // ✅ 수정

    if (!rooms.length) { // ✅ 수정
        return `
            <div class="mobile-team-chat h-full min-h-[calc(100vh-8rem)] bg-white border border-gray-200 rounded-[28px] overflow-hidden shadow-sm">
                ${renderTeamChatRoomsMenu(null)}
                ${getTeamChatEmptyState('아직 참여 중인 채팅방이 없습니다.')}
            </div>
        `; // ✅ 수정
    } // ✅ 수정

    return `
        <div class="mobile-team-chat h-full min-h-[calc(100vh-8rem)] bg-white border border-gray-200 rounded-[28px] overflow-hidden shadow-sm">
            ${renderTeamChatRoomsMenu(activeRoom)}
            <section class="flex flex-col min-w-0 min-h-0 bg-white">
                ${renderTeamChatRoomMain(activeRoom)}
            </section>
        </div>
    `; // ✅ 수정
} // ✅ 수정

function renderTeamChatRoomMain(room) { // ✅ 수정
    if (!room) return getTeamChatEmptyState('채팅방을 선택해 주세요.'); // ✅ 수정
    const avatar = getTeamChatRoomAvatar(room); // ✅ 수정
    return `
        <div class="mobile-team-header h-20 px-6 border-b border-gray-200 flex items-center justify-between bg-white">
            <div class="min-w-0 flex items-center gap-4">
                <div class="w-12 h-12 rounded-2xl ${avatar.tone} flex items-center justify-center text-sm font-black shadow-sm">${avatar.icon || avatar.label}</div>
                <div class="min-w-0">
                    <div class="flex items-center gap-2">
                        <h3 class="text-base font-black text-gray-900 truncate">${escapeHtml(room.name)}</h3>
                        <span class="inline-flex items-center px-2 py-0.5 rounded-full border border-gray-200 bg-white text-[10px] font-semibold text-gray-500">${getTeamChatRoomBadge(room)}</span>
                    </div>
                    <p class="text-xs text-gray-500 mt-1 truncate">${escapeHtml(room.members.join(', '))}</p>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <button onclick="openCreateChatRoomModal()" class="px-3 py-2 rounded-xl border border-gray-200 bg-white text-gray-600 text-xs font-semibold hover:bg-gray-50 transition">새 대화</button>
            </div>
        </div>
        <div id="team-chat-main-scroll" class="flex-1 overflow-y-auto px-6 py-6 bg-white scrollbar-hide">
            <div class="max-w-4xl mx-auto">
                <div class="mb-6 rounded-2xl bg-white border border-gray-200 px-4 py-3 text-xs text-gray-500 shadow-sm">
                    ${room.roomType === 'DIRECT' ? '조직원 프로필 기반 1:1 대화입니다.' : `참여 인원 ${room.members.length}명 · ${escapeHtml(room.title || room.name)}`}
                </div>
                ${renderTeamChatMessageStack(room)}
            </div>
        </div>
        ${renderTeamChatComposer('team-chat-input', 'sendTeamChatMessage')}
    `; // ✅ 수정
} // ✅ 수정

function getActiveRightChatRoom() { // ✅ 수정
    const rooms = getRightPanelRooms(); // ✅ 수정
    return activeRightChatRoomId ? rooms.find(room => room.id === activeRightChatRoomId) : null; // ✅ 수정
} // ✅ 수정

function renderRightChatList() { // ✅ 수정
    ensureTeamChatReady(); // ✅ 수정
    const rooms = getRightPanelRooms(); // ✅ 수정
    if (TEAM_CHAT_LOADING && !rooms.length) { // ✅ 수정
        return '<div class="flex-1 flex items-center justify-center text-sm text-gray-500">채팅 목록을 불러오는 중입니다.</div>'; // ✅ 수정
    } // ✅ 수정
    if (!rooms.length) { // ✅ 수정
        return `
            <div class="flex-1 flex flex-col items-center justify-center px-6 text-center">
                <div class="w-12 h-12 rounded-2xl bg-gray-100 text-gray-400 flex items-center justify-center mb-4">${icon('users', 20)}</div>
                <p class="text-sm font-bold text-gray-700">아직 채팅방이 없습니다.</p>
                <button onclick="openCreateChatRoomModal()" class="mt-4 px-4 py-2 rounded-xl bg-primary text-white text-sm font-bold hover:opacity-90">채팅 시작</button>
            </div>
        `; // ✅ 수정
    } // ✅ 수정
    return ` 
        <div class="p-4 border-b border-gray-200 bg-white flex items-center justify-between gap-3">
            <div>
                <p class="text-sm font-black text-gray-900">조직 채팅</p>
                <p class="text-[11px] text-gray-500 mt-0.5">${escapeHtml(getTeamChatOrgDisplayName())}</p>
            </div>
            <button onclick="openCreateChatRoomModal()" class="px-3 h-9 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 transition" title="채팅방 만들기">새 대화</button>
        </div>
        <div class="flex-1 overflow-y-auto p-3 space-y-1.5 bg-[#f8fafc] scrollbar-hide">
            ${rooms.map(room => {
                const avatar = getTeamChatRoomAvatar(room);
                return `
                    <button onclick="openRightChatRoom('${room.id}')" class="w-full text-left bg-white border border-gray-100 rounded-2xl p-3 hover:border-gray-300 hover:shadow-sm transition">
                        <div class="flex items-start gap-3">
                            <div class="w-10 h-10 rounded-2xl ${avatar.tone} flex items-center justify-center text-sm font-black">${avatar.icon || avatar.label}</div>
                            <div class="min-w-0 flex-1">
                                <div class="flex items-center justify-between gap-2">
                                    <p class="font-bold text-gray-900 text-sm truncate">${escapeHtml(room.name)}</p>
                                    <span class="text-[11px] text-gray-400 whitespace-nowrap">${room.messages[room.messages.length - 1]?.time || ''}</span>
                                </div>
                                <p class="text-xs text-gray-500 mt-1 truncate">${escapeHtml(getTeamChatPreviewText(room))}</p>
                                <div class="flex items-center justify-between mt-2">
                                    <span class="text-[11px] font-bold text-gray-400">${getTeamChatRoomBadge(room)} · ${getTeamChatRoomMeta(room)}</span>
                                    ${room.unread > 0 ? `<span class="min-w-5 h-5 px-1.5 rounded-full bg-red-500 text-white text-[11px] font-bold flex items-center justify-center">${room.unread}</span>` : ''}
                                </div>
                            </div>
                        </div>
                    </button>
                `;
            }).join('')}
        </div>
        <div class="p-4 border-t border-gray-200 bg-white">
            <button onclick="switchTab('team-chat')" class="w-full py-3 rounded-xl border border-gray-200 bg-white text-gray-900 text-sm font-semibold hover:bg-gray-50 transition">전체 채팅 보기</button>
        </div>
    `; // ✅ 수정
} // ✅ 수정

function renderRightChatRoom() { // ✅ 수정
    ensureTeamChatReady(); // ✅ 수정
    const room = getActiveRightChatRoom(); // ✅ 수정
    if (!room) return renderRightChatList(); // ✅ 수정
    const avatar = getTeamChatRoomAvatar(room); // ✅ 수정
    return `
        <div class="h-16 px-4 border-b border-gray-200 bg-white flex items-center gap-3">
            <button onclick="closeRightChatRoom()" class="p-2 -ml-2 rounded-lg hover:bg-gray-100 text-gray-500" title="채팅방 목록">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>
            </button>
            <div class="w-9 h-9 rounded-2xl ${avatar.tone} flex items-center justify-center text-sm font-black">${avatar.icon || avatar.label}</div>
            <div class="min-w-0 flex-1">
                <p class="text-sm font-black text-gray-900 truncate">${escapeHtml(room.name)}</p>
                <p class="text-[11px] text-gray-500 truncate">${getTeamChatRoomBadge(room)} · ${escapeHtml(room.members.join(', '))}</p>
            </div>
            <button onclick="openCreateChatRoomModal()" class="p-2 rounded-lg hover:bg-gray-100 text-gray-500" title="조직원 보기">
                ${icon('users', 16)}
            </button>
        </div>
        <div class="flex-1 overflow-y-auto p-4 bg-[#f5f5f4] scrollbar-hide">
            ${renderTeamChatMessageStack(room, true)}
        </div>
        ${renderTeamChatComposer('right-team-chat-input', 'sendRightTeamMessage')}
    `; // ✅ 수정
} // ✅ 수정

async function createDirectChatRoom(targetUserId) {
    const orgId = typeof getCurrentOrgId === 'function' ? getCurrentOrgId() : null; // ✅ 수정
    const currentUserId = await getCurrentUserIdForChat(); // ✅ 수정
    if (!orgId || !currentUserId || !targetUserId || currentUserId === targetUserId) return null; // ✅ 수정
    const payload = await fetchTeamChatApi('/api/team-chat/rooms/direct', { // ✅ 수정
        method: 'POST', // ✅ 수정
        body: JSON.stringify({ orgId, targetUserId }) // ✅ 수정
    }); // ✅ 수정
    const roomId = payload.roomId; // ✅ 수정

    await loadTeamChatRooms(true); // ✅ 수정
    activeRightChatRoomId = roomId; // ✅ 수정
    await markTeamChatRoomRead(roomId); // ✅ 수정
    refreshTeamChatUi(); // ✅ 수정
    return roomId; // ✅ 수정
} // ✅ 수정

async function createGroupChatRoom(title, memberIds = []) {
    const orgId = typeof getCurrentOrgId === 'function' ? getCurrentOrgId() : null; // ✅ 수정
    const currentUserId = await getCurrentUserIdForChat(); // ✅ 수정
    if (!orgId || !currentUserId) return null; // ✅ 수정
    const safeTitle = String(title || '').trim(); // ✅ 수정
    if (!safeTitle) throw new Error('채팅방 이름을 입력해 주세요.'); // ✅ 수정
    const payload = await fetchTeamChatApi('/api/team-chat/rooms/group', { // ✅ 수정
        method: 'POST', // ✅ 수정
        body: JSON.stringify({ orgId, title: safeTitle, memberIds }) // ✅ 수정
    }); // ✅ 수정

    await loadTeamChatRooms(true); // ✅ 수정
    activeRightChatRoomId = payload.roomId; // ✅ 수정
    await markTeamChatRoomRead(payload.roomId); // ✅ 수정
    refreshTeamChatUi(); // ✅ 수정
    return payload.roomId; // ✅ 수정
} // ✅ 수정

window.openCreateChatRoomModal = async function () {
    await getCurrentUserIdForChat(); // ✅ 수정
    await loadTeamChatMembers(true); // ✅ 수정
    const currentUserId = getTeamChatCurrentUserId(); // ✅ 수정
    const members = TEAM_CHAT_MEMBERS.filter(member => member.user_id !== currentUserId); // ✅ 수정
    if (typeof openModal !== 'function') return; // ✅ 수정

    openModal('채팅 시작', `
        <div class="space-y-6">
            <section>
                <div class="flex items-center gap-2 mb-3">
                    <span class="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">${icon('userCheck', 16)}</span>
                    <div>
                        <h3 class="text-sm font-black text-gray-900">조직원 1:1 대화</h3>
                        <p class="text-xs text-gray-500 mt-0.5">프로필 이름 기준으로 바로 대화를 열어요.</p>
                    </div>
                </div>
                <div class="space-y-2 max-h-56 overflow-y-auto pr-1">
                    ${members.length ? members.map(member => `
                        <button onclick="startDirectChatWithMember('${member.user_id}')" class="w-full flex items-center justify-between rounded-xl border border-gray-200 px-4 py-3 hover:border-emerald-200 hover:bg-emerald-50 transition">
                            <div class="min-w-0 text-left">
                                <p class="text-sm font-bold text-gray-900 truncate">${escapeHtml(member.profiles?.display_name || '(이름 미입력)')}</p>
                                <p class="text-[11px] text-gray-500 mt-1 truncate">${escapeHtml(member.role || 'MEMBER')}</p>
                            </div>
                            <span class="text-emerald-600">${icon('chevronRight', 16)}</span>
                        </button>
                    `).join('') : '<p class="text-sm text-gray-500 py-4">조직원 목록이 아직 없습니다.</p>'}
                </div>
            </section>
            <section class="border-t border-gray-100 pt-5">
                <div class="flex items-center gap-2 mb-3">
                    <span class="w-8 h-8 rounded-xl bg-primary-100 text-primary flex items-center justify-center">${icon('users', 16)}</span>
                    <div>
                        <h3 class="text-sm font-black text-gray-900">단체 톡방 만들기</h3>
                        <p class="text-xs text-gray-500 mt-0.5">방 이름과 참여할 조직원을 고르면 됩니다.</p>
                    </div>
                </div>
                <div class="space-y-3">
                    <input id="new-group-chat-title" type="text" placeholder="예: 기획국 회의방" class="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary">
                    <div class="max-h-56 overflow-y-auto rounded-xl border border-gray-200 divide-y divide-gray-100">
                        ${members.length ? members.map(member => `
                            <label class="flex items-center gap-3 px-4 py-3 text-sm hover:bg-gray-50">
                                <input type="checkbox" class="rounded border-gray-300 text-primary focus:ring-primary" name="group-chat-member" value="${member.user_id}">
                                <span class="min-w-0 flex-1">
                                    <span class="font-medium text-gray-800 truncate block">${escapeHtml(member.profiles?.display_name || '(이름 미입력)')}</span>
                                    <span class="text-[11px] text-gray-500">${escapeHtml(member.role || 'MEMBER')}</span>
                                </span>
                            </label>
                        `).join('') : '<div class="px-4 py-4 text-sm text-gray-500">선택할 조직원이 없습니다.</div>'}
                    </div>
                    <button onclick="submitCreateGroupChatRoom()" class="w-full py-3 rounded-xl bg-primary text-white text-sm font-bold hover:opacity-90">단체방 만들기</button>
                </div>
            </section>
        </div>
    `); // ✅ 수정
}; // ✅ 수정

window.startDirectChatWithMember = async function (userId) {
    try { // ✅ 수정
        await createDirectChatRoom(userId); // ✅ 수정
        if (typeof closeModal === 'function') closeModal(); // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('1:1 채팅 생성 실패:', e); // ✅ 수정
        alert(e?.message || '1:1 채팅을 열지 못했습니다.'); // ✅ 수정
    } // ✅ 수정
}; // ✅ 수정

window.submitCreateGroupChatRoom = async function () {
    const title = document.getElementById('new-group-chat-title')?.value || ''; // ✅ 수정
    const memberIds = Array.from(document.querySelectorAll('input[name="group-chat-member"]:checked')).map(input => input.value); // ✅ 수정
    try { // ✅ 수정
        await createGroupChatRoom(title, memberIds); // ✅ 수정
        if (typeof closeModal === 'function') closeModal(); // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('단체 채팅 생성 실패:', e); // ✅ 수정
        alert(e?.message || '단체 채팅방을 만들지 못했습니다.'); // ✅ 수정
    } // ✅ 수정
}; // ✅ 수정

function renderRightPanelMode() { // ✅ 수정
    const aiView = document.getElementById('right-panel-ai-view'); // ✅ 수정
    const chatView = document.getElementById('right-panel-chat-view'); // ✅ 수정
    const title = document.getElementById('right-panel-title'); // ✅ 수정
    const clearBtn = document.getElementById('right-panel-clear-btn'); // ✅ 수정
    const aiBtn = document.getElementById('right-panel-ai-btn'); // ✅ 수정
    const chatBtn = document.getElementById('right-panel-chat-btn'); // ✅ 수정
    if (!aiView || !chatView) return; // ✅ 수정
    const isTeamChatPage = activeTab === 'team-chat'; // ✅ 수정
    if (isTeamChatPage) rightPanelMode = 'ai'; // ✅ 수정
    const isChat = rightPanelMode === 'chat'; // ✅ 수정
    aiView.classList.toggle('hidden', isChat); // ✅ 수정
    chatView.classList.toggle('hidden', !isChat); // ✅ 수정
    if (title) title.textContent = isChat ? '채팅' : 'AI'; // ✅ 수정
    if (clearBtn) clearBtn.classList.toggle('hidden', isChat); // ✅ 수정
    if (aiBtn) aiBtn.className = `${isTeamChatPage ? 'hidden ' : ''}px-3 py-1.5 rounded-lg text-xs font-bold transition ${isChat ? 'text-gray-500 hover:text-gray-900' : 'bg-white text-primary shadow-sm'}`; // ✅ 수정
    if (chatBtn) chatBtn.className = `${isTeamChatPage ? 'hidden ' : ''}px-3 py-1.5 rounded-lg text-xs font-bold transition ${isChat ? 'bg-white text-primary shadow-sm' : 'text-gray-500 hover:text-gray-900'}`; // ✅ 수정
    if (aiBtn?.parentElement) aiBtn.parentElement.classList.toggle('hidden', isTeamChatPage); // ✅ 수정
    if (isChat) chatView.innerHTML = activeRightChatRoomId ? renderRightChatRoom() : renderRightChatList(); // ✅ 수정
} // ✅ 수정

window.switchRightPanelMode = function (mode) { // ✅ 수정
    rightPanelMode = mode === 'chat' ? 'chat' : 'ai'; // ✅ 수정
    if (rightPanelMode === 'ai') activeRightChatRoomId = ''; // ✅ 수정
    renderRightPanelMode(); // ✅ 수정
}; // ✅ 수정

window.openRightChatRoom = async function (roomId) { // ✅ 수정
    syncTeamChatDraftsFromDom(); // ✅ 수정
    activeRightChatRoomId = roomId; // ✅ 수정
    await markTeamChatRoomRead(roomId); // ✅ 수정
    await loadTeamChatRooms(true); // ✅ 수정
    renderRightPanelMode(); // ✅ 수정
}; // ✅ 수정

window.openTeamChatRoom = async function (roomId) { // ✅ 수정
    syncTeamChatDraftsFromDom(); // ✅ 수정
    activeRightChatRoomId = roomId; // ✅ 수정
    await markTeamChatRoomRead(roomId); // ✅ 수정
    await loadTeamChatRooms(true); // ✅ 수정
    renderMainContent(); // ✅ 수정
    if (typeof renderRightPanelMode === 'function') renderRightPanelMode(); // ✅ 수정
}; // ✅ 수정

window.closeRightChatRoom = function () { // ✅ 수정
    syncTeamChatDraftsFromDom(); // ✅ 수정
    activeRightChatRoomId = ''; // ✅ 수정
    renderRightPanelMode(); // ✅ 수정
}; // ✅ 수정

window.updateTeamChatDraft = function (inputId, value) { // ✅ 수정
    if (inputId === 'team-chat-input') TEAM_CHAT_DRAFTS.main = value || ''; // ✅ 수정
    if (inputId === 'right-team-chat-input') TEAM_CHAT_DRAFTS.right = value || ''; // ✅ 수정
}; // ✅ 수정

async function sendTeamChatMessageInternal(text, roomId) {
    const safeText = String(text || '').trim(); // ✅ 수정
    const orgId = typeof getCurrentOrgId === 'function' ? getCurrentOrgId() : null; // ✅ 수정
    const optimisticUserId = getTeamChatCurrentUserId() || 'optimistic-me'; // ✅ 수정
    if (!safeText || !roomId || !orgId) return; // ✅ 수정

    const optimisticId = appendOptimisticTeamChatMessage(roomId, safeText, optimisticUserId); // ✅ 수정
    if (activeTab === 'team-chat' && typeof renderMainContent === 'function') renderMainContent(); // ✅ 수정
    if (typeof renderRightPanelMode === 'function') renderRightPanelMode(); // ✅ 수정

    try { // ✅ 수정
        const currentUserId = await getCurrentUserIdForChat(); // ✅ 수정
        if (!currentUserId) throw new Error('로그인 세션을 확인하지 못했습니다.'); // ✅ 수정
        await fetchTeamChatApi('/api/team-chat/messages', { // ✅ 수정
            method: 'POST', // ✅ 수정
            body: JSON.stringify({ orgId, roomId, content: safeText }) // ✅ 수정
        }); // ✅ 수정
        await markTeamChatRoomRead(roomId); // ✅ 수정
        await loadTeamChatRooms(true); // ✅ 수정
    } catch (e) { // ✅ 수정
        if (optimisticId) removeOptimisticTeamChatMessage(roomId, optimisticId); // ✅ 수정
        if (activeTab === 'team-chat' && typeof renderMainContent === 'function') renderMainContent(); // ✅ 수정
        if (typeof renderRightPanelMode === 'function') renderRightPanelMode(); // ✅ 수정
        throw e; // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

window.sendRightTeamMessage = async function (text) { // ✅ 수정
    try { // ✅ 수정
        await sendTeamChatMessageInternal(text, activeRightChatRoomId); // ✅ 수정
        TEAM_CHAT_DRAFTS.right = ''; // ✅ 수정
        const input = document.getElementById('right-team-chat-input'); // ✅ 수정
        if (input) input.value = ''; // ✅ 수정
        renderRightPanelMode(); // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('채팅 메시지 전송 실패:', e); // ✅ 수정
        alert('메시지를 전송하지 못했습니다.'); // ✅ 수정
    } // ✅ 수정
}; // ✅ 수정

window.sendTeamChatMessage = async function (text) { // ✅ 수정
    try { // ✅ 수정
        await sendTeamChatMessageInternal(text, activeRightChatRoomId); // ✅ 수정
        TEAM_CHAT_DRAFTS.main = ''; // ✅ 수정
        const input = document.getElementById('team-chat-input'); // ✅ 수정
        if (input) input.value = ''; // ✅ 수정
        renderMainContent(); // ✅ 수정
        if (typeof renderRightPanelMode === 'function') renderRightPanelMode(); // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('채팅 메시지 전송 실패:', e); // ✅ 수정
        alert('메시지를 전송하지 못했습니다.'); // ✅ 수정
    } // ✅ 수정
}; // ✅ 수정

function renderThinkingSteps(activeStep = 0) { // ✅ 수정
    const steps = ['질문 의도 파악', '조직 데이터 확인', '관련 문서 검색', '답변 정리']; // ✅ 수정
    return `
        <div class="bg-white text-gray-800 border border-gray-200 rounded-2xl rounded-tl-sm p-4 shadow-sm w-[280px]">
            <div class="flex items-center justify-between mb-3">
                <p class="text-xs font-black text-gray-500 uppercase tracking-widest">Asso AI 작업 중</p>
                <div class="flex gap-1">
                    <span class="w-1.5 h-1.5 bg-primary rounded-full typing-dot"></span>
                    <span class="w-1.5 h-1.5 bg-primary rounded-full typing-dot"></span>
                    <span class="w-1.5 h-1.5 bg-primary rounded-full typing-dot"></span>
                </div>
            </div>
            <div class="space-y-2">
                ${steps.map((step, index) => `
                    <div class="flex items-center gap-2 text-xs ${index <= activeStep ? 'text-gray-800' : 'text-gray-400'}">
                        <span class="w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${index < activeStep ? 'bg-emerald-100 text-emerald-700' : index === activeStep ? 'bg-primary text-white' : 'bg-gray-100 text-gray-400'}">
                            ${index < activeStep ? '✓' : index + 1}
                        </span>
                        <span class="${index === activeStep ? 'font-bold' : 'font-medium'}">${step}</span>
                    </div>
                `).join('')}
            </div>
        </div>
    `; // ✅ 수정
} // ✅ 수정

function updateThinkingStep(activeStep) { // ✅ 수정
    const indicator = document.getElementById('typing-indicator'); // ✅ 수정
    if (!indicator) return; // ✅ 수정
    indicator.innerHTML = renderThinkingSteps(activeStep); // ✅ 수정
    const chatContainer = document.getElementById('chat-messages'); // ✅ 수정
    if (chatContainer) chatContainer.scrollTop = chatContainer.scrollHeight; // ✅ 수정
} // ✅ 수정

function getAiThreadScopeId() { // ✅ 수정
    if (typeof getCurrentOrgId === 'function' && getCurrentOrgId()) return getCurrentOrgId(); // ✅ 수정
    if (CURRENT_ORG?.id) return CURRENT_ORG.id; // ✅ 수정
    if (window.CURRENT_USER_ID) return window.CURRENT_USER_ID; // ✅ 수정
    try { // ✅ 수정
        const savedOrg = JSON.parse(localStorage.getItem('current_org') || 'null'); // ✅ 수정
        if (savedOrg?.id) return savedOrg.id; // ✅ 수정
    } catch (e) { } // ✅ 수정
    return 'default'; // ✅ 수정
} // ✅ 수정

function getAiThreadStorageKey(scopeId = getAiThreadScopeId()) { // ✅ 수정
    return `asso_ai_threads_${scopeId}`; // ✅ 수정
} // ✅ 수정

function getAiActiveThreadKey(scopeId = getAiThreadScopeId()) { // ✅ 수정
    return `asso_ai_active_thread_${scopeId}`; // ✅ 수정
} // ✅ 수정

function normalizeChatContextTab(tab = activeTab) { // ✅ 수정
    return String(tab || 'home').replace(/-/g, '_').toUpperCase(); // ✅ 수정
} // ✅ 수정

function getContextConversationStorageKey(tab = activeTab, scopeId = getAiThreadScopeId()) { // ✅ 수정
    return `asso_context_conversation_${scopeId}_${tab}`; // ✅ 수정
} // ✅ 수정

function getStoredContextConversationId(tab = activeTab) { // ✅ 수정
    return localStorage.getItem(getContextConversationStorageKey(tab)) || ''; // ✅ 수정
} // ✅ 수정

function setStoredContextConversationId(tab, conversationId) { // ✅ 수정
    localStorage.setItem(getContextConversationStorageKey(tab), conversationId); // ✅ 수정
} // ✅ 수정

function createUuid() { // ✅ 수정
    if (window.crypto?.randomUUID) return window.crypto.randomUUID(); // ✅ 수정
    return `00000000-0000-4000-8000-${Date.now().toString(16).padStart(12, '0').slice(-12)}`; // ✅ 수정
} // ✅ 수정

async function getCurrentUserIdForChat() { // ✅ 수정
    if (window.CURRENT_USER_ID) return window.CURRENT_USER_ID; // ✅ 수정
    if (!window.supabaseClient?.auth) return null; // ✅ 수정
    try { // ✅ 수정
        const { data: { session } } = await window.supabaseClient.auth.getSession(); // ✅ 수정
        if (session?.user?.id) { // ✅ 수정
            window.CURRENT_USER_ID = session.user.id; // ✅ 수정
            return session.user.id; // ✅ 수정
        } // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('채팅 사용자 세션 조회 실패:', e); // ✅ 수정
    } // ✅ 수정
    return null; // ✅ 수정
} // ✅ 수정

async function upsertAiConversationThread(thread) { // ✅ 수정
    if (!window.supabaseClient || !getCurrentOrgId()) return; // ✅ 수정
    const userId = await getCurrentUserIdForChat(); // ✅ 수정
    if (!userId) return; // ✅ 수정
    try { // ✅ 수정
        const payload = { // ✅ 수정
            id: thread.id, // ✅ 수정
            org_id: getCurrentOrgId(), // ✅ 수정
            created_by: userId, // ✅ 수정
            title: thread.title || '새 대화', // ✅ 수정
            context_tab: 'AI_ASSISTANT', // ✅ 수정
            last_message_at: thread.updatedAt || thread.createdAt || new Date().toISOString(), // ✅ 수정
            updated_at: thread.updatedAt || new Date().toISOString() // ✅ 수정
        }; // ✅ 수정
        const { error } = await window.supabaseClient // ✅ 수정
            .from('chat_conversations') // ✅ 수정
            .upsert(payload, { onConflict: 'id' }); // ✅ 수정
        if (error) throw error; // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('AI 대화방 업서트 실패:', e); // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

async function upsertContextConversation(conversation) { // ✅ 수정
    if (!window.supabaseClient || !getCurrentOrgId()) return; // ✅ 수정
    const userId = await getCurrentUserIdForChat(); // ✅ 수정
    if (!userId) return; // ✅ 수정
    try { // ✅ 수정
        const payload = { // ✅ 수정
            id: conversation.id, // ✅ 수정
            org_id: getCurrentOrgId(), // ✅ 수정
            created_by: userId, // ✅ 수정
            title: conversation.title || (PAGE_TITLES[conversation.tab] || '컨텍스트 대화'), // ✅ 수정
            context_tab: normalizeChatContextTab(conversation.tab), // ✅ 수정
            last_message_at: conversation.updatedAt || new Date().toISOString(), // ✅ 수정
            updated_at: conversation.updatedAt || new Date().toISOString() // ✅ 수정
        }; // ✅ 수정
        const { error } = await window.supabaseClient // ✅ 수정
            .from('chat_conversations') // ✅ 수정
            .upsert(payload, { onConflict: 'id' }); // ✅ 수정
        if (error) throw error; // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('컨텍스트 대화방 업서트 실패:', e); // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

async function ensureContextConversation(tab = activeTab) { // ✅ 수정
    if (tab === 'ai-assistant') { // ✅ 수정
        const thread = ensureAiThread(); // ✅ 수정
        await upsertAiConversationThread(thread); // ✅ 수정
        return { id: thread.id, title: thread.title || '새 대화', tab }; // ✅ 수정
    } // ✅ 수정

    const storedId = getStoredContextConversationId(tab); // ✅ 수정
    if (storedId) { // ✅ 수정
        return { id: storedId, title: PAGE_TITLES[tab] || '컨텍스트 대화', tab }; // ✅ 수정
    } // ✅ 수정

    const conversation = { // ✅ 수정
        id: createUuid(), // ✅ 수정
        title: PAGE_TITLES[tab] || '컨텍스트 대화', // ✅ 수정
        tab, // ✅ 수정
        updatedAt: new Date().toISOString() // ✅ 수정
    }; // ✅ 수정
    setStoredContextConversationId(tab, conversation.id); // ✅ 수정
    await upsertContextConversation(conversation); // ✅ 수정
    return conversation; // ✅ 수정
} // ✅ 수정

async function insertChatMessageRecord(message, conversationId) { // ✅ 수정
    if (!window.supabaseClient || !getCurrentOrgId() || !conversationId) return; // ✅ 수정
    const userId = await getCurrentUserIdForChat(); // ✅ 수정
    if (!userId) return; // ✅ 수정
    try { // ✅ 수정
        const payload = { // ✅ 수정
            org_id: getCurrentOrgId(), // ✅ 수정
            context_tab: normalizeChatContextTab(activeTab), // ✅ 수정
            conversation_id: conversationId, // ✅ 수정
            role: message.role, // ✅ 수정
            content: message.text, // ✅ 수정
            created_at: message.timestamp || new Date().toISOString(), // ✅ 수정
            context_json: { // ✅ 수정
                auth_user_id: userId, // ✅ 수정
                source_files: parseChatMessageSources(message.text).sources, // ✅ 수정
                active_tab: activeTab // ✅ 수정
            } // ✅ 수정
        }; // ✅ 수정
        const { error } = await window.supabaseClient.from('chat_messages').insert([payload]); // ✅ 수정
        if (error) throw error; // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('채팅 메시지 DB 저장 실패:', e); // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

async function deleteAiConversationThreadFromDb(threadId) { // ✅ 수정
    if (!window.supabaseClient || !threadId) return; // ✅ 수정
    try { // ✅ 수정
        const { error } = await window.supabaseClient // ✅ 수정
            .from('chat_conversations') // ✅ 수정
            .delete() // ✅ 수정
            .eq('id', threadId); // ✅ 수정
        if (error) throw error; // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('AI 대화방 DB 삭제 실패:', e); // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

async function clearAiConversationMessagesInDb(threadId) { // ✅ 수정
    if (!window.supabaseClient || !threadId) return; // ✅ 수정
    try { // ✅ 수정
        const { error: deleteError } = await window.supabaseClient // ✅ 수정
            .from('chat_messages') // ✅ 수정
            .delete() // ✅ 수정
            .eq('conversation_id', threadId); // ✅ 수정
        if (deleteError) throw deleteError; // ✅ 수정
        const { error: updateError } = await window.supabaseClient // ✅ 수정
            .from('chat_conversations') // ✅ 수정
            .update({ title: '새 대화', last_message_at: new Date().toISOString() }) // ✅ 수정
            .eq('id', threadId); // ✅ 수정
        if (updateError) throw updateError; // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('AI 대화 초기화 DB 동기화 실패:', e); // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

async function syncAiThreadsFromDb({ render = false } = {}) { // ✅ 수정
    if (AI_THREADS_DB_SYNCING || !window.supabaseClient || !getCurrentOrgId()) return; // ✅ 수정
    const scopeId = getAiThreadScopeId(); // ✅ 수정
    AI_THREADS_DB_SYNCING = true; // ✅ 수정
    try { // ✅ 수정
        const userId = await getCurrentUserIdForChat(); // ✅ 수정
        if (!userId) return; // ✅ 수정
        const { data: conversations, error: convError } = await window.supabaseClient // ✅ 수정
            .from('chat_conversations') // ✅ 수정
            .select('id, title, created_at, updated_at, last_message_at') // ✅ 수정
            .eq('org_id', getCurrentOrgId()) // ✅ 수정
            .eq('created_by', userId) // ✅ 수정
            .eq('context_tab', 'AI_ASSISTANT') // ✅ 수정
            .eq('is_archived', false) // ✅ 수정
            .order('updated_at', { ascending: false }); // ✅ 수정
        if (convError) throw convError; // ✅ 수정

        const conversationIds = (conversations || []).map(item => item.id); // ✅ 수정
        let messages = []; // ✅ 수정
        if (conversationIds.length > 0) { // ✅ 수정
            const { data: messageRows, error: msgError } = await window.supabaseClient // ✅ 수정
                .from('chat_messages') // ✅ 수정
                .select('conversation_id, role, content, created_at') // ✅ 수정
                .in('conversation_id', conversationIds) // ✅ 수정
                .order('created_at', { ascending: true }); // ✅ 수정
            if (msgError) throw msgError; // ✅ 수정
            messages = messageRows || []; // ✅ 수정
        } // ✅ 수정

        const grouped = messages.reduce((acc, row) => { // ✅ 수정
            (acc[row.conversation_id] ||= []).push({ role: row.role, text: row.content, timestamp: row.created_at }); // ✅ 수정
            return acc; // ✅ 수정
        }, {}); // ✅ 수정

        const threads = (conversations || []).map(item => ({ // ✅ 수정
            id: item.id, // ✅ 수정
            title: item.title || '새 대화', // ✅ 수정
            createdAt: item.created_at, // ✅ 수정
            updatedAt: item.updated_at || item.last_message_at || item.created_at, // ✅ 수정
            messages: grouped[item.id] || [] // ✅ 수정
        })); // ✅ 수정

        if (threads.length > 0) { // ✅ 수정
            saveAiThreads(threads); // ✅ 수정
            const activeId = getActiveAiThreadId(); // ✅ 수정
            const targetThread = threads.find(thread => thread.id === activeId) || threads[0]; // ✅ 수정
            if (targetThread) { // ✅ 수정
                setActiveAiThreadId(targetThread.id); // ✅ 수정
                if (activeTab === 'ai-assistant') { // ✅ 수정
                    chatMessages = (targetThread.messages || []).map(message => ({ role: message.role, text: message.text, timestamp: message.timestamp })); // ✅ 수정
                } // ✅ 수정
            } // ✅ 수정
        } // ✅ 수정
        AI_THREADS_DB_READY_SCOPE = scopeId; // ✅ 수정
        if (render && activeTab === 'ai-assistant') { // ✅ 수정
            renderMainContent(); // ✅ 수정
        } // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('AI 스레드 DB 동기화 실패:', e); // ✅ 수정
    } finally { // ✅ 수정
        AI_THREADS_DB_SYNCING = false; // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

function migrateDefaultAiThreadsIfNeeded() { // ✅ 수정
    const scopeId = getAiThreadScopeId(); // ✅ 수정
    if (scopeId === 'default') return; // ✅ 수정
    const defaultKey = getAiThreadStorageKey('default'); // ✅ 수정
    const scopedKey = getAiThreadStorageKey(scopeId); // ✅ 수정
    const defaultThreads = JSON.parse(localStorage.getItem(defaultKey) || '[]'); // ✅ 수정
    if (defaultThreads.length === 0) return; // ✅ 수정
    const scopedThreads = JSON.parse(localStorage.getItem(scopedKey) || '[]'); // ✅ 수정
    const mergedMap = new Map([...scopedThreads, ...defaultThreads].map(thread => [thread.id, thread])); // ✅ 수정
    const mergedThreads = Array.from(mergedMap.values()).sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)); // ✅ 수정
    localStorage.setItem(scopedKey, JSON.stringify(mergedThreads)); // ✅ 수정
    const defaultActiveId = localStorage.getItem(getAiActiveThreadKey('default')); // ✅ 수정
    if (defaultActiveId && !localStorage.getItem(getAiActiveThreadKey(scopeId))) { // ✅ 수정
        localStorage.setItem(getAiActiveThreadKey(scopeId), defaultActiveId); // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

function loadAiThreads() { // ✅ 수정
    try { // ✅ 수정
        migrateDefaultAiThreadsIfNeeded(); // ✅ 수정
        return JSON.parse(localStorage.getItem(getAiThreadStorageKey()) || '[]'); // ✅ 수정
    } catch (e) { // ✅ 수정
        console.warn('AI 스레드 로드 실패:', e); // ✅ 수정
        return []; // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

function saveAiThreads(threads) { // ✅ 수정
    localStorage.setItem(getAiThreadStorageKey(), JSON.stringify(threads)); // ✅ 수정
} // ✅ 수정

function getActiveAiThreadId() { // ✅ 수정
    return localStorage.getItem(getAiActiveThreadKey()) || ''; // ✅ 수정
} // ✅ 수정

function setActiveAiThreadId(threadId) { // ✅ 수정
    localStorage.setItem(getAiActiveThreadKey(), threadId); // ✅ 수정
} // ✅ 수정

function createAiThread({ shouldRender = true } = {}) { // ✅ 수정
    const now = new Date().toISOString(); // ✅ 수정
    const thread = { // ✅ 수정
        id: createUuid(), // ✅ 수정
        title: '새 대화', // ✅ 수정
        createdAt: now, // ✅ 수정
        updatedAt: now, // ✅ 수정
        messages: [] // ✅ 수정
    }; // ✅ 수정
    const threads = [thread, ...loadAiThreads()]; // ✅ 수정
    saveAiThreads(threads); // ✅ 수정
    setActiveAiThreadId(thread.id); // ✅ 수정
    chatMessages = []; // ✅ 수정
    upsertAiConversationThread(thread); // ✅ 수정
    if (shouldRender) renderMainContent(); // ✅ 수정
    return thread; // ✅ 수정
} // ✅ 수정

function ensureAiThread() { // ✅ 수정
    let threads = loadAiThreads(); // ✅ 수정
    let activeId = getActiveAiThreadId(); // ✅ 수정
    let activeThread = threads.find(thread => thread.id === activeId); // ✅ 수정
    if (!activeThread) { // ✅ 수정
        activeThread = createAiThread({ shouldRender: false }); // ✅ 수정
        threads = loadAiThreads(); // ✅ 수정
    } // ✅ 수정
    return activeThread; // ✅ 수정
} // ✅ 수정

function getAiThreadTitle(messages) { // ✅ 수정
    const firstUserMessage = messages.find(message => message.role === 'user')?.text || '새 대화'; // ✅ 수정
    return firstUserMessage.length > 24 ? `${firstUserMessage.slice(0, 24)}...` : firstUserMessage; // ✅ 수정
} // ✅ 수정

function persistActiveAiThread() { // ✅ 수정
    if (activeTab !== 'ai-assistant') return; // ✅ 수정
    const activeThread = ensureAiThread(); // ✅ 수정
    const threads = loadAiThreads(); // ✅ 수정
    const now = new Date().toISOString(); // ✅ 수정
    const updatedThreads = threads.map(thread => thread.id === activeThread.id ? { // ✅ 수정
        ...thread, // ✅ 수정
        title: getAiThreadTitle(chatMessages), // ✅ 수정
        updatedAt: now, // ✅ 수정
        messages: chatMessages.map(message => ({ // ✅ 수정
            role: message.role, // ✅ 수정
            text: message.text, // ✅ 수정
            timestamp: message.timestamp || now, // ✅ 수정
            tab: 'ai-assistant' // ✅ 수정
        })) // ✅ 수정
    } : thread).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)); // ✅ 수정
    saveAiThreads(updatedThreads); // ✅ 수정
    const syncedThread = updatedThreads.find(thread => thread.id === activeThread.id); // ✅ 수정
    if (syncedThread) upsertAiConversationThread(syncedThread); // ✅ 수정
} // ✅ 수정

function switchAiThread(threadId) { // ✅ 수정
    const thread = loadAiThreads().find(item => item.id === threadId); // ✅ 수정
    if (!thread) return; // ✅ 수정
    setActiveAiThreadId(threadId); // ✅ 수정
    chatMessages = (thread.messages || []).map(message => ({ role: message.role, text: message.text, timestamp: message.timestamp })); // ✅ 수정
    renderMainContent(); // ✅ 수정
    syncAiThreadsFromDb(); // ✅ 수정
} // ✅ 수정

function deleteAiThread(threadId) { // ✅ 수정
    if (!confirm('이 대화를 삭제하시겠습니까?')) return; // ✅ 수정
    const threads = loadAiThreads().filter(thread => thread.id !== threadId); // ✅ 수정
    saveAiThreads(threads); // ✅ 수정
    deleteAiConversationThreadFromDb(threadId); // ✅ 수정
    if (getActiveAiThreadId() === threadId) { // ✅ 수정
        if (threads[0]) { // ✅ 수정
            setActiveAiThreadId(threads[0].id); // ✅ 수정
            chatMessages = (threads[0].messages || []).map(message => ({ role: message.role, text: message.text, timestamp: message.timestamp })); // ✅ 수정
        } else { // ✅ 수정
            createAiThread({ shouldRender: false }); // ✅ 수정
        } // ✅ 수정
    } // ✅ 수정
    renderMainContent(); // ✅ 수정
} // ✅ 수정

async function sendMessage(text) {
    if (!text.trim()) return;
    const activeConversation = await ensureContextConversation(activeTab); // ✅ 수정
    const userMessage = { role: 'user', text, timestamp: new Date().toISOString() }; // ✅ 수정

    // Add user message
    chatMessages.push(userMessage);
    renderChatMessages();

    // Clear input
    const chatInputEl = document.getElementById('chat-input');
    if (chatInputEl) chatInputEl.value = '';

    // Add typing indicator
    const chatContainer = document.getElementById('chat-messages');
    const typingDiv = document.createElement('div');
    typingDiv.id = 'typing-indicator';
    typingDiv.className = 'flex justify-start';
    typingDiv.innerHTML = renderThinkingSteps(0); // ✅ 수정
    chatContainer.appendChild(typingDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;

    try {
        // 사용할 AI 클라이언트 결정 (OpenAI GPT 단일 경로)
        const chatClient = window.aiClient;

        if (!chatClient) {
            throw new Error('AI 클라이언트가 없습니다. API 키를 확인하세요.');
        }

        let response; // 응답 변수 선언

        // 🔍 파일명/문서 이름 질문인지 먼저 확인 (명확한 파일명 질문만)
        const isAskingForFileNames = /(파일.*이름|파일.*명|문서.*이름|문서.*명|출처|어떤.*파일|어떤.*문서|파일.*뭐|문서.*뭐)/.test(text)
            && !/언제|어디|어떻게|왜|몇|시간|장소|방법/.test(text); // 일반 질문 제외

        if (isAskingForFileNames && lastUsedDocuments.length > 0) {
            // 이전 답변에서 사용한 문서 목록 반환
            const fileList = lastUsedDocuments
                .map((doc, i) => `${i + 1}. ${doc.file_name}`)
                .join('\n');

            response = `방금 답변은 다음 문서를 참고했습니다:\n\n${fileList}`;

            document.getElementById('typing-indicator')?.remove();
            chatMessages.push({ role: 'ai', text: response, timestamp: new Date().toISOString() });
            renderChatMessages();
            saveChatMessages(userMessage, chatMessages[chatMessages.length - 1], activeConversation.id);
            return;
        }

        // 🎯 단순 인사/짧은 말: RAG·문서 맥락 없이 AI가 짧게만 답하도록
        const isSimpleGreeting = /^(ㅎㅇ|하이|안녕|hi|hello|헬로|반가|뭐해|뭐함|ㅂㅂ|바이|굿나잇|굿모닝|ㅎ2?ㅎ2?|ㅋㅋ|ㅎ\s*ㅇ)$/i.test(text.trim()) || text.trim().length <= 4;
        if (isSimpleGreeting) {
            updateThinkingStep(3); // ✅ 수정
            const history = chatMessages.slice(-6).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text }));
            try {
                response = await chatClient.chat(text, activeTab.toUpperCase(), history);
            } catch (e) {
                console.error('인사 응답 실패:', e);
                response = '안녕하세요! 😊 무엇을 도와드릴까요?';
            }
            document.getElementById('typing-indicator')?.remove();
            chatMessages.push({ role: 'ai', text: response, timestamp: new Date().toISOString() });
            renderChatMessages();
            saveChatMessages(userMessage, chatMessages[chatMessages.length - 1], activeConversation.id);
            return;
        }

        // ✅ 비용 최적화: "저장/수정"은 토큰 0, RAG 인덱싱은 "질문 시점"에 dirty만 최소 범위로 최신화
        // ⚠️ TODO: 회의록 RAG 인덱싱 기능은 추후 구현 예정
        // if (window.aiClient && activeTab === 'meeting') {
        //     try {
        //         await ensureRagIndexForMeetingYear(MEETING_SELECTED_YEAR);
        //     } catch (e) {
        //         console.warn('⚠️ 회의록 RAG 최신화 실패(무시):', e?.message || e);
        //     }
        // }

        // 🆕 예산 관련 질문 감지
        const isBudgetQuestion = /(예산|돈|지출|수입|얼마|썼|남았|잔액|회계|경비|비용|금액)/.test(text);
        let budgetInfo = '';

        if (isBudgetQuestion && window.supabaseClient) {
            updateThinkingStep(1); // ✅ 수정
            try {
                if (typeof window.buildBudgetContextForQuestion === 'function') { // ✅ 수정
                    budgetInfo = await window.buildBudgetContextForQuestion(text); // ✅ 수정
                    if (budgetInfo) console.log('💰 예산 DB 컨텍스트 로드 (RAG 엑셀과 별도)'); // ✅ 수정
                } // ✅ 수정
            } catch (budgetError) {
                console.warn('⚠️ 예산 정보 조회 실패:', budgetError);
            }
        }

        // RAG: 관련 문서 검색
        updateThinkingStep(2); // ✅ 수정
        const previousUserMessage = chatMessages.slice(0, -1).reverse().find(message => message.role === 'user'); // ✅ 수정
        const hasExplicitEventKeyword = /(졸업\s*작품|졸작|신입생|오티|OT|오리엔테이션|MT|엠티|총회|축제|대면식|체육대회)/i.test(text); // ✅ 수정
        const asksBroadEventList = /(전체|모두|목록|리스트|등록된|뭐\s*있|어떤\s*행사)/.test(text); // ✅ 수정
        const looksLikeEventFollowUp = /(식순|일정|시간|장소|준비|게임|인원|예산|담당|행사는|그거|그\s|어떻게|뭐였|몇\s*시)/.test(text); // ✅ 수정
        const isEventFollowUpQuestion = activeTab === 'events' && !selectedEventId && previousUserMessage && !hasExplicitEventKeyword && !asksBroadEventList && looksLikeEventFollowUp; // ✅ 수정
        const ragQuestion = isEventFollowUpQuestion ? `${previousUserMessage.text}\n${text}` : text; // ✅ 수정
        const ragResult = await searchRelevantDocuments(ragQuestion); // ✅ 수정
        const relevantDocs = ragResult?.docs || [];
        const ragMeta = ragResult?.meta || {};

        // 📝 사용된 문서 목록 저장 (다음 질문 컨텍스트용)
        if (relevantDocs.length > 0) {
            lastUsedDocuments = relevantDocs.map(doc => ({
                file_id: doc.file_id, // ✅ 수정
                file_name: doc.file_name,
                content: doc.content
            }));
            relevantDocs.forEach(doc => { CHAT_SOURCE_CACHE[doc.file_name] = doc.content; }); // ✅ 수정
        }

        // events 탭 + 행사 선택 상태에서는 "문서 근거 없이" 답변하지 않도록 강하게 제한
        const ragTargetEvent = ragMeta?.targetEvent || (selectedEventId ? (EVENTS.find(e => e.id === selectedEventId) || null) : null); // ✅ 수정

        // 💰 지출/예산 질문 → 예산 관리 DB 우선 (인박스 RAG 엑셀·문서와 별도)
        if (!response && isBudgetQuestion && budgetInfo) { // ✅ 수정
            console.log('💰 예산 DB 우선 답변 경로 (financial_transactions)'); // ✅ 수정
            const asksSpendOnly = /(얼마나?\s*(썼|썻|사용|지출)|얼마\s*(썼|썻|사용|지출)|지출\s*(얼마|금액)|쓴\s*돈|사용\s*금액)/.test(text); // ✅ 수정
            const recentHistory = chatMessages.slice(-10).map(m => ({ // ✅ 수정
                role: m.role === 'user' ? 'user' : 'assistant', // ✅ 수정
                content: m.text // ✅ 수정
            })); // ✅ 수정
            const docSupplement = !asksSpendOnly && relevantDocs.length > 0 // ✅ 수정
                ? relevantDocs.map((doc, i) => `[문서 ${i + 1}: ${doc.file_name}]\n${doc.content}`).join('\n\n---\n\n') // ✅ 수정
                : ''; // ✅ 수정
            const budgetPrompt = `# 역할
당신은 학생회 AI 비서입니다. **지출·수입·예산 질문**이므로 아래 **예산 DB 데이터**를 최우선 근거로 답변하세요.

${budgetInfo}

${docSupplement ? `# 참고 문서 (보조 — 금액은 DB가 우선)\n${docSupplement}\n` : ''}
# 대화 이력
${recentHistory.map(h => `${h.role === 'user' ? '👤' : '🤖'}: ${h.content}`).join('\n')}

# 답변 규칙
1. **금액·지출·수입은 예산 DB 데이터만** 사용 (인박스 엑셀·회의록에 적힌 금액보다 DB 우선)
2. DB에 해당 행사 거래가 없으면 "예산 DB에 기록이 없습니다"라고 명확히 말할 것
3. 문서는 DB를 보완할 때만 참고
4. 답변 끝에 "💰 출처: 예산 관리 DB" 표시
5. 사용자가 묻지 않은 재무 지표는 덧붙이지 말 것

${asksSpendOnly ? CHAT_BUDGET_SPEND_STYLE_GUIDE : CHAT_ANSWER_STYLE_GUIDE}

# 현재 질문
👤 ${text}

답변:`; // ✅ 수정
            try { // ✅ 수정
                updateThinkingStep(3); // ✅ 수정
                response = await chatClient.chat(budgetPrompt, activeTab.toUpperCase(), []); // ✅ 수정
            } catch (apiError) { // ✅ 수정
                console.error('❌ 예산 DB 기반 AI 호출 실패:', apiError); // ✅ 수정
            } // ✅ 수정
        } // ✅ 수정

        if (activeTab === 'events' && (selectedEventId || ragTargetEvent) && !isBudgetQuestion) { // ✅ 수정
            if (relevantDocs.length > 0) {
                EVENT_RAG_CACHE[ragTargetEvent?.id || selectedEventId] = { docs: relevantDocs, ts: Date.now() }; // ✅ 수정
            }

            const cached = EVENT_RAG_CACHE[ragTargetEvent?.id || selectedEventId]; // ✅ 수정
            const hasCached = (cached?.docs?.length || 0) > 0;
            const searchFailed = !!ragMeta?.error;

            if (relevantDocs.length > 0 || (relevantDocs.length === 0 && hasCached)) { // ✅ 수정
                if (relevantDocs.length === 0) console.warn('⚠️ RAG 이번 검색 결과 없음 → 직전 문서 컨텍스트로 후속 질문 처리'); // ✅ 수정
                const eventDocs = relevantDocs.length > 0 ? relevantDocs : cached.docs; // ✅ 수정

                // 캐시된 문서 사용
                lastUsedDocuments = eventDocs.map(doc => ({ // ✅ 수정
                    file_id: doc.file_id, // ✅ 수정
                    file_name: doc.file_name,
                    content: doc.content
                }));
                eventDocs.forEach(doc => { CHAT_SOURCE_CACHE[doc.file_name] = doc.content; }); // ✅ 수정

                const fileNames = eventDocs.map(doc => doc.file_name).join(', '); // ✅ 수정
                const context = eventDocs // ✅ 수정
                    .map((doc, i) => `[문서 ${i + 1}: ${doc.file_name}]\n${doc.content}`)
                    .join('\n\n---\n\n');

                const recentHistory = chatMessages.slice(-10).map(m => ({
                    role: m.role === 'user' ? 'user' : 'assistant',
                    content: m.text
                }));

                const prompt = `# 역할
당신은 **행사 전문 AI 비서**입니다. 대상 행사 "${ragTargetEvent?.name || ragTargetEvent?.title || '선택된 행사'}"의 문서만을 기반으로 답변합니다.

# 행사 문서
${context}

# 대화 이력
아래 대화 이력은 후속 질문의 지시대상과 맥락을 해석하기 위한 용도입니다. 사실 근거는 반드시 위 행사 문서에서만 가져오세요.
${recentHistory.map(h => `${h.role === 'user' ? '👤' : '🤖'}: ${h.content}`).join('\n')}

# 현재 질문
👤 ${text}

# 답변 규칙
1. ✅ **문서 기반만**: 위 문서 내용만 사용
2. ❌ **범위 이탈 금지**: 대상 행사와 무관한 행사(예: 신입생 OT, MT, 총회 등)의 내용은 답변에 포함하지 말 것
3. 🔄 **후속 질문**: 이전 맥락 유지하며 문서에서 관련 부분 찾아 답변
4. 📍 **세부 사항 조건부 제시**: 시간, 장소, 준비물, 담당자 등은 문서에 있을 때만 적기
5. 📄 **출처 표시**: 답변 끝에 실제로 확인한 문서만 "📄 참고: ${fileNames}" 형태로 표시
6. 🏷️ **불확실성 표시**: 대상 행사 문서에 없으면 "문서에서 확인되지 않습니다"라고 답변
7. 🔎 **답변 전 자체 점검**: 대상 행사명이 아닌 다른 행사명이 답변에 들어갔다면 삭제하고, 문서에 없는 보충 설명도 제거

${CHAT_ANSWER_STYLE_GUIDE}

이제 답변하세요:`;

                try {
                    updateThinkingStep(3); // ✅ 수정
                    response = await chatClient.chat(prompt, activeTab.toUpperCase(), []);
                } catch (apiError) {
                    console.error('❌ AI API 호출 실패:', apiError);

                    // API 실패 시 문서 내용 직접 표시
                    response = `📄 관련 문서를 찾았습니다:\n\n`;

                    eventDocs.slice(0, 3).forEach((doc, i) => { // ✅ 수정
                        response += `**${i + 1}. ${doc.file_name}**\n${doc.content.substring(0, 400)}\n\n`;
                    });

                    response += `📄 출처: ${fileNames}`;
                }
            } else if (relevantDocs.length === 0 && searchFailed) {
                response = `지금 문서 검색(RAG) 연결이 불안정해서 자료 기반 답변을 못 했어요.\n\n- 해결: 잠시 후 다시 시도하거나 새로고침(Cmd+Shift+R) 후 다시 질문해 주세요.\n- 팁: 같은 행사(OT)에서 이어서 질문이면, 직전 답변이 나온 뒤 바로 후속 질문하면 더 잘 이어집니다.`;
            } else if (relevantDocs.length === 0 && ragMeta?.filtered) {
                if (ragMeta.eventFileCount === 0) {
                    response = `${ragTargetEvent?.name || '선택한 행사'}에는 아직 업로드된 파일이 없어요.\n\n- 해결: 파일을 업로드한 뒤 다시 질문해 주세요.`; // ✅ 수정
                } else {
                    response = `${ragTargetEvent?.name || '선택한 행사'} 자료에서 관련 내용을 찾지 못했어요.\n\n- 행사 파일 수: ${ragMeta.eventFileCount}개\n- 가능 원인: 문서에 해당 내용이 없거나, 표현이 달라 검색이 안 됐을 수 있어요.\n- 해결: "타임테이블 유의사항", "준비물", "집합 장소", "시간표"처럼 키워드를 더 구체적으로 해서 질문해 주세요.`; // ✅ 수정
                }
            }
        }

        if (!response && relevantDocs.length > 0) {
            console.log(`📚 ${relevantDocs.length}개 관련 문서 찾음`);

            // 파일명 목록
            const fileNames = relevantDocs.map(doc => doc.file_name).join(', ');

            const context = relevantDocs
                .map((doc, i) => `[문서 ${i + 1}: ${doc.file_name}]\n${doc.content}`)
                .join('\n\n---\n\n');

            // 대화 히스토리 포함 (최근 5턴)
            const recentHistory = chatMessages.slice(-10).map(m => ({
                role: m.role === 'user' ? 'user' : 'assistant',
                content: m.text
            }));

            // 🆕 추가 컨텍스트: DB 정보
            let dbContext = '';

            if (activeTab === 'events' && window.EVENTS && window.EVENTS.length > 0) {
                const eventsList = window.EVENTS
                    .filter(e => e.org_id === getCurrentOrgId())
                    .slice(0, 20)
                    .map(e => `- ${e.name || e.title} (${e.start_date || '날짜 미정'})`)
                    .join('\n');
                if (eventsList) dbContext += `\n\n# 📌 등록된 행사\n${eventsList}`;
            } else if (activeTab === 'calendar' && window.EVENTS && window.EVENTS.length > 0) {
                const calendarEvents = window.EVENTS
                    .filter(e => e.org_id === getCurrentOrgId() && e.start_date)
                    .sort((a, b) => new Date(a.start_date) - new Date(b.start_date))
                    .slice(0, 30)
                    .map(e => `- ${e.start_date}: ${e.name || e.title}`)
                    .join('\n');
                if (calendarEvents) dbContext += `\n\n# 📅 학사일정\n${calendarEvents}`;
            }

            const hasDBInfo = dbContext.trim().length > 0;

            const prompt = `# 역할
당신은 **총학생회 AI 비서 "Asso AI"**입니다.

# 📄 업로드된 문서
${context}

${hasDBInfo ? `# 📊 시스템 등록 정보 (실시간 DB)
${dbContext}` : ''}

${budgetInfo ? budgetInfo : ''}

# 대화 이력
${recentHistory.map(h => `${h.role === 'user' ? '👤' : '🤖'}: ${h.content}`).join('\n')}

# 🎯 답변 방식 (중요!)
1. **문서와 DB 정보를 모두 활용**
   - 문서: 상세한 내용, 회의록, 명단 등
   - DB: 전체 행사 목록, 일정 현황, 통계 등
   
2. **질문 유형별 우선순위**
   - "행사 목록", "일정 전체", "뭐있어?" → DB 정보 우선 + 문서 보충
   - "상세 내용", "누가", "어떻게" → 문서 우선 + DB 보충
   
3. **통합 답변 제공**
   - 예: "DB에 35개 행사 등록, 그중 문서로 상세 정보 있는 건 3개"
   
4. **출처 명시**
   - DB 정보 사용: "시스템 등록 정보" 표시
   - 문서 사용: "📄 출처: ${fileNames}"
   - 예산 정보 사용: "재무 시스템 데이터"

5. **환각 방지**
   - 파일명이나 제목만으로 문서 본문을 추정하지 말 것
   - 현재 질문의 대상 행사와 무관한 문서는 참고하지 말고 답변에서 제외할 것
   - 후속 질문은 직전 답변의 주제를 유지하되, 주제가 바뀌지 않았으면 다른 행사 사례를 덧붙이지 말 것
   - 대화 이력은 질문 맥락 파악용으로만 사용하고, 사실 근거로 삼지 말 것
   - 답변 전 대상 질문과 무관한 행사명/일정/식순이 섞였는지 자체 점검하고 제거할 것
   - 문서/DB에 없는 세부사항은 만들지 말 것
   - 불확실하면 "확인되지 않습니다" 또는 "추정입니다"라고 표시할 것

${CHAT_ANSWER_STYLE_GUIDE}

# 현재 질문
👤 ${text}

답변:`;

            try {
                updateThinkingStep(3); // ✅ 수정
                response = await chatClient.chat(prompt, activeTab.toUpperCase(), []);
            } catch (apiError) {
                console.error('❌ AI API 호출 실패:', apiError);

                // API 실패 시 문서 내용 직접 표시
                response = `📄 관련 문서를 찾았습니다:\n\n`;

                relevantDocs.slice(0, 3).forEach((doc, i) => {
                    response += `**${i + 1}. ${doc.file_name}**\n${doc.content.substring(0, 600)}\n\n`;
                });

                response += `📄 출처: ${fileNames}`;
            }
        } else if (!response) {
            // 📊 문서가 없어도 DB 정보를 활용한 답변 제공
            const history = chatMessages.slice(-10).map(m => ({
                role: m.role === 'user' ? 'user' : 'assistant',
                content: m.text
            }));

            // 🆕 현재 탭에 따라 DB 정보 추가
            let dbContext = '';

            // 🏛️ 조직 정보 (항상 포함)
            if (window.CURRENT_ORG) {
                const org = window.CURRENT_ORG;
                dbContext += `\n\n# 🏛️ 현재 조직 정보\n`;
                dbContext += `- 조직명: ${org.org_name}\n`;
                dbContext += `- 학교: ${org.school_name}\n`;
                if (org.term_number) dbContext += `- 기수: ${org.term_number}대\n`;
                if (org.start_date && org.end_date) {
                    dbContext += `- 임기: ${org.start_date} ~ ${org.end_date}\n`;
                } else if (org.start_date) {
                    dbContext += `- 임기 시작: ${org.start_date}\n`;
                }
                if (window.MY_ROLE) {
                    const roleText = window.MY_ROLE === 'OWNER' ? '조직장' :
                        window.MY_ROLE === 'ADMIN' ? '관리자' : '멤버';
                    dbContext += `- 내 역할: ${roleText}\n`;
                }
            }

            if (activeTab === 'events' && window.EVENTS && window.EVENTS.length > 0) {
                // 행사 정보 제공
                const eventsList = window.EVENTS
                    .filter(e => e.org_id === getCurrentOrgId())
                    .slice(0, 20) // 최대 20개
                    .map(e => `- ${e.name || e.title} (${e.start_date || '날짜 미정'}, 상태: ${e.status || '준비중'}, 파일: ${e.file_count || 0}개)`)
                    .join('\n');

                if (eventsList) {
                    dbContext += `\n\n# 📌 조직 내 등록된 행사 목록\n${eventsList}`;
                }
            } else if (activeTab === 'calendar' && window.EVENTS && window.EVENTS.length > 0) {
                // 학사일정 정보 제공
                const calendarEvents = window.EVENTS
                    .filter(e => e.org_id === getCurrentOrgId() && e.start_date)
                    .sort((a, b) => new Date(a.start_date) - new Date(b.start_date))
                    .slice(0, 30) // 최대 30개
                    .map(e => `- ${e.start_date}: ${e.name || e.title}`)
                    .join('\n');

                if (calendarEvents) {
                    dbContext += `\n\n# 📅 등록된 학사일정 및 행사\n${calendarEvents}`;
                }
            } else if (activeTab === 'inbox' && window.MOCK_FILES && window.MOCK_FILES.length > 0) {
                // 업로드된 파일 목록 제공
                const filesList = window.MOCK_FILES
                    .filter(f => f.org_id === getCurrentOrgId())
                    .slice(0, 30)
                    .map(f => `- ${f.original_name} (${f.inbox_tag || '미분류'}, 크기: ${Math.round(f.size / 1024)}KB)`)
                    .join('\n');

                if (filesList) {
                    dbContext += `\n\n# 📁 업로드된 파일 목록\n${filesList}`;
                }
            } else if (activeTab === 'budget' && typeof window.buildBudgetContextForQuestion === 'function') { // ✅ 수정
                const budgetContext = await window.buildBudgetContextForQuestion(text); // ✅ 수정
                if (budgetContext) dbContext += budgetContext; // ✅ 수정
            }

            // 🆕 더 유연한 시스템 프롬프트
            const hasDBInfo = dbContext.trim().length > 0;

            const enhancedPrompt = `# 역할
당신은 **총학생회 AI 비서 "Asso AI"**입니다. 실제 GPT처럼 유연하고 지능적으로 답변하세요.

# 📊 시스템 정보 (실시간 DB)
${dbContext || '(등록된 정보 없음)'}

${budgetInfo ? budgetInfo : ''}

# 대화 이력
${history.map(h => `${h.role === 'user' ? '👤' : '🤖'}: ${h.content}`).join('\n')}

# 🎯 답변 방식
${hasDBInfo ?
                    `✅ **DB에 실제 데이터가 있습니다**

**질문 유형별 답변 방법:**
- "행사/일정 목록" 질문 → 먼저 핵심 개수와 카테고리를 요약하고, 필요할 때만 주요 항목을 나열
- "예산/재무" 질문 → 💰 재무 현황 우선 제공 + 거래 내역
- "상세 정보" 질문 → DB 개요 + 추가 설명

**답변 형식:**
1. 먼저 1문장으로 결론을 말하기
2. 사용자가 바로 볼 수 있게 3~5개 bullet로 요약하기
3. "시스템에 등록된 ~" 으로 출처 표시
4. 확인되지 않은 세부사항은 만들지 말고, 모르면 모른다고 답변
5. 추정이 섞이면 "추정입니다"라고 표시

${CHAT_ANSWER_STYLE_GUIDE}` :
                    `⚠️ **DB 정보 없음**
- 조직 내부 사실처럼 단정하지 말 것
- 일반 가이드가 가능할 때만 "일반적으로는"이라고 표시해서 설명
- 현재 시스템에 등록된 정보가 없다는 점을 먼저 알릴 것
- 파일명이나 탭 이름만 보고 세부사항을 지어내지 말 것

${CHAT_ANSWER_STYLE_GUIDE}`}

# 현재 질문
👤 ${text}

답변:`;

            updateThinkingStep(3); // ✅ 수정
            response = await chatClient.chat(enhancedPrompt, activeTab.toUpperCase(), []);
        }

        if (relevantDocs.length > 0 && response && !isBudgetQuestion && !/(📄\s*(출처|참고)\s*:)/.test(response)) { // ✅ 수정
            const sourceDocs = ragTargetEvent?.id // ✅ 수정
                ? relevantDocs.filter(doc => !doc.event_id || doc.event_id === ragTargetEvent.id) // ✅ 수정
                : relevantDocs.filter(doc => (doc.similarity ?? 1) >= 0.1); // ✅ 수정
            const fileNames = sourceDocs.map(doc => doc.file_name).filter(Boolean).join(', '); // ✅ 수정
            if (fileNames) response = `${response.trim()}\n\n📄 출처: ${fileNames}`; // ✅ 수정
        } // ✅ 수정

        document.getElementById('typing-indicator')?.remove();
        chatMessages.push({ role: 'ai', text: response, timestamp: new Date().toISOString() });
        renderChatMessages();

        // 채팅 기록 저장 (로컬스토리지 + Supabase 시도)
        saveChatMessages(userMessage, chatMessages[chatMessages.length - 1], activeConversation.id);

    } catch (error) {
        console.error('AI 응답 실패:', error);
        document.getElementById('typing-indicator')?.remove();

        const response = "AI 응답을 가져오지 못했습니다. 잠시 후 다시 시도해주세요."; // ✅ 수정
        chatMessages.push({ role: 'ai', text: response, timestamp: new Date().toISOString() });
        renderChatMessages();
        saveChatMessages(userMessage, chatMessages[chatMessages.length - 1], activeConversation.id);
    }
}

/**
 * 채팅 메시지 저장 (로컬스토리지 + DB 시도)
 */
async function saveChatMessages(userMessage, aiMessage, conversationId) {
    if (activeTab === 'ai-assistant') { // ✅ 수정
        persistActiveAiThread(); // ✅ 수정
    } else if (conversationId) { // ✅ 수정
        upsertContextConversation({ // ✅ 수정
            id: conversationId, // ✅ 수정
            title: userMessage.text.length > 24 ? `${userMessage.text.slice(0, 24)}...` : userMessage.text, // ✅ 수정
            tab: activeTab, // ✅ 수정
            updatedAt: aiMessage.timestamp || userMessage.timestamp || new Date().toISOString() // ✅ 수정
        }); // ✅ 수정
    } // ✅ 수정

    // 1. 로컬스토리지에 저장 (항상 성공)
    try {
        const savedChats = JSON.parse(localStorage.getItem('chat_history') || '[]');
        savedChats.push(
            {
                role: userMessage.role,
                text: userMessage.text,
                timestamp: userMessage.timestamp || new Date().toISOString(),
                tab: activeTab
            },
            {
                role: aiMessage.role,
                text: aiMessage.text,
                timestamp: aiMessage.timestamp || new Date().toISOString(),
                tab: activeTab
            }
        );

        // 최근 100개만 유지
        if (savedChats.length > 100) {
            savedChats.splice(0, savedChats.length - 100);
        }

        localStorage.setItem('chat_history', JSON.stringify(savedChats));
    } catch (e) {
        console.warn('로컬 저장 실패:', e);
    }

    // 2. Supabase에도 저장 시도 (선택적)
    if (!CHAT_SAVE_DISABLED && conversationId) {
        try {
            await insertChatMessageRecord(userMessage, conversationId);
            await insertChatMessageRecord(aiMessage, conversationId);
        } catch (e) {
            if (e?.message?.includes('policy') || e?.code === '42501') {
                CHAT_SAVE_DISABLED = true;
            }
        }
    }
}

/**
 * 저장된 채팅 기록 불러오기
 */
async function loadChatHistory() {
    try {
        if (activeTab === 'ai-assistant') { // ✅ 수정
            const thread = ensureAiThread(); // ✅ 수정
            chatMessages = (thread.messages || []).map(message => ({ role: message.role, text: message.text, timestamp: message.timestamp })); // ✅ 수정
            renderChatMessages(); // ✅ 수정
            const scopeId = getAiThreadScopeId(); // ✅ 수정
            syncAiThreadsFromDb({ render: AI_THREADS_DB_READY_SCOPE !== scopeId }); // ✅ 수정
            return; // ✅ 수정
        } // ✅ 수정

        const saved = JSON.parse(localStorage.getItem('chat_history') || '[]');

        // 현재 탭의 최근 대화만 복원 (최대 10개)
        const tabChats = saved
            .filter(msg => !msg.tab || msg.tab === activeTab)
            .slice(-20); // 최근 20개 (user+ai 쌍이므로 10쌍)

        if (tabChats.length > 0) {
            // 🔥 첫 번째 AI 인사 메시지는 유지 (사용자 이름 포함)
            const firstMessage = chatMessages[0];

            chatMessages = [
                ...(firstMessage ? [firstMessage] : []), // ✅ 수정
                ...tabChats.map(msg => ({ role: msg.role, text: msg.text }))
            ];
            renderChatMessages();
        }
    } catch (e) {
        console.warn('채팅 기록 복원 실패:', e);
    }
}

/**
 * 채팅 기록 삭제
 */
window.clearChatHistory = function () {
    if (!confirm('모든 대화 기록을 삭제하시겠습니까?\n\n이 작업은 되돌릴 수 없습니다.')) {
        return;
    }

    try {
        if (activeTab === 'ai-assistant') { // ✅ 수정
            const activeThread = ensureAiThread(); // ✅ 수정
            const threads = loadAiThreads().map(thread => thread.id === activeThread.id ? { // ✅ 수정
                ...thread, // ✅ 수정
                title: '새 대화', // ✅ 수정
                updatedAt: new Date().toISOString(), // ✅ 수정
                messages: [] // ✅ 수정
            } : thread); // ✅ 수정
            saveAiThreads(threads); // ✅ 수정
            chatMessages = []; // ✅ 수정
            clearAiConversationMessagesInDb(activeThread.id); // ✅ 수정
            renderMainContent(); // ✅ 수정
            return; // ✅ 수정
        } // ✅ 수정

        // 로컬 스토리지 초기화
        localStorage.removeItem('chat_history');

        // 현재 메모리의 채팅 메시지 초기화
        chatMessages = []; // ✅ 수정

        // 마지막 사용 문서 목록도 초기화
        if (typeof lastUsedDocuments !== 'undefined') {
            lastUsedDocuments = [];
        }

        // UI 업데이트
        renderChatMessages();

        console.log('🗑️ 채팅 기록이 삭제되었습니다');

        // 성공 메시지
        setTimeout(() => {
            chatMessages.push({
                role: 'ai',
                text: '대화 기록이 초기화되었습니다. 새로운 대화를 시작하세요! ✨'
            });
            renderChatMessages();
        }, 100);

    } catch (e) {
        console.error('채팅 기록 삭제 실패:', e);
        alert('채팅 기록 삭제에 실패했습니다: ' + e.message);
    }
}
