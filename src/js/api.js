// ==================== API FUNCTIONS (Supabase, OpenAI GPT) ====================

// 🔥 Lazy-loaded 라이브러리 캐시
let _pdfjsLib = null;
let _mammoth = null;
let _XLSX = null;

/**
 * PDF.js Lazy Load
 */
async function getPdfLib() {
    if (_pdfjsLib) return _pdfjsLib;
    if (window.loadPdfJs) {
        _pdfjsLib = await window.loadPdfJs();
        return _pdfjsLib;
    }
    // Fallback: 전역 pdfjsLib 사용 (CDN이 이미 로드된 경우)
    if (typeof pdfjsLib !== 'undefined') {
        _pdfjsLib = pdfjsLib;
        return _pdfjsLib;
    }
    throw new Error('PDF.js를 로드할 수 없습니다');
}

/**
 * Mammoth Lazy Load
 */
async function getMammoth() {
    if (_mammoth) return _mammoth;
    if (window.loadMammoth) {
        const lib = await window.loadMammoth();
        _mammoth = lib.default || lib;
        return _mammoth;
    }
    // Fallback: 전역 mammoth 사용
    if (typeof mammoth !== 'undefined') {
        _mammoth = mammoth;
        return _mammoth;
    }
    throw new Error('Mammoth를 로드할 수 없습니다');
}

/**
 * XLSX Lazy Load
 */
async function getXLSX() {
    if (_XLSX) return _XLSX;
    if (window.loadXLSX) {
        const lib = await window.loadXLSX();
        _XLSX = lib.default || lib;
        return _XLSX;
    }
    // Fallback: 전역 XLSX 사용
    if (typeof XLSX !== 'undefined') {
        _XLSX = XLSX;
        return _XLSX;
    }
    throw new Error('XLSX를 로드할 수 없습니다');
}

/**
 * DB에서 행사 목록과 파일 개수 집계를 병렬로 실행
 */
async function loadEvents() {
    try {
        const currentOrgId = getCurrentOrgId(); // ✅ 수정
        if (!currentOrgId) { // ✅ 수정
            EVENTS = []; // ✅ 수정
            return; // ✅ 수정
        } // ✅ 수정
        // 🔥 응급처치: select('*') 제거 + limit 30 강제
        const { data: events, error } = await supabaseClient
            .from('events')
            .select('id, org_id, name, event_type, start_date, end_date, year, description, status')
            .eq('org_id', currentOrgId)  // 🔒 동적 조직 ID // ✅ 수정
            .order('year', { ascending: false })
            .order('start_date', { ascending: true })
            .limit(30);

        if (error) throw error;
        
        EVENTS = events || [];
        
        // 🔥 N+1 쿼리 완전 제거 (파일 개수 조회 금지)
        // loadEventFileCountsInBackground(); // ← 제거됨
        
        console.log(`✅ ${EVENTS.length}개 행사 불러옴 (파일 개수 표시 비활성화)`);
    } catch (error) {
        console.error('❌ 행사 불러오기 실패:', error);
    }
}

// 🔥 [제거됨] loadEventFileCountsInBackground()
// → events.file_count 컬럼 + DB 트리거로 대체 (N+1 쿼리 제거)

/**
 * 새 행사를 DB에 생성
 */
async function createEvent(eventData) {
    try {
        const currentOrgId = getCurrentOrgId(); // ✅ 수정
        if (!currentOrgId) throw new Error('현재 조직을 찾을 수 없습니다'); // ✅ 수정
        const { data, error } = await supabaseClient
            .from('events')
            .insert({
                org_id: currentOrgId, // ✅ 수정
                name: eventData.name,
                event_type: eventData.event_type,
                start_date: eventData.start_date,
                end_date: eventData.end_date,
                year: eventData.year
            })
            .select()
            .single();
        
        if (error) throw error;
        
        console.log(`✅ 새 행사 생성: ${eventData.name}`);
        return data;
    } catch (error) {
        console.error('❌ 행사 생성 실패:', error);
        if (error.message?.includes('row-level security') || error.code === '42501') { // ✅ 수정
            throw new Error('현재 조직의 행사 생성 권한을 확인하지 못했습니다. Supabase에서 sql/fix-events-insert-rls.sql 정책을 적용해주세요.'); // ✅ 수정
        } // ✅ 수정
        throw error;
    }
}

/**
 * DB에서 파일 + 분석 결과 함께 가져오기
 */
async function loadFilesFromDB(limit = 20, offset = 0) {
    try {
        const currentOrgId = getCurrentOrgId(); // ✅ 수정
        if (!currentOrgId) { // ✅ 수정
            if (offset === 0) MOCK_FILES = []; // ✅ 수정
            return 0; // ✅ 수정
        } // ✅ 수정
        console.log(`📂 파일 목록 불러오는 중... (offset: ${offset}, limit: ${limit})`);
        const startTime = Date.now();
        
        // 필요한 컬럼만 선택하여 속도 개선
        const { data: files, error } = await supabaseClient
            .from('files')
            .select('id, org_id, original_name, file_kind, inbox_tag, status, size_bytes, created_at, event_id') // ✅ 수정
            .eq('org_id', currentOrgId)  // 🔒 동적 조직 ID // ✅ 수정
            .order('created_at', { ascending: false })
            .range(offset, offset + limit - 1);
        
        const loadTime = Date.now() - startTime;
        console.log(`✅ 파일 목록 불러옴: ${files?.length || 0}개 (${loadTime}ms)`);
        
        if (error) {
            console.warn('⚠️ 파일 목록 불러오기 실패:', error.message);
            return;
        }
        
        if (files && files.length > 0) {
            const newFiles = files.map(file => {
                const fileDate = new Date(file.created_at);
                const now = new Date();
                const diffMinutes = Math.floor((now - fileDate) / 1000 / 60);
                
                let dateStr = '방금';
                if (diffMinutes > 60 * 24) {
                    dateStr = fileDate.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' });
                } else if (diffMinutes > 60) {
                    dateStr = `${Math.floor(diffMinutes / 60)}시간 전`;
                } else if (diffMinutes > 1) {
                    dateStr = `${diffMinutes}분 전`;
                }
                
                const summary = `파일 크기: ${(file.size_bytes / 1024).toFixed(1)} KB`;
                
                const tagMap = {
                    'MEETING': '회의록 후보',
                    'BUDGET': '예산·영수증',
                    'DOCUMENT': '공문 후보',
                    'PROJECT': '프로젝트',
                    'OTHER': '기타'
                };
                const tag = tagMap[file.inbox_tag] || file.inbox_tag || '분류 중...';
                
                const status = file.status === 'FAILED'
                    ? 'failed'
                    : file.status === 'ANALYZED'
                        ? 'analyzed'
                        : 'processing';
                
                return {
                    id: file.id,
                    name: file.original_name,
                    type: file.file_kind.toLowerCase(),
                    tag: tag,
                    status,
                    summary: summary,
                    date: dateStr,
                    created_at: file.created_at, // ✅ 수정
                    inbox_tag: file.inbox_tag, // ✅ 수정
                    org_id: file.org_id, // ✅ 수정
                    event_id: file.event_id
                };
            });
            
            // offset이 0이면 교체, 아니면 추가
            if (offset === 0) {
                MOCK_FILES = newFiles;
            } else {
                MOCK_FILES = MOCK_FILES.concat(newFiles);
            }
        }
        
        return files?.length || 0;
    } catch (err) {
        console.error('❌ 파일 목록 불러오기 오류:', err);
        return 0;
    }
}

/**
 * 더 많은 파일 로드
 */
window.loadMoreFiles = async function() {
    const currentCount = MOCK_FILES.length;
    let loadedCount = 0;
    
    // loadFilesWithCache가 정의되어 있으면 사용, 없으면 기존 함수 사용
    if (typeof loadFilesWithCache === 'function') {
        loadedCount = await loadFilesWithCache(20, currentCount);
    } else {
        loadedCount = await loadFilesFromDB(20, currentCount);
        if (loadedCount > 0) {
            renderMainContent();
        }
    }
    
    if (loadedCount === 0) {
        console.log('✅ 모든 파일을 불러왔습니다');
    }
    
    return loadedCount;
}

