// ==================== BUDGET SUPABASE API ====================
// financial_transactions 테이블과 연동

const BUDGET_EVENT_TAG_PREFIX = '__event:'; // ✅ 수정

function getBudgetEventFromTags(tags = []) { // ✅ 수정
    const eventTag = tags.find(tag => typeof tag === 'string' && tag.startsWith(BUDGET_EVENT_TAG_PREFIX)); // ✅ 수정
    return eventTag ? eventTag.replace(BUDGET_EVENT_TAG_PREFIX, '').trim() : ''; // ✅ 수정
} // ✅ 수정

function getVisibleBudgetTags(tags = []) { // ✅ 수정
    return (Array.isArray(tags) ? tags : []).filter(tag => !(typeof tag === 'string' && tag.startsWith(BUDGET_EVENT_TAG_PREFIX))); // ✅ 수정
} // ✅ 수정

function inferBudgetEventName({ title = '', category = '', tags = [] }) { // ✅ 수정
    const tagEvent = getBudgetEventFromTags(tags); // ✅ 수정
    if (tagEvent) return tagEvent; // ✅ 수정
    
    const source = `${title} ${category} ${getVisibleBudgetTags(tags).join(' ')}`; // ✅ 수정
    const matchedEvent = (window.EVENTS || []).find(event => event?.name && source.includes(event.name)); // ✅ 수정
    if (matchedEvent?.name) return matchedEvent.name; // ✅ 수정
    
    return source.match(/졸업작품전시회|졸업전시회|졸업작품|졸작|개강총회|종강총회|대면식|대동제|축제|체육대회|새내기|오리엔테이션|OT|MT|엠티|총회|회의/u)?.[0] || ''; // ✅ 수정
} // ✅ 수정

function findBudgetEventId(eventName) { // ✅ 수정
    if (!eventName) return null; // ✅ 수정
    const matched = (window.EVENTS || []).find(event => { // ✅ 수정
        const name = event?.name || ''; // ✅ 수정
        return name === eventName || (name && eventName.includes(name)) || (name && name.includes(eventName)); // ✅ 수정
    }); // ✅ 수정
    return matched?.id || null; // ✅ 수정
} // ✅ 수정

/**
 * 현재 조직/임기의 거래 데이터 로드
 */
window.loadBudgetFromSupabase = async function() {
    try {
        // 현재 조직 및 임기 확인
        const orgId = CURRENT_ORG?.id;
        if (!orgId) {
            console.warn('⚠️ 조직이 선택되지 않아 예산 데이터를 불러올 수 없습니다');
            console.log('📊 CURRENT_ORG:', CURRENT_ORG);
            BUDGET_TXNS = [];
            
            // 조직 정보 로드 시도
            if (typeof loadCurrentOrganization === 'function') {
                console.log('🔄 조직 정보 로드 재시도...');
                await loadCurrentOrganization();
                
                // 재시도
                if (CURRENT_ORG?.id) {
                    return await window.loadBudgetFromSupabase();
                }
            }
            return;
        }

        const { data, error } = await window.supabaseClient
            .from('financial_transactions')
            .select('*')
            .eq('org_id', orgId)
            .order('date', { ascending: false });

        if (error) throw error;

        console.log(`✅ Supabase에서 ${data.length}건의 거래 데이터 로드`);

        // financial_transactions → BUDGET_TXNS 형식으로 변환
        BUDGET_TXNS = (data || []).map(ft => { // ✅ 수정
            const rawTags = Array.isArray(ft.tags) ? ft.tags : []; // ✅ 수정
            const eventFromId = ft.event_id ? (window.EVENTS || []).find(event => event.id === ft.event_id)?.name : ''; // ✅ 수정
            const eventName = eventFromId || inferBudgetEventName({ title: ft.title, category: ft.category, tags: rawTags }); // ✅ 수정
            return { // ✅ 수정
                id: ft.id, // ✅ 수정
                date: ft.date, // ✅ 수정
                name: ft.title, // ✅ 수정
                amount: ft.amount, // ✅ 수정
                type: ft.type, // ✅ 수정
                category: ft.category || '', // ✅ 수정
                event: eventName || '', // ✅ 수정
                method: ft.payment_method || '', // ✅ 수정
                proof: ft.receipt_id ? 'Y' : (ft.receipt_required ? 'N' : 'Y'), // ✅ 수정
                department: ft.dept_name || '', // ✅ 수정
                tags: getVisibleBudgetTags(rawTags), // ✅ 수정
                _rawData: ft // ✅ 수정
            }; // ✅ 수정
        }); // ✅ 수정

    } catch (error) {
        console.error('❌ 예산 데이터 로드 실패:', error);
        alert(`예산 데이터를 불러올 수 없습니다: ${error.message}`);
        BUDGET_TXNS = [];
    }
};