// ==================== MEMBERSHIP API FACADE ==================== // ✅ 수정
// 화면 렌더러가 Supabase 세부 쿼리나 organization.js 구현에 직접 묶이지 않도록 얇은 API 표면을 둡니다. // ✅ 수정
const MembershipApi = { // ✅ 수정
    async listApprovedMembers(orgId) { // ✅ 수정
        return getAllMembers(orgId); // ✅ 수정
    }, // ✅ 수정
 // ✅ 수정
    async listPendingApplications(orgId) { // ✅ 수정
        return getPendingApplications(orgId); // ✅ 수정
    }, // ✅ 수정
 // ✅ 수정
    async approve(membershipId) { // ✅ 수정
        return approveMembership(membershipId); // ✅ 수정
    }, // ✅ 수정
 // ✅ 수정
    async reject(membershipId) { // ✅ 수정
        return rejectMembership(membershipId); // ✅ 수정
    }, // ✅ 수정
 // ✅ 수정
    async changeRole(membershipId, newRole) { // ✅ 수정
        return changeMemberRole(membershipId, newRole); // ✅ 수정
    }, // ✅ 수정
 // ✅ 수정
    async remove(membershipId) { // ✅ 수정
        return removeMember(membershipId); // ✅ 수정
    }, // ✅ 수정
 // ✅ 수정
    async getCurrentUserMembership(orgId) { // ✅ 수정
        if (!window.supabaseClient) { // ✅ 수정
            throw new Error('Supabase 클라이언트가 초기화되지 않았습니다'); // ✅ 수정
        } // ✅ 수정
 // ✅ 수정
        const { data: { session } } = await window.supabaseClient.auth.getSession(); // ✅ 수정
        if (!session?.user) { // ✅ 수정
            throw new Error('로그인이 필요합니다'); // ✅ 수정
        } // ✅ 수정
 // ✅ 수정
        const { data, error } = await window.supabaseClient // ✅ 수정
            .from('org_memberships') // ✅ 수정
            .select('id, role, status, org_id, user_id') // ✅ 수정
            .eq('user_id', session.user.id) // ✅ 수정
            .eq('org_id', orgId) // ✅ 수정
            .single(); // ✅ 수정
 // ✅ 수정
        if (error) throw error; // ✅ 수정
        return data; // ✅ 수정
    } // ✅ 수정
}; // ✅ 수정
 // ✅ 수정
if (typeof window !== 'undefined') { // ✅ 수정
    window.MembershipApi = MembershipApi; // ✅ 수정
} // ✅ 수정

/**
 * 관련 문서 검색 (RAG) - 키워드 기반
 */
async function searchRelevantDocuments(question) {
    try {
        if (!supabaseClient) return null;
        const currentOrgId = getCurrentOrgId(); // ✅ 수정
        if (!currentOrgId) { // ✅ 수정
            return { docs: [], meta: { error: '현재 조직을 찾을 수 없습니다' } }; // ✅ 수정
        } // ✅ 수정
        
        console.log(`🔍 문서 검색 중: "${question}"`);
        
        // 🆕 1. 질문에서 파일명 추출 시도 (확장자 포함)
        const fileNamePattern = /([a-zA-Z0-9가-힣_\-\s]+\.(pdf|docx|pptx|xlsx|hwp|txt|hwpx))/gi;
        const fileNameMatches = question.match(fileNamePattern);
        
        if (fileNameMatches && fileNameMatches.length > 0) {
            const targetFileName = fileNameMatches[0].trim();
            console.log(`📄 파일명 발견: "${targetFileName}" - 직접 검색 시도`);
            
            // 파일명으로 직접 검색
            const { data: targetFile, error: fileError } = await supabaseClient
                .from('files')
                .select('id, original_name')
                .eq('org_id', currentOrgId) // ✅ 수정
                .ilike('original_name', `%${targetFileName}%`)
                .limit(1)
                .single();
            
            if (!fileError && targetFile) {
                console.log(`✅ 파일 찾음: ${targetFile.original_name} (ID: ${targetFile.id})`);
                
                // 해당 파일의 모든 청크 가져오기
                const { data: chunks, error: chunkError } = await supabaseClient
                    .from('file_chunks')
                    .select(`
                        content,
                        chunk_index,
                        file_id,
                        files!inner(
                            id,
                            original_name,
                            event_id,
                            inbox_tag
                        )
                    `)
                    .eq('file_id', targetFile.id)
                    .eq('org_id', currentOrgId) // ✅ 수정
                    .order('chunk_index', { ascending: true });
                
                if (!chunkError && chunks && chunks.length > 0) {
                    console.log(`✅ ${chunks.length}개 청크 발견 (파일명 직접 검색)`);
                    
                    // 모든 청크를 하나의 문서로 결합
                    const combinedContent = chunks.map(c => c.content).join('\n\n');
                    
                    return {
                        docs: [{
                            file_id: targetFile.id, // ✅ 수정
                            content: combinedContent,
                            file_name: targetFile.original_name,
                            score: 100 // 직접 검색은 최고 점수
                        }],
                        meta: { method: 'filename_direct', chunks: chunks.length }
                    };
                }
            } else {
                console.log(`⚠️ 파일명으로 검색 실패, 키워드 검색으로 전환`);
            }
        }
        
        // 🔄 2. 파일명이 없거나 파일을 못 찾은 경우 → 기존 키워드 검색
        const keywords = extractKeywords(question);
        console.log(`📌 키워드: ${keywords.join(', ')}`);
        const inferredEvent = inferRagTargetEvent(question, keywords); // ✅ 수정
        if (inferredEvent) { // ✅ 수정
            console.log(`🎯 질문 대상 행사 추론: ${inferredEvent.name || inferredEvent.title}`); // ✅ 수정
        } // ✅ 수정
        
        // file_chunks 테이블에서 파일 정보와 함께 조인하여 검색
        let query = supabaseClient
            .from('file_chunks')
            .select(`
                content,
                chunk_index,
                file_id,
                files!inner(
                    id,
                    original_name,
                    event_id,
                    inbox_tag
                )
            `)
            .eq('files.org_id', currentOrgId)  // 🔒 동적 조직 ID // ✅ 수정
            .eq('org_id', currentOrgId) // ✅ 수정
            .order('chunk_index', { ascending: true })
            .limit(50); // 최대 50개 청크
        
        // 탭별 필터링
        if (activeTab === 'events' && selectedEventId) {
            query = query.eq('files.event_id', selectedEventId);
        } else if (activeTab === 'events' && inferredEvent?.id) { // ✅ 수정
            query = query.eq('files.event_id', inferredEvent.id); // ✅ 수정
        } else if (activeTab === 'events' && selectedMeetingYear) { // ✅ 수정
            query = query.eq('files.inbox_tag', 'MEETING');
        }
        
        const { data: chunks, error } = await query;
        
        if (error) {
            console.error('문서 검색 실패:', error);
            return { docs: [], meta: { error: error.message } };
        }
        
        if (!chunks || chunks.length === 0) {
            console.log('📭 검색된 문서 없음');
            return { 
                docs: [], 
                meta: { 
                    filtered: true,
                    targetEvent: inferredEvent ? { id: inferredEvent.id, name: inferredEvent.name || inferredEvent.title } : null, // ✅ 수정
                    eventFileCount: (activeTab === 'events' && selectedEventId) 
                        ? (EVENTS.find(e => e.id === selectedEventId)?.file_count || 0)
                        : (activeTab === 'events' && inferredEvent) // ✅ 수정
                            ? (inferredEvent.file_count || 0) // ✅ 수정
                        : 0
                } 
            };
        }
        
        // 키워드 기반 점수 계산 (content + 파일명)
        const scoredChunks = chunks.map(chunk => {
            const content = chunk.content.toLowerCase();
            const fileName = (chunk.files?.original_name || '').toLowerCase();
            let score = 0;
            
            keywords.forEach(keyword => {
                const keywordLower = keyword.toLowerCase();
                
                // 🆕 파일명에서 키워드 발견 시 매우 높은 점수
                if (fileName.includes(keywordLower)) {
                    score += 50;
                }
                
                // content에서 정확히 일치하는 경우 높은 점수
                if (content.includes(keywordLower)) {
                    score += 10;
                }
                
                // 부분 일치
                const words = content.split(/\s+/);
                words.forEach(word => {
                    if (word.includes(keywordLower) || keywordLower.includes(word)) {
                        score += 1;
                    }
                });
            });
            
            return {
                ...chunk,
                score
            };
        });
        
        // 점수 순으로 정렬하고 상위 5개만
        const sortedChunks = scoredChunks // ✅ 수정
            .filter(c => c.score > 0) // ✅ 수정
            .sort((a, b) => b.score - a.score); // ✅ 수정
        const bestScore = sortedChunks[0]?.score || 0; // ✅ 수정
        const minScore = Math.max(10, Math.ceil(bestScore * 0.35)); // ✅ 수정
        const topChunks = sortedChunks // ✅ 수정
            .filter(c => c.score >= minScore) // ✅ 수정
            .slice(0, 5); // ✅ 수정
        
        if (topChunks.length === 0) {
            console.log('⚠️ 키워드와 일치하는 문서가 없음');
            return { 
                docs: [], 
                meta: { 
                    filtered: true,
                    targetEvent: inferredEvent ? { id: inferredEvent.id, name: inferredEvent.name || inferredEvent.title } : null, // ✅ 수정
                    eventFileCount: (activeTab === 'events' && selectedEventId) 
                        ? (EVENTS.find(e => e.id === selectedEventId)?.file_count || 0)
                        : (activeTab === 'events' && inferredEvent) // ✅ 수정
                            ? (inferredEvent.file_count || 0) // ✅ 수정
                        : 0
                } 
            };
        }
        
        // 파일별로 그룹화하여 중복 제거
        const fileMap = new Map();
        topChunks.forEach(chunk => {
            const fileId = chunk.files.id;
            if (!fileMap.has(fileId)) {
                fileMap.set(fileId, {
                    file_id: fileId, // ✅ 수정
                    content: chunk.content,
                    file_name: chunk.files.original_name,
                    event_id: chunk.files.event_id, // ✅ 수정
                    score: chunk.score
                });
            } else {
                // 같은 파일의 다른 청크는 내용 추가
                const existing = fileMap.get(fileId);
                existing.content += '\n\n' + chunk.content;
                existing.score += chunk.score;
            }
        });
        
        const docs = Array.from(fileMap.values())
            .sort((a, b) => b.score - a.score)
            .map(doc => ({
                file_id: doc.file_id, // ✅ 수정
                content: doc.content,
                file_name: doc.file_name,
                event_id: doc.event_id, // ✅ 수정
                similarity: doc.score / 100 // 0-1 범위로 정규화
            }));
        
        console.log(`✅ ${docs.length}개 문서 반환 (키워드 검색):`, docs.map(d => ({ name: d.file_name, score: Math.round(d.similarity * 100) })));
        
        return { 
            docs, 
            meta: { 
                    filtered: !!(activeTab === 'events' && (selectedEventId || selectedMeetingYear || inferredEvent)), // ✅ 수정
                    targetEvent: inferredEvent ? { id: inferredEvent.id, name: inferredEvent.name || inferredEvent.title } : null, // ✅ 수정
                    eventFileCount: (activeTab === 'events' && selectedEventId) 
                        ? (EVENTS.find(e => e.id === selectedEventId)?.file_count || 0)
                        : (activeTab === 'events' && inferredEvent) // ✅ 수정
                            ? (inferredEvent.file_count || 0) // ✅ 수정
                        : 0
            } 
        };
    } catch (err) {
        console.error('RAG 검색 실패:', err);
        return { docs: [], meta: { error: err.message } };
    }
}

function normalizeRagText(value = '') { // ✅ 수정
    return String(value).toLowerCase().replace(/[^0-9a-z가-힣]/g, ''); // ✅ 수정
} // ✅ 수정

function getRagEventAliases(event = {}) { // ✅ 수정
    const rawName = String(event.name || event.title || '').trim(); // ✅ 수정
    const aliases = new Set([rawName, rawName.replace(/^\d{4}\s*/, '')]); // ✅ 수정
    if (/졸업\s*작품|졸작|졸업전시/i.test(rawName)) { // ✅ 수정
        aliases.add('졸업작품'); // ✅ 수정
        aliases.add('졸작'); // ✅ 수정
        aliases.add('졸업작품전시회'); // ✅ 수정
        aliases.add('졸업전시회'); // ✅ 수정
    } // ✅ 수정
    if (/신입생|오리엔테이션|OT/i.test(rawName)) { // ✅ 수정
        aliases.add('신입생오티'); // ✅ 수정
        aliases.add('신입생OT'); // ✅ 수정
        aliases.add('오리엔테이션'); // ✅ 수정
        aliases.add('OT'); // ✅ 수정
    } // ✅ 수정
    return [...aliases].map(normalizeRagText).filter(alias => alias.length >= 2); // ✅ 수정
} // ✅ 수정

function inferTargetEventFromQuestion(question, keywords = []) { // ✅ 수정
    if (!Array.isArray(EVENTS)) return null; // ✅ 수정
    const currentOrgId = getCurrentOrgId(); // ✅ 수정
    if (!currentOrgId) return null; // ✅ 수정
    const normalizedQuestion = normalizeRagText(question); // ✅ 수정
    const normalizedKeywords = (keywords || []).map(normalizeRagText).filter(Boolean); // ✅ 수정
    let best = { event: null, score: 0 }; // ✅ 수정

    EVENTS.filter(event => event.org_id === currentOrgId).forEach(event => { // ✅ 수정
        let score = 0; // ✅ 수정
        getRagEventAliases(event).forEach(alias => { // ✅ 수정
            if (normalizedQuestion.includes(alias)) score += alias.length >= 4 ? 8 : 5; // ✅ 수정
            normalizedKeywords.forEach(keyword => { // ✅ 수정
                if (keyword === alias) score += 6; // ✅ 수정
                else if (alias.length >= 3 && keyword.length >= 2 && (alias.includes(keyword) || keyword.includes(alias))) score += 3; // ✅ 수정
            }); // ✅ 수정
        }); // ✅ 수정
        if (score > best.score) best = { event, score }; // ✅ 수정
    }); // ✅ 수정

    return best.score >= 5 ? best.event : null; // ✅ 수정
} // ✅ 수정

function inferRagTargetEvent(question, keywords = []) { // ✅ 수정
    if (activeTab !== 'events' || selectedEventId) return null; // ✅ 수정
    return inferTargetEventFromQuestion(question, keywords); // ✅ 수정
} // ✅ 수정

/**
 * 질문에서 키워드 추출
 */
function extractKeywords(text) {
    // 불용어 제거
    const stopWords = new Set([
        '은', '는', '이', '가', '을', '를', '에', '의', '와', '과', '도', '으로', '로', 
        '에서', '한', '하는', '했', '해', '요', '합니다', '있', '없', '것', '수', '등',
        '뭐', '무엇', '어떤', '어떻게', '왜', '언제', '어디', '누가', '무슨', '대해',
        '관한', '있어', '있나', '있는지', '보여', '줘', '알려', '설명', '정보'
    ]);
    
    // 텍스트를 단어로 분리
    const words = text
        .replace(/[.,!?;:]/g, ' ')
        .split(/\s+/)
        .filter(word => word.length > 1 && !stopWords.has(word));
    
    // 중복 제거
    return [...new Set(words)];
}

/**
 * OpenAI API 호출 재시도 래퍼
 */
async function openaiCallWithRetry(fn, { maxRetries = 8, minIntervalMs = 1200 } = {}) {
    let retryCount = 0;
    while (true) {
        try {
            return await fn();
        } catch (error) {
            const is429 = error.status === 429 || String(error.message || '').includes('429');
            if (is429 && retryCount < maxRetries) {
                retryCount++;
                const waitTime = minIntervalMs * Math.pow(2, retryCount - 1) * (1 + Math.random() * 0.1);
                console.warn(`⚠️ Rate limit (429) 감지. ${Math.round(waitTime/1000)}초 후 재시도 (${retryCount}/${maxRetries})...`);
                await new Promise(resolve => setTimeout(resolve, waitTime));
                continue;
            }
            throw error;
        }
    }
}

/**
 * 백그라운드 파일 분류 및 분석
 */
async function classifyFileInBackground(fileId, fileName, fileKind) {
    if (!window.aiClient) return;
    
    try {
        const currentOrgId = getCurrentOrgId(); // ✅ 수정
        if (!currentOrgId) return; // ✅ 수정
        const prompt = `너는 학생회 조직의 파일 분류 전문가야. 파일 이름과 형식을 보고 적절한 태그와 요약을 만들어줘.
        파일이름: ${fileName}
        파일형식: ${fileKind}
        
        결과는 JSON 형식으로 답변해줘: { "tag": "MEETING|BUDGET|DOCUMENT|PROJECT|OTHER", "summary": "한 줄 요약" }`;
        
        const response = await window.aiClient.chat(prompt, 'SYSTEM', []);
        let result;
        try {
            result = JSON.parse(response.replace(/```json|```/g, '').trim());
        } catch (e) {
            console.warn('AI 분류 결과 파싱 실패:', response);
            return;
        }
        
        await supabaseClient.from('files').update({
            inbox_tag: result.tag // ✅ 수정: 분류는 텍스트 저장 상태를 변경하지 않음
        }).eq('id', fileId).eq('org_id', currentOrgId); // ✅ 수정
        
        // analyses 테이블 저장은 제거 (DB 스키마 제약 조건 때문에 에러 발생)
        // 나중에 DB 스키마 확인 후 다시 활성화할 수 있음
        
        const file = MOCK_FILES.find(f => f.id === fileId);
        if (file) {
            const tagMap = { 'MEETING': '회의록 후보', 'BUDGET': '예산·영수증', 'DOCUMENT': '공문 후보', 'PROJECT': '프로젝트', 'OTHER': '기타' };
            file.tag = tagMap[result.tag] || result.tag;
            file.summary = result.summary; // ✅ 수정: 원문 처리 상태 유지
            if (activeTab === 'inbox') renderMainContent();
        }
    } catch (err) {
        console.error('파일 분류 실패:', err);
    }
}