/**
 * 거래 데이터 Supabase에 일괄 저장
 */
window.saveBudgetToSupabase = async function(txns) {
    try {
        const orgId = CURRENT_ORG?.id;
        if (!orgId) {
            throw new Error('조직이 선택되지 않았습니다');
        }

        // terms 테이블 제거됨 - org_id만 사용


        // 현재 사용자 ID
        const { data: sessionData } = await window.supabaseClient.auth.getSession();
        const userId = sessionData?.session?.user?.id || null;

        // BUDGET_TXNS → financial_transactions 형식으로 변환
        const insertData = txns.map(txn => { // ✅ 수정
            const visibleTags = getVisibleBudgetTags(txn.tags || []); // ✅ 수정
            const tags = txn.event ? [...visibleTags, `${BUDGET_EVENT_TAG_PREFIX}${txn.event}`] : visibleTags; // ✅ 수정
            return { // ✅ 수정
                org_id: orgId, // ✅ 수정
                // term_id 제거 (org_id만 사용)
                budget_id: null, // ✅ 수정
                event_id: findBudgetEventId(txn.event), // ✅ 수정
                date: txn.date || new Date().toISOString().split('T')[0], // ✅ 수정
                type: txn.type || 'EXPENSE', // ✅ 수정
                amount: txn.amount || 0, // ✅ 수정
                title: txn.name || '(제목 없음)', // ✅ 수정
                category: txn.category || null, // ✅ 수정
                dept_name: txn.department || null, // ✅ 수정
                payment_method: txn.method || null, // ✅ 수정
                receipt_required: txn.proof === 'N', // ✅ 수정
                tags,  // JSONB는 배열 그대로 저장 // ✅ 수정
                created_by: userId // ✅ 수정
            }; // ✅ 수정
        }); // ✅ 수정

        const { data, error } = await window.supabaseClient
            .from('financial_transactions')
            .insert(insertData)
            .select();

        if (error) throw error;

        console.log(`✅ ${data.length}건의 거래 데이터를 Supabase에 저장했습니다`);
        
        // 저장 후 다시 로드
        await window.loadBudgetFromSupabase();

        return data;

    } catch (error) {
        console.error('❌ 예산 데이터 저장 실패:', error);
        throw error;
    }
};

/**
 * 현재 조직/임기의 모든 거래 삭제
 */
window.clearBudgetDataFromSupabase = async function() {
    try {
        const orgId = CURRENT_ORG?.id;
        if (!orgId) {
            throw new Error('조직이 선택되지 않았습니다');
        }

        const { error } = await window.supabaseClient
            .from('financial_transactions')
            .delete()
            .eq('org_id', orgId);

        if (error) throw error;

        console.log('✅ 모든 거래 데이터 삭제 완료');
        BUDGET_TXNS = [];

    } catch (error) {
        console.error('❌ 데이터 삭제 실패:', error);
        throw error;
    }
};

/**
 * 증빙 누락 리스트 조회
 */
window.getMissingReceipts = async function() {
    try {
        const orgId = CURRENT_ORG?.id;
        if (!orgId) return [];

        const { data, error } = await window.supabaseClient
            .from('v_missing_receipts')
            .select('*')
            .eq('org_id', orgId)
            .order('date', { ascending: false });

        if (error) throw error;

        return data || [];

    } catch (error) {
        console.error('❌ 증빙 누락 조회 실패:', error);
        return [];
    }
};

/**
 * 월별 집계 조회
 */