/**
 * 백그라운드 문서화 (RAG 인덱스 기반 요약)
 */
async function documentifyInBackground(fileId, fileName) {
    if (!window.aiClient) return;
    
    try {
        const currentOrgId = getCurrentOrgId(); // ✅ 수정
        if (!currentOrgId) return; // ✅ 수정
        const { data: chunks } = await supabaseClient
            .from('file_chunks')
            .select('content')
            .eq('file_id', fileId)
            .eq('org_id', currentOrgId) // ✅ 수정
            .order('chunk_index', { ascending: true })
            .limit(10); // 요약을 위해 앞부분만 사용
            
        if (!chunks || chunks.length === 0) return;
        
        const fullText = chunks.map(c => c.content).join('\n\n');
        const prompt = `다음은 "${fileName}" 파일의 내용입니다. 이 파일의 핵심 내용을 요약하고 학생회 운영에 필요한 인사이트를 뽑아줘.
        
        ${fullText}
        
        형식: Markdown`;
        
        const summary = await window.aiClient.chat(prompt, 'SYSTEM', []);
        
        // analyses 테이블 저장은 제거 (DB 스키마 제약 조건 때문에 에러 발생)
        // 요약 결과는 메모리에만 보관하거나 다른 방식으로 저장
        
        console.log(`✅ 문서 요약 완료: ${fileName}`);
    } catch (err) {
        console.error('문서 요약 실패:', err);
    }
}

/**
 * 파일 ID로 추출된 전체 텍스트 가져오기
 */
async function getExtractedText(fileId) {
    // 🔧 1. 메모리 캐시 확인
    if (TEXT_CACHE[fileId]) {
        console.log(`✅ TEXT_CACHE에서 텍스트 가져옴: ${fileId.substring(0, 8)}`);
        return TEXT_CACHE[fileId];
    }
    
    // 🔧 2. 로컬 스토리지 확인
    try {
        const storageKey = `text_${fileId}`;
        const storedText = localStorage.getItem(storageKey);
        if (storedText) {
            console.log(`✅ localStorage에서 텍스트 복구: ${fileId.substring(0, 8)}`);
            TEXT_CACHE[fileId] = storedText; // 메모리 캐시에도 저장
            return storedText;
        }
    } catch (e) {
        console.warn('localStorage 읽기 실패:', e);
    }
    
    // 🔧 3. file_chunks에서 조합 시도
    try {
        const currentOrgId = getCurrentOrgId(); // ✅ 수정
        if (!currentOrgId) return null; // ✅ 수정
        console.log(`🔍 file_chunks에서 텍스트 조회 시도: ${fileId.substring(0, 8)}`);
        const { data: chunks, error } = await supabaseClient
            .from('file_chunks')
            .select('content')
            .eq('file_id', fileId)
            .eq('org_id', currentOrgId) // ✅ 수정
            .order('chunk_index', { ascending: true });
        
        if (error) {
            console.warn(`⚠️ file_chunks 조회 실패:`, error);
            return null;
        }
        
        if (chunks && chunks.length > 0) {
            const text = chunks.map(c => c.content).join('\n\n');
            console.log(`✅ file_chunks에서 텍스트 복구 (${chunks.length}개 청크): ${fileId.substring(0, 8)}`);
            
            // 캐시에 저장
            TEXT_CACHE[fileId] = text;
            try {
                localStorage.setItem(`text_${fileId}`, text);
            } catch (e) {
                console.warn('localStorage 저장 실패 (용량 초과?):', e);
            }
            
            return text;
        }
    } catch (e) {
        console.error('file_chunks 조회 중 오류:', e);
    }
    
    // 캐시에 없으면 null 반환
    console.warn(`⚠️ 텍스트를 찾을 수 없음: ${fileId} - 파일이 아직 처리 중이거나 텍스트가 없는 파일입니다.`);
    return null;
}

// 전역으로 노출
window.getExtractedText = getExtractedText;

/**
 * 파일 내용을 추출하여 DB에 저장하고 임베딩 생성
 */
async function embedAndStoreFile(fileId, file) {
    console.log(`📄 [${fileId.substring(0,8)}] 파일 처리 시작: ${file.name}`);
    
    try {
        // 1. 텍스트 추출
        console.log(`🔍 [${fileId.substring(0,8)}] 텍스트 추출 중...`);
        const text = await extractTextFromFile(file);
        
        if (!text || text.trim().length === 0) {
            console.warn(`⚠️ [${fileId.substring(0,8)}] ${file.name}: 추출된 텍스트가 없습니다.`);
            
            throw new Error("추출된 문서 텍스트가 비어 있습니다."); // ✅ 수정
        }
        
        console.log(`✅ [${fileId.substring(0,8)}] 텍스트 추출 완료 (${text.length}자)`);
        
        // 🔧 2. 텍스트를 캐시에 저장 (메모리 + localStorage)
        TEXT_CACHE[fileId] = text;
        console.log(`📦 [${fileId.substring(0,8)}] TEXT_CACHE에 저장 완료`);
        
        // 🔧 localStorage에도 저장 (새로고침 시 임시 복구용)
        try {
            localStorage.setItem(`text_${fileId}`, text);
            console.log(`💾 [${fileId.substring(0,8)}] localStorage에 임시 백업 완료`);
        } catch (e) {
            console.warn(`⚠️ [${fileId.substring(0,8)}] localStorage 저장 실패 (용량 초과?):`, e);
        }
        
        // 임베딩 및 DB 저장 성공 후에만 분석 완료로 변경 // ✅ 수정
        console.log(`🔄 [${fileId.substring(0,8)}] 임베딩 및 DB 저장 시작...`);
        try {
            await embedAndStoreText(fileId, text, getCurrentOrgId());
            console.log(`✅ [${fileId.substring(0,8)}] 임베딩 완료 (file_chunks 테이블에 영구 저장됨)`);
        } catch (embedError) {
            throw embedError; // ✅ 수정: 텍스트 저장 실패를 분석 실패로 처리
        }
        
        // 4. 분석 완료 상태로 업데이트
        console.log(`💾 [${fileId.substring(0,8)}] DB 상태 업데이트 중...`);
        const { error: updateError } = await supabaseClient.from('files').update({ 
            status: 'ANALYZED' 
        }).eq('id', fileId).eq('org_id', getCurrentOrgId()); // ✅ 수정
        
        if (updateError) {
            console.error(`❌ [${fileId.substring(0,8)}] DB 업데이트 실패:`, updateError);
            throw updateError;
        }
        
        console.log(`✅ [${fileId.substring(0,8)}] DB 상태 업데이트 완료`);
        
        // 🔥 최적화: 부분 업데이트 (renderMainContent 제거)
        updateFileStatus(fileId, 'analyzed', null);
        console.log(`🎨 [${fileId.substring(0,8)}] UI 업데이트 완료`);
        
        console.log(`✅✅✅ [${fileId.substring(0,8)}] ${file.name} 처리 완료!`);
        
        // 💰 비용 절약: 자동 AI 정리 비활성화
        // 사용자가 "AI로 정리" 버튼을 수동으로 클릭했을 때만 실행됨
        console.log(`💡 Tip: "AI로 정리" 버튼을 눌러 텍스트를 정리할 수 있습니다`);
        
    } catch (err) {
        console.error(`❌❌❌ [${fileId.substring(0,8)}] ${file.name} 처리 실패:`, err);
        console.error(`에러 상세:`, err.message, err.stack);
        
        // 🔧 실패 상태로 업데이트 ('ERROR' → 'FAILED')
        try {
            const { error: updateError } = await supabaseClient.from('files').update({ 
                status: 'FAILED' 
            }).eq('id', fileId).eq('org_id', getCurrentOrgId()); // ✅ 수정
            
            if (updateError) {
                console.error(`❌ [${fileId.substring(0,8)}] 실패 상태 업데이트 실패:`, updateError);
            } else {
                console.log(`✅ [${fileId.substring(0,8)}] 실패 상태로 업데이트됨`);
            }
        } catch (updateErr) {
            console.error(`❌ [${fileId.substring(0,8)}] 파일 상태 업데이트 실패:`, updateErr);
        }
        
        const mockFile = MOCK_FILES.find(f => f.id === fileId);
        if (mockFile) {
            mockFile.status = 'failed';
            
            // HWP 변환 실패 시 특별한 안내 메시지
            const isHwpError = file.name.match(/\.(hwp|hwpx)$/i) && err.message.includes('HWP 파일 변환 실패');
            if (isHwpError) {
                mockFile.summary = '❌ 한글 문서 변환 실패 - 진짜 HWPX인지 확인하거나 PDF로 저장 후 다시 업로드해주세요';
                mockFile.tag = '변환 실패';
            } else {
                mockFile.summary = `처리 실패: ${err.message}`;
                mockFile.tag = '처리 실패';
            }
            
            if (activeTab === 'inbox') {
                renderMainContent();
                console.log(`🎨 [${fileId.substring(0,8)}] UI 업데이트 완료 (실패 상태)`);
            }
        } else {
            console.warn(`⚠️ [${fileId.substring(0,8)}] MOCK_FILES에서 파일을 찾을 수 없음`);
        }
        
        // 에러를 다시 throw하지 않고 여기서 처리 종료
        console.log(`🛑 [${fileId.substring(0,8)}] 에러 처리 완료`);
    }
}

window.reprocessStoredFile = async function(fileId) {
    const currentOrgId = getCurrentOrgId();
    if (!currentOrgId) {
        alert('현재 조직을 찾을 수 없습니다. 새로고침 후 다시 시도해주세요.');
        return;
    }
    
    const mockFile = MOCK_FILES.find(f => f.id === fileId);
    const displayName = mockFile?.name || '파일';
    
    try {
        console.log(`🔄 [${fileId.substring(0,8)}] 저장된 파일 재분석 시작: ${displayName}`);
        
        const { data: fileMeta, error: fileMetaError } = await supabaseClient
            .from('files')
            .select('id, original_name, mime_type, storage_key, org_id')
            .eq('id', fileId)
            .eq('org_id', currentOrgId)
            .single();
        
        if (fileMetaError || !fileMeta?.storage_key) {
            throw new Error('저장된 원본 파일 정보를 찾을 수 없습니다.');
        }
        
        const { data: fileBlob, error: downloadError } = await supabaseClient
            .storage
            .from('asso-files')
            .download(fileMeta.storage_key);
        
        if (downloadError || !fileBlob) {
            throw new Error(`원본 파일 다운로드 실패: ${downloadError?.message || '알 수 없는 오류'}`);
        }
        
        const file = new File(
            [fileBlob],
            fileMeta.original_name,
            { type: fileMeta.mime_type || fileBlob.type || 'application/octet-stream' }
        );
        
        await supabaseClient
            .from('files')
            .update({ status: 'PROCESSING' })
            .eq('id', fileId)
            .eq('org_id', currentOrgId);
        
        if (mockFile) {
            mockFile.status = 'processing';
            mockFile.summary = '원문 분석 중...';
            mockFile.tag = mockFile.tag === '처리 실패' ? '분석 중...' : mockFile.tag;
        }
        
        if (activeTab === 'inbox') renderMainContent();
        
        await embedAndStoreFile(fileId, file);
    } catch (error) {
        console.error(`❌ [${fileId.substring(0,8)}] 재분석 실패:`, error);
        alert(`${displayName} 원문 분석 실패: ${error.message}`);
    }
};

/**
 * 🔒 RLS 대응: 서버 API를 통해 텍스트 임베딩 및 저장
 * (프론트에서 file_chunks 직접 insert 금지)
 */
async function embedAndStoreText(fileId, text, orgId) {
    if (!text || text.trim().length === 0) {
        console.warn('⚠️ 텍스트가 비어있어 임베딩을 건너뜁니다.');
        return;
    }
    
    if (!orgId) {
        console.error('❌ orgId가 필요합니다 (조직별 데이터 격리)');
        throw new Error('orgId가 필요합니다');
    }
    
    // 🔥 백엔드 서버 없이도 작동하도록: 임베딩은 선택적 기능
    const apiUrl = window.ENV?.API_BASE_URL || 'http://localhost:3001';
    
    try {
        console.log(`📝 서버로 임베딩 요청 전송 (${text.length}자, org: ${orgId.substring(0, 8)})...`);
        
        // 🔒 Supabase 세션 토큰 가져오기
        const session = await supabaseClient.auth.getSession();
        const accessToken = session?.data?.session?.access_token;
        
        // 🔒 서버 API 호출 (file_chunks insert는 서버에서만 수행)
        const response = await fetch(`${apiUrl}/api/embed`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...(accessToken && { 'Authorization': `Bearer ${accessToken}` })
            },
            body: JSON.stringify({
                fileId: fileId,
                text: text,
                orgId: orgId,  // 🔒 조직 ID 추가
                chunkSize: 800  // 📏 단위: 문자 수 (characters)
            })
        });
        
        if (!response.ok) {
            // 🔒 안전한 에러 파싱 (response.json() 실패 대비)
            let errorMessage = response.statusText;
            try {
                const responseText = await response.text();
                if (responseText) {
                    try {
                        const errorData = JSON.parse(responseText);
                        errorMessage = errorData.error || errorData.message || errorMessage;
                    } catch {
                        errorMessage = responseText.substring(0, 200);  // 최대 200자
                    }
                }
            } catch (textError) {
                console.warn('⚠️ 에러 응답 파싱 실패:', textError);
            }
            throw new Error(`서버 임베딩 실패 (${response.status}): ${errorMessage}`);
        }
        
        const result = await response.json();
        console.log(`✅ 서버에서 ${result.chunkCount}개 청크 임베딩 및 저장 완료`);
        
        return result;
        
    } catch (err) {
        console.error('❌ 서버 임베딩 요청 실패:', err);
        throw err;
    }
}

/**
 * 파일에서 텍스트 추출 (멀티모달 및 서버 변환 대응)
 */
async function extractTextFromFile(file) {
    const fileExt = file.name.split('.').pop().toLowerCase();
    
    if (['txt', 'md', 'json', 'csv'].includes(fileExt)) {
        return await file.text();
    }
    
    if (fileExt === 'pdf') {
        let baseText = '';
        let baseSource = 'server';
        try {
            baseText = await extractTextViaServer(file);
        } catch (e) {
            baseSource = 'browser';
            baseText = await extractTextFromPDF(file);
        }
        
        if (isLowQualityText(baseText)) {
            try {
                return await extractTextFromPDFViaVision(file, { maxPages: 30, scale: 1.6 });
            } catch (visionErr) {
                console.warn(`⚠️ Vision OCR 실패, 기본 텍스트 사용:`, visionErr);
                return baseText;
            }
        }
        return baseText;
    }
    
    if (fileExt === 'docx') {
        try {
            return await extractTextViaServer(file);
        } catch (serverError) {
            return await extractTextFromDOCX(file);
        }
    }
    
    if (['hwp', 'hwpx'].includes(fileExt)) {
        try {
            return await extractTextViaServer(file);
        } catch (serverError) {
            console.warn(`⚠️ HWP/HWPX 서버 추출 실패, PDF fallback 시도:`, serverError);
            return await extractTextFromHWP(file);
        }
    }
    
    if (['xlsx', 'xls'].includes(fileExt)) {
        return await extractTextFromExcel(file);
    }
    
    if (fileExt === 'pptx') {
        return await extractTextFromPPTX(file);
    }
    
    return `파일명: ${file.name}\n크기: ${(file.size / 1024).toFixed(1)} KB`;
}

async function extractTextFromPDF(file) {
    const pdfjsLib = await getPdfLib();
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map(item => item.str).join(' ');
        fullText += `\n\n[페이지 ${i}]\n${pageText}`;
    }
    return fullText.trim();
}