window.getMonthlyFinancialSummary = async function() {
    try {
        const orgId = CURRENT_ORG?.id;
        if (!orgId) return [];

        const { data, error } = await window.supabaseClient
            .from('v_financial_monthly')
            .select('*')
            .eq('org_id', orgId)
            .order('month', { ascending: false });

        if (error) throw error;

        return data || [];

    } catch (error) {
        console.error('❌ 월별 집계 조회 실패:', error);
        return [];
    }
};

/**
 * 행사별 집계 조회
 */
window.getEventFinancialSummary = async function() {
    try {
        const orgId = CURRENT_ORG?.id;
        if (!orgId) return [];

        const { data, error } = await window.supabaseClient
            .from('v_financial_by_event')
            .select('*')
            .eq('org_id', orgId)
            .order('total_expense', { ascending: false });

        if (error) throw error;

        return data || [];

    } catch (error) {
        console.error('❌ 행사별 집계 조회 실패:', error);
        return [];
    }
};

const BUDGET_EVENT_ALIAS_GROUPS = [ // ✅ 수정
    ['졸업작품전시회', '졸업작품', '졸작', '졸업전시회', '졸업전시', '졸업 작품'], // ✅ 수정
    ['신입생오티', '신입생 OT', '오티', 'OT', '오리엔테이션', '새내기'], // ✅ 수정
    ['종강총회', '종강'], // ✅ 수정
    ['개강총회', '개강'], // ✅ 수정
    ['대동제', '축제'], // ✅ 수정
]; // ✅ 수정

function getBudgetEventAliases(eventName = '') { // ✅ 수정
    const normalized = typeof normalizeRagText === 'function' ? normalizeRagText(eventName) : String(eventName).toLowerCase(); // ✅ 수정
    if (!normalized) return []; // ✅ 수정
    for (const group of BUDGET_EVENT_ALIAS_GROUPS) { // ✅ 수정
        const normalizedGroup = group.map(item => (typeof normalizeRagText === 'function' ? normalizeRagText(item) : String(item).toLowerCase())); // ✅ 수정
        if (normalizedGroup.some(alias => alias === normalized || normalized.includes(alias) || alias.includes(normalized))) { // ✅ 수정
            return [...new Set([normalized, ...normalizedGroup])]; // ✅ 수정
        } // ✅ 수정
    } // ✅ 수정
    return [normalized]; // ✅ 수정
} // ✅ 수정

function getBudgetTxnSearchText(txn = {}) { // ✅ 수정
    const tagEvent = getBudgetEventFromTags(txn._rawData?.tags || []); // ✅ 수정
    return [txn.event, txn.name, txn.category, tagEvent, ...(txn.tags || [])].filter(Boolean).join(' '); // ✅ 수정
} // ✅ 수정

function txnMatchesBudgetEvent(txn, targetEventName) { // ✅ 수정
    if (!targetEventName) return true; // ✅ 수정
    const aliases = getBudgetEventAliases(targetEventName); // ✅ 수정
    const haystack = typeof normalizeRagText === 'function' ? normalizeRagText(getBudgetTxnSearchText(txn)) : getBudgetTxnSearchText(txn).toLowerCase(); // ✅ 수정
    return aliases.some(alias => alias.length >= 2 && haystack.includes(alias)); // ✅ 수정
} // ✅ 수정

function filterBudgetTxnsForEvent(txns = [], targetEventName) { // ✅ 수정
    if (!targetEventName) return txns; // ✅ 수정
    return txns.filter(txn => txnMatchesBudgetEvent(txn, targetEventName)); // ✅ 수정
} // ✅ 수정