async function extractTextFromPDFViaVision(file, { maxPages = 6, scale = 1.3, selective = false } = {}) {
    // 🚀 선택적 Vision OCR: PPT는 슬라이드별 선별, PDF는 전체 처리
    console.log(`🔄 Vision OCR 실행 중 (최대 ${maxPages}페이지, 선별: ${selective})...`);
    
    try {
        const pdfjsLib = await getPdfLib();
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        
        let targetPages = [];
        
        if (selective && pdf.numPages > 10) {
            // 📊 PPT/대용량 문서: 슬라이드별 선별 Vision
            console.log(`📊 슬라이드 선별 분석 중 (총 ${pdf.numPages}페이지)...`);
            targetPages = await selectVisionTargetPages(pdf, maxPages);
            console.log(`✅ Vision 대상: ${targetPages.length}/${pdf.numPages} 페이지 (${Math.round(targetPages.length/pdf.numPages*100)}%)`);
            
            // 🔄 나머지 페이지 정보 저장 (선별 분석용)
            const allPages = Array.from({length: pdf.numPages}, (_, i) => i + 1);
            const remainingPages = allPages.filter(p => !targetPages.includes(p));
            
            if (remainingPages.length > 0) {
                file.__visionPdf = {
                    mode: 'selective',
                    totalPages: pdf.numPages,
                    processedPages: targetPages,
                    remainingPages: remainingPages,
                    scale
                };
            }
        } else {
            // 📄 일반 문서: 전체 처리
            const pageCount = Math.min(pdf.numPages, maxPages);
            targetPages = Array.from({length: pageCount}, (_, i) => i + 1);
            
            if (pdf.numPages > pageCount) {
                file.__visionPdf = { 
                    mode: 'sequential',
                    totalPages: pdf.numPages, 
                    processedPages: pageCount, 
                    nextPage: pageCount + 1, 
                    scale 
                };
            }
        }
        
        if (targetPages.length === 0) {
            console.warn(`⚠️ Vision 대상 페이지 없음 (텍스트 중심 문서)`);
            return `[${file.name}]\n이미지 중심 슬라이드가 적어 텍스트 분석으로 충분합니다.`;
        }
        
        const markdown = await extractTextFromPDFViaVisionPages(file, targetPages, { scale });
        const fullText = `[PDF(비전 분석): ${file.name}]\n${markdown}`.trim();
        
        console.log(`✅ Vision OCR 완료 (${targetPages.length}/${pdf.numPages} 페이지)`);
        return fullText;
    } catch (error) {
        console.error(`❌ Vision OCR 실패 (파일: ${file.name}):`, error);
        throw error;
    }
}

async function extractTextFromPDFViaVisionRange(file, startPage, endPage, { scale = 1.3 } = {}) {
    const pdfjsLib = await getPdfLib();
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const safeStart = Math.max(1, startPage);
    const safeEnd = Math.min(pdf.numPages, endPage);
    const batchSize = 2;
    const outputs = [];
    for (let start = safeStart; start <= safeEnd; start += batchSize) {
        const end = Math.min(safeEnd, start + batchSize - 1);
        const base64ForVision = [];
        const pagesForVision = [];
        const textLayerOutputs = [];
        for (let i = start; i <= end; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map(it => it.str).join(' ').replace(/\s+/g, ' ').trim();
            if (pageText.length >= 180) {
                textLayerOutputs.push(`--- Page ${i} ---\n${pageText}`);
                continue;
            }
            const viewport = page.getViewport({ scale });
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.width = Math.floor(viewport.width);
            canvas.height = Math.floor(viewport.height);
            await page.render({ canvasContext: ctx, viewport }).promise;
            base64ForVision.push(canvas.toDataURL('image/jpeg', 0.74).split(',')[1]);
            pagesForVision.push(i);
        }
        if (base64ForVision.length > 0) {
            const instruction = `PDF 페이지 ${pagesForVision.join(', ')} 이미지에서 텍스트를 추출하고 표는 Markdown으로 재구성해줘.`;
            let result = await openaiCallWithRetry(() => window.aiClient.analyzeDocumentImages(base64ForVision, instruction, { model: 'gpt-4.1-mini', maxTokens: 950 }));
            outputs.push(stripVisionBoilerplate(result));
        }
        if (textLayerOutputs.length > 0) outputs.push(textLayerOutputs.join('\n\n'));
    }
    return outputs.join('\n\n').trim();
}

async function extractTextFromDOCX(file) {
    const mammothLib = await getMammoth();
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammothLib.extractRawText({ arrayBuffer });
    return result.value || '';
}

async function extractTextFromExcel(file) {
    try {
        const XLSXLib = await getXLSX();
        const arrayBuffer = await file.arrayBuffer();
        // codepage 옵션 추가하여 한글 인코딩 문제 해결
        const workbook = XLSXLib.read(arrayBuffer, { 
            type: 'array',
            codepage: 65001, // UTF-8
            cellText: true,
            cellDates: true
        });
        
        let fullText = '';
        workbook.SheetNames.forEach((sheetName, index) => {
            const worksheet = workbook.Sheets[sheetName];
            
            // 시트의 범위 확인
            const range = XLSXLib.utils.decode_range(worksheet['!ref'] || 'A1');
            
            fullText += `\n\n[시트 ${index + 1}: ${sheetName}]\n`;
            
            // 모든 행과 열을 순회하여 텍스트 추출 (빈 셀도 포함)
            for (let row = range.s.r; row <= range.e.r; row++) {
                const rowData = [];
                for (let col = range.s.c; col <= range.e.c; col++) {
                    const cellAddress = XLSXLib.utils.encode_cell({ r: row, c: col });
                    const cell = worksheet[cellAddress];
                    
                    if (cell && cell.v !== undefined) {
                        // 셀 값을 문자열로 변환
                        rowData.push(String(cell.v));
                    } else {
                        // 빈 셀은 빈 문자열
                        rowData.push('');
                    }
                }
                
                // 모든 셀이 비어있지 않은 행만 추가
                const rowText = rowData.join('\t');
                if (rowText.trim()) {
                    fullText += rowText + '\n';
                }
            }
        });
        
        return fullText.trim();
    } catch (err) {
        console.error('엑셀 텍스트 추출 실패:', err);
        return `[엑셀 파일: ${file.name}]\n텍스트 추출 실패`;
    }
}

async function extractTextViaServer(file) {
    const apiUrl = window.ENV?.API_BASE_URL || 'http://localhost:3001';
    const formData = new FormData();
    formData.append('file', file);
    const response = await fetch(`${apiUrl}/api/convert`, { method: 'POST', body: formData });
    if (!response.ok) throw new Error('서버 변환 실패');
    const result = await response.json();
    return result.text;
}

async function convertHwpToPdfViaServer(file) {
    const apiUrl = window.ENV?.API_BASE_URL || 'http://localhost:3001';
    const formData = new FormData();
    formData.append('file', file);
    const response = await fetch(`${apiUrl}/api/convert/hwp-to-pdf`, { method: 'POST', body: formData });
    if (!response.ok) throw new Error('HWP 변환 실패');
    const blob = await response.blob();
    return new File([blob], file.name.replace(/\.(hwp|hwpx)$/i, '.pdf'), { type: 'application/pdf' });
}

async function convertPptxToPdfViaServer(file) {
    const apiUrl = window.ENV?.API_BASE_URL || 'http://localhost:3001';
    const formData = new FormData();
    formData.append('file', file);
    const response = await fetch(`${apiUrl}/api/convert/pptx-to-pdf`, { method: 'POST', body: formData });
    if (!response.ok) throw new Error('PPTX 변환 실패');
    const blob = await response.blob();
    return new File([blob], file.name.replace(/\.pptx$/i, '.pdf'), { type: 'application/pdf' });
}

async function extractTextFromHWP(file) {
    try {
        console.log(`🔄 HWP → PDF 변환 시도: ${file.name}`);
        const pdfFile = await convertHwpToPdfViaServer(file);
        console.log(`✅ HWP → PDF 변환 성공`);
        
        let text = await extractTextFromPDF(pdfFile);
        if (isLowQualityText(text)) {
            console.log(`⚠️ PDF 텍스트 품질이 낮음, Vision AI 사용`);
            text = await extractTextFromPDFViaVision(pdfFile, { maxPages: 30, scale: 1.6 });
        }
        file.__convertedPdfFile = pdfFile;
        return `[한글 파일(변환 성공): ${file.name}]\n${text}`.trim();
    } catch (e) {
        console.error(`❌ HWP 변환 실패: ${file.name}`, e);
        // 에러를 다시 throw하여 상위에서 처리하도록 함
        throw new Error(`HWP 파일 변환 실패: Polaris Office 등에서 저장된 파일은 지원되지 않을 수 있습니다. PDF로 직접 저장하여 업로드해주세요.`);
    }
}

function mergeSupplementalText(primaryText, supplementalText, sectionLabel = 'OCR 보강') {
    const base = String(primaryText || '').trim();
    const extra = String(supplementalText || '').trim();
    
    if (!extra) return base;
    if (!base) return extra;
    
    const normalizeLine = (line) => String(line || '')
        .replace(/\[[^\]]+\]/g, '')
        .replace(/[^\p{L}\p{N}]+/gu, '')
        .toLowerCase()
        .trim();
    
    const seen = new Set(
        base
            .split('\n')
            .map(normalizeLine)
            .filter(Boolean)
    );
    
    const uniqueExtraLines = extra
        .split('\n')
        .map(line => line.trim())
        .filter(line => {
            if (!line) return false;
            const normalized = normalizeLine(line);
            if (!normalized) return false;
            if (seen.has(normalized)) return false;
            seen.add(normalized);
            return true;
        });
    
    if (uniqueExtraLines.length === 0) {
        return base;
    }
    
    return `${base}\n\n[${sectionLabel}]\n${uniqueExtraLines.join('\n')}`.trim();
}

function shouldAcceptPptxExtract(text, { baseText = '', ocrText = '' } = {}) {
    const merged = String(text || '').trim();
    if (!merged) return false;
    if (!isLowQualityText(merged)) return true;
    
    const ocr = String(ocrText || '').trim();
    const base = String(baseText || '').trim();
    const koreanCount = (merged.match(/[가-힣]/g) || []).length;
    const lineCount = merged.split('\n').map(line => line.trim()).filter(Boolean).length;
    const slideMarkers = (merged.match(/슬라이드\s+\d+/g) || []).length;
    
    // PPT/총회 자료는 같은 레이아웃 문구가 반복되는 경우가 많아서,
    // OCR이 실제로 붙었고 분량이 충분하면 "깨짐"으로 보지 않고 통과시킨다.
    if (ocr.length >= 180 && merged.length >= 300 && koreanCount >= 80) {
        return true;
    }
    
    if (base.length >= 200 && ocr.length >= 120 && lineCount >= 12) {
        return true;
    }
    
    if (slideMarkers >= 4 && koreanCount >= 100) {
        return true;
    }
    
    return false;
}

function hasMeaningfulPptxOcr(text) { // ✅ 수정
    const value = String(text || '').trim(); // ✅ 수정
    if (!value) return false; // ✅ 수정
 // ✅ 수정
    const koreanCount = (value.match(/[가-힣]/g) || []).length; // ✅ 수정
    const lineCount = value.split('\n').map(line => line.trim()).filter(Boolean).length; // ✅ 수정
    const longLineCount = value.split('\n').filter(line => line.trim().length >= 8).length; // ✅ 수정
 // ✅ 수정
    return value.length >= 180 && koreanCount >= 40 && lineCount >= 8 && longLineCount >= 4; // ✅ 수정
} // ✅ 수정

async function extractTextFromPPTX(file) {
    let baseText = '';
    let pdfFile = null;
    
    try {
        console.log(`🔄 PPTX 서버 텍스트 추출 시도: ${file.name}`);
        baseText = await extractTextViaServer(file);

        if (!isLowQualityText(baseText)) {
            console.log(`✅ PPTX 서버 텍스트 추출 성공`);
        } else {
            console.warn(`⚠️ PPTX 서버 텍스트 품질이 낮음, PDF fallback 시도`);
        }
    } catch (e) {
        console.warn(`⚠️ PPTX 서버 추출 실패, PDF fallback 시도:`, e);
    }
    
    try {
        console.log(`🔄 PPTX → PDF 변환 시도: ${file.name}`);
        pdfFile = await convertPptxToPdfViaServer(file);
        file.__convertedPdfFile = pdfFile;
    } catch (e) {
        console.error(`❌ PPTX PDF fallback 실패: ${file.name}`, e);
    }
    
    if (pdfFile) {
        let pdfText = '';
        let ocrText = '';
        
        if (isLowQualityText(baseText)) {
            try {
                pdfText = await extractTextFromPDF(pdfFile);
            } catch (pdfError) {
                console.warn(`⚠️ PPTX 변환 PDF 텍스트 추출 실패:`, pdfError);
            }
        }
        
        try {
            console.log(`🔍 PPTX OCR 보강 시도: ${file.name}`);
            ocrText = await extractTextFromPDFViaVision(pdfFile, { maxPages: 30, scale: 1.6, selective: true });
        } catch (ocrError) {
            console.warn(`⚠️ PPTX OCR 보강 실패:`, ocrError);
        }
        
        const mergedText = mergeSupplementalText(
            !isLowQualityText(baseText) ? baseText : pdfText,
            ocrText,
            'OCR 보강 텍스트'
        );
        
        if (shouldAcceptPptxExtract(mergedText, { baseText: !isLowQualityText(baseText) ? baseText : pdfText, ocrText })) {
            console.log(`✅ PPTX 하이브리드 추출 성공`);
            return `[PPTX 발표자료: ${file.name}]\n${mergedText}`.trim();
        }
        
        if (hasMeaningfulPptxOcr(ocrText)) { // ✅ 수정
            const ocrFirstText = mergeSupplementalText(ocrText, !isLowQualityText(baseText) ? baseText : pdfText, '보조 텍스트'); // ✅ 수정
            console.log(`✅ PPTX OCR 우선 추출 성공`); // ✅ 수정
            return `[PPTX 발표자료: ${file.name}]\n${ocrFirstText}`.trim(); // ✅ 수정
        } // ✅ 수정
    }
    
    if (shouldAcceptPptxExtract(baseText, { baseText, ocrText: '' })) {
        return `[PPTX 발표자료: ${file.name}]\n${baseText}`.trim();
    }
    
    throw new Error(`PPTX 텍스트 추출 실패: 텍스트가 없는 슬라이드이거나 변환에 실패했습니다. 이미지 중심 발표자료라면 PDF로 저장 후 다시 업로드해주세요.`);
}

// ==================== 선별적 Vision OCR ====================

/**
 * PPT/대용량 문서에서 Vision이 필요한 페이지만 선별
 * @param {PDFDocumentProxy} pdf - PDF 문서 객체
 * @param {number} maxPages - 최대 Vision 페이지 수
 * @returns {Promise<number[]>} Vision 대상 페이지 번호 배열
 */
async function selectVisionTargetPages(pdf, maxPages) {
    const candidates = [];
    const maxScan = Math.min(pdf.numPages, 50); // 최대 50페이지까지만 분석
    
    console.log(`🔍 ${maxScan}개 페이지 스캔 중...`);
    
    for (let pageNum = 1; pageNum <= maxScan; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map(item => item.str).join(' ');
        
        // 텍스트 밀도 계산
        const wordCount = pageText.split(/\s+/).filter(w => w.length > 0).length;
        const textBoxCount = textContent.items.length;
        
        // Vision 필요 여부 판단
        const needsVision = shouldUseVisionForPage(pageText, wordCount, textBoxCount, pageNum);
        
        if (needsVision) {
            candidates.push({
                pageNum,
                priority: calculatePagePriority(pageText, wordCount, pageNum)
            });
        }
    }
    
    // 우선순위 정렬 후 maxPages만큼 선택
    candidates.sort((a, b) => b.priority - a.priority);
    const selected = candidates.slice(0, maxPages).map(c => c.pageNum).sort((a, b) => a - b);
    
    console.log(`📋 Vision 대상 페이지:`, selected);
    return selected;
}

/**
 * 페이지가 Vision OCR이 필요한지 판단
 */
function shouldUseVisionForPage(text, wordCount, textBoxCount, pageNum) {
    // 1️⃣ 첫 페이지는 항상 포함 (표지/목차)
    if (pageNum === 1) return true;
    
    // 2️⃣ 텍스트 밀도가 낮은 경우 (이미지 중심 슬라이드)
    if (wordCount < 20 && textBoxCount < 3) {
        // 하지만 중요 키워드가 있으면 포함
        const keywords = ['예산', '정리', '현황', '결과', '표', '안건', '회의', '결론', '요약', '계획', '보고'];
        const hasKeyword = keywords.some(kw => text.includes(kw));
        if (hasKeyword) return true;
        
        // 키워드 없으면 스킵
        return false;
    }
    
    // 3️⃣ 텍스트는 적지만 숫자가 많은 경우 (표/그래프)
    const numbers = text.match(/\d+/g) || [];
    const numberRatio = numbers.length / Math.max(wordCount, 1);
    if (numberRatio > 0.3 && wordCount < 50) {
        return true;
    }
    
    // 4️⃣ 중요 키워드가 여러 개 포함된 경우
    const keywords = ['예산', '정리', '현황', '결과', '표', '안건', '회의', '결론'];
    const keywordCount = keywords.filter(kw => text.includes(kw)).length;
    if (keywordCount >= 2) return true;
    
    // 5️⃣ 기본적으로 텍스트가 충분하면 Vision 불필요
    if (wordCount > 50) return false;
    
    // 6️⃣ 샘플링: 10페이지마다 1개는 포함 (품질 체크)
    if (pageNum % 10 === 0) return true;
    
    return false;
}

/**
 * 페이지 우선순위 계산 (높을수록 중요)
 */
function calculatePagePriority(text, wordCount, pageNum) {
    let priority = 0;
    
    // 첫 페이지 우선순위 높음
    if (pageNum === 1) priority += 100;
    
    // 중요 키워드 가중치
    const importantKeywords = ['예산', '결론', '요약', '결과', '안건'];
    importantKeywords.forEach(kw => {
        if (text.includes(kw)) priority += 50;
    });
    
    // 숫자 비율 (표/그래프 가능성)
    const numbers = text.match(/\d+/g) || [];
    const numberRatio = numbers.length / Math.max(wordCount, 1);
    priority += numberRatio * 30;
    
    // 텍스트가 적을수록 우선순위 높음 (이미지 위주)
    if (wordCount < 20) priority += 20;
    
    return priority;
}