function matchBudgetEventNameFromQuestion(question, txns = []) { // ✅ 수정
    const normalizedQuestion = typeof normalizeRagText === 'function' ? normalizeRagText(question) : String(question || '').toLowerCase(); // ✅ 수정
    const candidates = []; // ✅ 수정

    const inferred = typeof inferTargetEventFromQuestion === 'function' // ✅ 수정
        ? inferTargetEventFromQuestion(question, typeof extractKeywords === 'function' ? extractKeywords(question) : []) // ✅ 수정
        : null; // ✅ 수정
    if (inferred?.name) candidates.push(inferred.name); // ✅ 수정

    const eventNames = [...new Set(txns.map(txn => txn.event).filter(Boolean))]; // ✅ 수정
    eventNames.forEach(name => { // ✅ 수정
        const normalizedName = typeof normalizeRagText === 'function' ? normalizeRagText(name) : String(name).toLowerCase(); // ✅ 수정
        if (normalizedName.length < 2) return; // ✅ 수정
        if (normalizedQuestion.includes(normalizedName)) candidates.push(name); // ✅ 수정
    }); // ✅ 수정

    BUDGET_EVENT_ALIAS_GROUPS.forEach(group => { // ✅ 수정
        if (group.some(label => normalizedQuestion.includes(typeof normalizeRagText === 'function' ? normalizeRagText(label) : String(label).toLowerCase()))) { // ✅ 수정
            group.forEach(label => candidates.push(label)); // ✅ 수정
        } // ✅ 수정
    }); // ✅ 수정

    const uniqueCandidates = [...new Set(candidates.filter(Boolean))]; // ✅ 수정
    for (const name of uniqueCandidates) { // ✅ 수정
        if (filterBudgetTxnsForEvent(txns, name).length > 0) return name; // ✅ 수정
    } // ✅ 수정

    return uniqueCandidates[0] || null; // ✅ 수정
} // ✅ 수정

function mapFinancialRowsToBudgetTxns(rows = []) { // ✅ 수정
    return rows.map(ft => { // ✅ 수정
        const rawTags = Array.isArray(ft.tags) ? ft.tags : []; // ✅ 수정
        const eventFromId = ft.event_id ? (window.EVENTS || []).find(event => event.id === ft.event_id)?.name : ''; // ✅ 수정
        const eventName = eventFromId || inferBudgetEventName({ title: ft.title, category: ft.category, tags: rawTags }); // ✅ 수정
        return { // ✅ 수정
            id: ft.id, // ✅ 수정
            date: ft.date, // ✅ 수정
            name: ft.title, // ✅ 수정
            amount: ft.amount, // ✅ 수정
            type: ft.type, // ✅ 수정
            category: ft.category || '', // ✅ 수정
            event: eventName || '', // ✅ 수정
            method: ft.payment_method || '', // ✅ 수정
            proof: ft.receipt_id ? 'Y' : (ft.receipt_required ? 'N' : 'Y'), // ✅ 수정
            department: ft.dept_name || '', // ✅ 수정
            tags: getVisibleBudgetTags(rawTags), // ✅ 수정
            _rawData: ft // ✅ 수정
        }; // ✅ 수정
    }); // ✅ 수정
} // ✅ 수정

/**
 * AI 채팅용 예산 컨텍스트 생성 (financial_transactions 기반, 행사별 필터 지원)
 */