/**
 * 선별된 페이지만 Vision OCR 실행
 */
async function extractTextFromPDFViaVisionPages(file, pageNumbers, { scale = 1.3 } = {}) {
    const pdfjsLib = await getPdfLib();
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const batchSize = 2;
    const outputs = [];
    
    for (let i = 0; i < pageNumbers.length; i += batchSize) {
        const batch = pageNumbers.slice(i, Math.min(i + batchSize, pageNumbers.length));
        const base64ForVision = [];
        const pagesForVision = [];
        
        for (const pageNum of batch) {
            const page = await pdf.getPage(pageNum);
            const viewport = page.getViewport({ scale });
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.width = Math.floor(viewport.width);
            canvas.height = Math.floor(viewport.height);
            await page.render({ canvasContext: ctx, viewport }).promise;
            
            base64ForVision.push(canvas.toDataURL('image/jpeg', 0.74).split(',')[1]);
            pagesForVision.push(pageNum);
        }
        
        if (base64ForVision.length > 0) {
            const instruction = `PDF 페이지 ${pagesForVision.join(', ')} 이미지에서 텍스트를 추출하고 표는 Markdown으로 재구성해줘.`;
            const result = await openaiCallWithRetry(() => 
                window.aiClient.analyzeDocumentImages(base64ForVision, instruction, { model: 'gpt-4.1-mini', maxTokens: 950 })
            );
            outputs.push(stripVisionBoilerplate(result));
        }
        
        console.log(`📄 Vision 처리: ${i + batch.length}/${pageNumbers.length} 페이지`);
    }
    
    return outputs.join('\n\n').trim();
}

/**
 * 나머지 페이지 Vision 분석 (선별 분석 후 추가 분석)
 * @param {string} fileId - 파일 ID
 */
async function continuePdfVisionAnalysis(fileId) {
    const mockFile = MOCK_FILES.find(f => f.id === fileId);
    if (!mockFile) {
        alert('파일을 찾을 수 없습니다.');
        return;
    }
    
    const pdfFile = mockFile.__convertedPdfFile;
    const visionInfo = pdfFile?.__visionPdf;
    
    if (!visionInfo) {
        alert('Vision 분석 정보가 없습니다.');
        return;
    }
    
    if (!visionInfo.remainingPages || visionInfo.remainingPages.length === 0) {
        alert('모든 페이지가 이미 분석되었습니다.');
        return;
    }
    
    const confirmMsg = `나머지 ${visionInfo.remainingPages.length}개 페이지를 추가로 분석하시겠습니까?\n(Vision API 비용이 발생합니다)`;
    if (!confirm(confirmMsg)) return;
    
    try {
        console.log(`🔄 나머지 ${visionInfo.remainingPages.length}개 페이지 분석 시작...`);
        
        // 나머지 페이지 Vision 실행
        const additionalText = await extractTextFromPDFViaVisionPages(
            pdfFile, 
            visionInfo.remainingPages.slice(0, 10), // 최대 10페이지씩
            { scale: visionInfo.scale }
        );
        
        // 기존 텍스트에 추가
        const currentText = await getFileTextFromDB(fileId);
        const updatedText = `${currentText}\n\n--- 추가 분석 ---\n${additionalText}`;
        
        // DB 업데이트
        await embedAndStoreText(fileId, updatedText);
        
        // Vision 정보 업데이트
        const processedPages = [...visionInfo.processedPages, ...visionInfo.remainingPages.slice(0, 10)];
        const remaining = visionInfo.remainingPages.slice(10);
        
        pdfFile.__visionPdf = {
            ...visionInfo,
            processedPages: processedPages,
            remainingPages: remaining
        };
        
        mockFile.summary = `✅ ${processedPages.length}/${visionInfo.totalPages} 페이지 분석 완료`;
        
        alert(`✅ ${visionInfo.remainingPages.slice(0, 10).length}개 페이지 추가 분석 완료!`);
        renderMainContent();
        
    } catch (error) {
        console.error('❌ 추가 분석 실패:', error);
        alert('추가 분석에 실패했습니다: ' + error.message);
    }
}

// ==================== 학사일정 API ====================

// 특정 년도/월의 이벤트 로드
async function loadCalendarEvents(year, month) {
    try {
        const currentOrgId = getCurrentOrgId(); // ✅ 수정
        if (!currentOrgId) return []; // ✅ 수정
        // 해당 월의 시작일과 종료일
        const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`;
        const endDate = `${year}-${String(month + 1).padStart(2, '0')}-31`;
        
        // 🔥 응급처치: select('*') 제거 + 필요한 컬럼만
        const { data, error } = await supabaseClient
            .from('events')
            .select('id, org_id, name, event_type, start_date, end_date, year, description, status, editable, is_template, color')
            .eq('org_id', currentOrgId)  // 🔒 동적 조직 ID // ✅ 수정
            .gte('start_date', startDate)
            .lte('start_date', endDate)
            .order('start_date', { ascending: true })
            .limit(100); // 🔥 한 달에 100개 이상의 일정은 없음
        
        if (error) throw error;
        
        return data || [];
    } catch (error) {
        console.error('❌ 이벤트 로드 실패:', error);
        return [];
    }
}

// 특정 년도의 모든 이벤트 로드 (홈 대시보드용)
async function loadYearEvents(year) {
    try {
        const currentOrgId = getCurrentOrgId(); // ✅ 수정
        if (!currentOrgId) return []; // ✅ 수정
        const startDate = `${year}-01-01`;
        const endDate = `${year}-12-31`;
        
        // 🔥 응급처치: select('*') 제거 + limit 30 강제
        const { data, error } = await supabaseClient
            .from('events')
            .select('id, org_id, name, event_type, start_date, end_date, year, description, status')
            .eq('org_id', currentOrgId)  // 🔒 동적 조직 ID // ✅ 수정
            .gte('start_date', startDate)
            .lte('start_date', endDate)
            .order('start_date', { ascending: true })
            .limit(30); // 🔥 홈 대시보드에서 30개만 표시
        
        if (error) throw error;
        
        return data || [];
    } catch (error) {
        console.error('❌ 연간 이벤트 로드 실패:', error);
        return [];
    }
}

// 일정 추가
async function addEventToDB(eventData) {
    try {
        const currentOrgId = getCurrentOrgId(); // ✅ 수정
        if (!currentOrgId) throw new Error('현재 조직을 찾을 수 없습니다'); // ✅ 수정
        const insertData = {
            org_id: currentOrgId,  // 🔒 동적 조직 ID // ✅ 수정
            name: eventData.title,
            start_date: eventData.event_date,
            end_date: eventData.end_date || eventData.event_date,
            year: new Date(eventData.event_date).getFullYear(),
            event_type: eventData.event_type || 'ORIENTATION',
            description: eventData.description || null,
            status: eventData.status || 'PLANNED',
            editable: eventData.editable !== false,
            is_template: eventData.is_template || false,
            color: eventData.color || '#3b82f6',
            icon: eventData.icon || '📅'
        };
        
        console.log('📤 DB 저장 시도:', insertData);
        
        const { data, error } = await supabaseClient
            .from('events')
            .insert([insertData])
            .select()
            .single();
        
        if (error) {
            console.error('❌ DB 저장 에러 상세:', error);
            throw error;
        }
        
        console.log('✅ DB 저장 성공:', data);
        return data;
    } catch (error) {
        console.error('❌ 일정 추가 실패:', error);
        throw error;
    }
}

// 일정 수정
async function updateEventInDB(eventId, updates) {
    try {
        const currentOrgId = getCurrentOrgId(); // ✅ 수정
        if (!currentOrgId) throw new Error('현재 조직을 찾을 수 없습니다'); // ✅ 수정
        const { error } = await supabaseClient
            .from('events')
            .update(updates)
            .eq('id', eventId)
            .eq('org_id', currentOrgId); // ✅ 수정
        
        if (error) throw error;
    } catch (error) {
        console.error('❌ 일정 수정 실패:', error);
        throw error;
    }
}

// 일정 삭제
async function deleteEventFromDB(eventId) {
    try {
        const { error } = await supabaseClient
            .from('events')
            .delete()
            .eq('id', eventId)
            .eq('org_id', getCurrentOrgId()); // 🔒 RLS 정책 만족
        
        if (error) {
            console.error('❌ DB 삭제 에러 상세:', error);
            throw error;
        }
    } catch (error) {
        console.error('❌ 일정 삭제 실패:', error);
        throw error;
    }
}