window.buildBudgetContextForQuestion = async function(question) { // ✅ 수정
    const orgId = CURRENT_ORG?.id || (typeof getCurrentOrgId === 'function' ? getCurrentOrgId() : null); // ✅ 수정
    if (!orgId || !window.supabaseClient) return ''; // ✅ 수정

    if ((!BUDGET_TXNS || !BUDGET_TXNS.length) && typeof window.loadBudgetFromSupabase === 'function') { // ✅ 수정
        await window.loadBudgetFromSupabase(); // ✅ 수정
    } // ✅ 수정

    let txns = Array.isArray(BUDGET_TXNS) ? [...BUDGET_TXNS] : []; // ✅ 수정
    if (!txns.length) { // ✅ 수정
        const { data, error } = await window.supabaseClient // ✅ 수정
            .from('financial_transactions') // ✅ 수정
            .select('id, org_id, event_id, date, type, amount, title, category, dept_name, tags, payment_method, receipt_required, receipt_id') // ✅ 수정
            .eq('org_id', orgId) // ✅ 수정
            .order('date', { ascending: false }) // ✅ 수정
            .limit(500); // ✅ 수정
        if (error) throw error; // ✅ 수정
        txns = mapFinancialRowsToBudgetTxns(data || []); // ✅ 수정
    } // ✅ 수정

    if (!txns.length) { // ✅ 수정
        return `\n\n# 💰 재무 현황\n- 등록된 예산/거래 데이터가 없습니다.\n- **예산 관리** 탭에서 표준 예산 엑셀을 업로드하면 행사별 지출을 답변할 수 있습니다.\n- 인박스에 올린 엑셀 파일과 별개로, 예산 탭 업로드 데이터가 AI 재무 답변의 기준입니다.`; // ✅ 수정
    } // ✅ 수정

    const targetEventName = matchBudgetEventNameFromQuestion(question, txns); // ✅ 수정
    const scopedTxns = filterBudgetTxnsForEvent(txns, targetEventName); // ✅ 수정
    const registeredEventNames = [...new Set(txns.map(txn => txn.event).filter(Boolean))].sort(); // ✅ 수정

    const summary = typeof computeBudgetSummary === 'function' // ✅ 수정
        ? computeBudgetSummary(scopedTxns) // ✅ 수정
        : { totalIncome: 0, totalExpense: 0, balance: 0, byEvent: {} }; // ✅ 수정

    let context = targetEventName // ✅ 수정
        ? `\n\n# 💰 재무 현황 — "${targetEventName}" 행사 (예산 DB 기준)` // ✅ 수정
        : `\n\n# 💰 재무 현황 (조직 전체, 예산 DB 기준)`; // ✅ 수정

    context += `\n- 총 수입: ${Number(summary.totalIncome || 0).toLocaleString()}원`; // ✅ 수정
    context += `\n- 총 지출: ${Number(summary.totalExpense || 0).toLocaleString()}원`; // ✅ 수정
    context += `\n- 잔액: ${Number(summary.balance || 0).toLocaleString()}원`; // ✅ 수정
    context += `\n- 거래 건수: ${scopedTxns.length}건`; // ✅ 수정

    if (!targetEventName && summary.byEvent && Object.keys(summary.byEvent).length > 0) { // ✅ 수정
        context += `\n\n## 행사별 지출 집계\n${Object.entries(summary.byEvent).sort((a, b) => b[1] - a[1]).map(([eventName, amount]) => `- ${eventName}: ${Number(amount).toLocaleString()}원`).join('\n')}`; // ✅ 수정
    } // ✅ 수정

    if (scopedTxns.length > 0) { // ✅ 수정
        context += `\n\n## 관련 거래 내역 (최대 15건)\n${scopedTxns.slice(0, 15).map(txn => `- ${txn.date}: ${txn.name} (${txn.type === 'INCOME' ? '수입' : '지출'} ${Number(txn.amount).toLocaleString()}원${txn.category ? `, ${txn.category}` : ''}${txn.event ? `, 행사:${txn.event}` : ''})`).join('\n')}`; // ✅ 수정
    } else if (targetEventName) { // ✅ 수정
        context += `\n\n⚠️ "${targetEventName}"(및 유사 명칭)에 해당하는 거래가 예산 DB에서 찾히지 않았습니다.`; // ✅ 수정
        if (registeredEventNames.length) { // ✅ 수정
            context += `\n- 예산 DB에 등록된 행사명: ${registeredEventNames.join(', ')}`; // ✅ 수정
            context += `\n- 엑셀 **행사명** 컬럼이 위 이름과 다르면 AI가 매칭하지 못할 수 있습니다.`; // ✅ 수정
        } else { // ✅ 수정
            context += `\n- 거래는 ${txns.length}건 있으나 **행사명**이 비어 있습니다. 엑셀 행사명 컬럼을 채운 뒤 다시 업로드해 주세요.`; // ✅ 수정
        } // ✅ 수정
    } // ✅ 수정

    context += `\n\n(데이터 출처: 예산 관리 → financial_transactions, 전체 ${txns.length}건. 인박스/RAG 엑셀 검색과 별도입니다.)`; // ✅ 수정
    console.log(`💰 예산 DB 컨텍스트: ${scopedTxns.length}/${txns.length}건${targetEventName ? `, 행사="${targetEventName}"` : ''}`, registeredEventNames); // ✅ 수정
    return context; // ✅ 수정
}; // ✅ 수정
