// ==================== BUDGET MANAGEMENT RENDERING & LOGIC ====================

function renderBudgetView() {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let y = currentYear; y >= currentYear - 10; y--) years.push(y);
    const hasImported = (BUDGET_TXNS || []).length > 0;
    
    return `
        <div class="max-w-6xl mx-auto space-y-6">
            <div class="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                <div class="p-6 border-b bg-gradient-to-r from-gray-50 to-white">
                    <div class="flex items-start justify-between gap-4 flex-wrap">
                        <div>
                            <h3 class="text-lg font-bold text-gray-900">표준 예산 엑셀 업로드</h3>
                            <p class="text-sm text-gray-600 mt-1">엑셀 파일을 업로드해보세요! 자동으로 요약/집계해 드립니다.</p>
                        </div>
                        <div class="flex items-center gap-3">
                            <label class="text-sm font-semibold text-gray-600">연도</label>
                            <select id="budget-year" onchange="setBudgetYear(this.value)" class="px-4 py-2 rounded-lg border-2 border-gray-200 focus:border-primary outline-none bg-white">
                                ${years.map(y => `<option value="${y}" ${String(y) === String(BUDGET_SELECTED_YEAR) ? 'selected' : ''}>${y}년</option>`).join('')}
                            </select>
                            <button onclick="downloadBudgetTemplate()" class="px-4 py-2 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-semibold">템플릿 다운로드</button>
                            <label class="px-4 py-2 rounded-lg bg-primary text-white hover:bg-primary-dark text-sm font-semibold cursor-pointer">
                                엑셀 업로드
                                <input id="budget-upload" type="file" accept=".xlsx,.xls" class="hidden" onchange="handleBudgetExcelUpload(event)" />
                            </label>
                        </div>
                    </div>
                    <div class="mt-4 flex items-center justify-between gap-3 flex-wrap">
                        <div class="text-xs text-gray-500" id="budget-import-status">${BUDGET_IMPORT_STATUS || ''}</div>
                        <div class="flex items-center gap-2">
                            <button onclick="setBudgetViewMode('summary')" class="px-3 py-2 rounded-lg text-xs font-semibold border ${BUDGET_VIEW_MODE === 'summary' ? 'bg-primary text-white' : 'bg-white text-gray-700'}">요약</button>
                            <button onclick="setBudgetViewMode('table')" class="px-3 py-2 rounded-lg text-xs font-semibold border ${BUDGET_VIEW_MODE === 'table' ? 'bg-primary text-white' : 'bg-white text-gray-700'}">거래내역</button>
                            <button onclick="exportBudgetToExcel()" class="px-3 py-2 rounded-lg text-xs font-semibold border border-gray-200 ${hasImported ? '' : 'opacity-50 pointer-events-none'}">엑셀로 내보내기</button>
                            <button onclick="clearBudgetData()" class="px-3 py-2 rounded-lg text-xs font-semibold border border-red-200 text-red-700 ${hasImported ? '' : 'opacity-50 pointer-events-none'}">초기화</button>
                        </div>
                    </div>
                </div>
                <div class="p-6">
                    ${hasImported ? renderBudgetImportedView() : `<div class="text-center py-20 bg-gray-50 rounded-xl border border-gray-200">${icon('inbox', 48, 'mx-auto opacity-20 text-gray-400')}<p class="text-gray-500 font-bold mt-4">아직 업로드된 데이터가 없습니다.</p></div>`}
                </div>
            </div>
        </div>
    `;
}

function renderBudgetImportedView() {
    const summary = computeBudgetSummary(BUDGET_TXNS);
    
    if (BUDGET_VIEW_MODE === 'summary') {
        return `
            <div class="space-y-8">
                <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div class="bg-primary-50 p-6 rounded-2xl border border-primary-100 shadow-sm">
                        <p class="text-xs text-primary-700 font-black mb-1 uppercase tracking-wider">총 수입</p>
                        <p class="text-2xl font-black text-primary-900">${formatAmount(summary.totalIncome)}원</p>
                    </div>
                    <div class="bg-red-50 p-6 rounded-2xl border border-red-100 shadow-sm">
                        <p class="text-xs text-red-700 font-black mb-1 uppercase tracking-wider">총 지출</p>
                        <p class="text-2xl font-black text-red-900">${formatAmount(summary.totalExpense)}원</p>
                    </div>
                    <div class="bg-emerald-50 p-6 rounded-2xl border border-emerald-100 shadow-sm">
                        <p class="text-xs text-emerald-700 font-black mb-1 uppercase tracking-wider">잔액</p>
                        <p class="text-2xl font-black text-emerald-900">${formatAmount(summary.balance)}원</p>
                    </div>
                    <div class="bg-amber-50 p-6 rounded-2xl border border-amber-100 shadow-sm">
                        <p class="text-xs text-amber-700 font-black mb-1 uppercase tracking-wider">증빙 누락</p>
                        <p class="text-2xl font-black text-amber-900">${summary.missingProofCount}건</p>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div class="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
                        <h4 class="font-bold text-gray-900 mb-4 flex items-center gap-2">${icon('calendar', 18)} 행사별 집계</h4>
                        <div class="space-y-3">
                            ${Object.entries(summary.byEvent).sort((a,b) => b[1]-a[1]).slice(0, 5).map(([event, amount]) => `
                                <div>
                                    <div class="flex justify-between text-sm mb-1">
                                        <span class="font-medium text-gray-700">${escapeHtml(event)}</span>
                                        <span class="font-bold text-gray-900">${formatAmount(amount)}원</span>
                                    </div>
                                    <div class="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                        <div class="h-full bg-primary" style="width: ${Math.min(100, (amount / summary.totalExpense) * 100)}%"></div>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                    <div class="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
                        <h4 class="font-bold text-gray-900 mb-4 flex items-center gap-2">${icon('folder', 18)} 태그별 집계</h4>
                        <div class="flex flex-wrap gap-2">
                            ${Object.entries(summary.byTag).sort((a,b) => b[1]-a[1]).map(([tag, amount]) => `
                                <div class="px-4 py-2 bg-gray-50 rounded-xl border border-gray-100">
                                    <p class="text-[10px] text-gray-400 font-bold uppercase mb-0.5">${escapeHtml(tag)}</p>
                                    <p class="text-sm font-black text-gray-900">${formatAmount(amount)}원</p>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
            </div>
        `;
    } else {
        return renderBudgetTable(summary);
    }
}

function renderBudgetTable(summary) {
    let filtered = BUDGET_TXNS.filter(t => {
        if (BUDGET_FILTERS.search && !t.name.includes(BUDGET_FILTERS.search) && !t.event.includes(BUDGET_FILTERS.search)) return false;
        if (BUDGET_FILTERS.event && t.event !== BUDGET_FILTERS.event) return false;
        if (BUDGET_FILTERS.type && t.type !== BUDGET_FILTERS.type) return false;
        if (BUDGET_FILTERS.category && t.category !== BUDGET_FILTERS.category) return false;
        if (BUDGET_FILTERS.tag && !(t.tags || []).includes(BUDGET_FILTERS.tag)) return false;
        if (BUDGET_FILTERS.proofMissingOnly && t.proof === 'Y') return false;
        return true;
    });

    const totalPages = Math.ceil(filtered.length / BUDGET_TABLE_PAGE_SIZE);
    const startIdx = (BUDGET_TABLE_PAGE - 1) * BUDGET_TABLE_PAGE_SIZE;
    const pageTxns = filtered.slice(startIdx, startIdx + BUDGET_TABLE_PAGE_SIZE);

    const expenseCount = filtered.filter(t => t.type === 'EXPENSE').length;
    const incomeCount = filtered.filter(t => t.type === 'INCOME').length;

    const events = [...new Set(BUDGET_TXNS.map(t => t.event))].filter(Boolean).sort();
    const categories = [...new Set(BUDGET_TXNS.map(t => t.category))].filter(Boolean).sort();
    const allTags = [...new Set(BUDGET_TXNS.flatMap(t => t.tags || []))].filter(Boolean).sort();

    return `
        <div class="space-y-4">
            <div class="flex items-center justify-between gap-4 flex-wrap">
                <div class="flex items-center gap-4 bg-gray-50 px-4 py-2 rounded-xl border border-gray-100">
                    <span class="text-xs font-bold text-gray-500 uppercase">결과: <span class="text-primary">${filtered.length}</span>건</span>
                    <div class="w-px h-3 bg-gray-200"></div>
                    <span class="text-xs font-bold text-red-500 uppercase">지출: ${expenseCount}건</span>
                    <span class="text-xs font-bold text-primary-600 uppercase">수입: ${incomeCount}건</span>
                </div>
                
                <div class="flex items-center gap-2">
                    <div class="relative min-w-[200px]">
                        <input 
                            type="text" 
                            placeholder="내역/행사 검색..." 
                            value="${BUDGET_SEARCH_DRAFT}"
                            oninput="BUDGET_SEARCH_DRAFT = this.value"
                            onkeydown="if(event.key==='Enter') applyBudgetSearch()"
                            class="w-full pl-9 pr-4 py-2 text-sm border-gray-200 rounded-xl focus:ring-primary focus:border-primary"
                        />
                        <div class="absolute left-3 top-2.5 text-gray-400">${icon('search', 14)}</div>
                    </div>
                    <button onclick="applyBudgetSearch()" class="px-4 py-2 bg-primary text-white text-sm font-bold rounded-xl hover:bg-primary-dark transition shadow-sm">검색</button>
                    ${BUDGET_FILTERS.search ? `<button onclick="clearBudgetSearch()" class="p-2 text-gray-400 hover:text-red-500 rounded-lg">${icon('x', 18)}</button>` : ''}
                </div>
            </div>

            <div class="flex items-center gap-2 flex-wrap">
                <select onchange="setBudgetFilter('event', this.value)" class="text-xs border-gray-200 rounded-lg px-3 py-1.5 focus:ring-primary focus:border-primary">
                    <option value="">모든 행사</option>
                    ${events.map(e => `<option value="${e}" ${BUDGET_FILTERS.event === e ? 'selected' : ''}>${e}</option>`).join('')}
                </select>
                <select onchange="setBudgetFilter('type', this.value)" class="text-xs border-gray-200 rounded-lg px-3 py-1.5 focus:ring-primary focus:border-primary">
                    <option value="">수입/지출</option>
                    <option value="INCOME" ${BUDGET_FILTERS.type === 'INCOME' ? 'selected' : ''}>수입만</option>
                    <option value="EXPENSE" ${BUDGET_FILTERS.type === 'EXPENSE' ? 'selected' : ''}>지출만</option>
                </select>
                <select onchange="setBudgetFilter('tag', this.value)" class="text-xs border-gray-200 rounded-lg px-3 py-1.5 focus:ring-primary focus:border-primary">
                    <option value="">모든 태그</option>
                    ${allTags.map(t => `<option value="${t}" ${BUDGET_FILTERS.tag === t ? 'selected' : ''}>${t}</option>`).join('')}
                </select>
                <label class="flex items-center gap-2 text-xs font-bold text-gray-600 ml-2 cursor-pointer">
                    <input type="checkbox" ${BUDGET_FILTERS.proofMissingOnly ? 'checked' : ''} onchange="setBudgetFilter('proofMissingOnly', this.checked)" class="rounded text-primary focus:ring-primary" />
                    증빙누락만 보기
                </label>
            </div>

            <div class="relative bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
                <div class="overflow-x-auto max-h-[500px] scrollbar-hide">
                    <table class="w-full text-left border-collapse min-w-[1000px]">
                        <thead class="sticky top-0 z-10 bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th class="px-4 py-3 text-[10px] font-black text-gray-400 uppercase tracking-widest">일자</th>
                                <th class="px-4 py-3 text-[10px] font-black text-gray-400 uppercase tracking-widest">거래내역</th>
                                <th class="px-4 py-3 text-[10px] font-black text-gray-400 uppercase tracking-widest">지출금액</th>
                                <th class="px-4 py-3 text-[10px] font-black text-gray-400 uppercase tracking-widest">수입금액</th>
                                <th class="px-4 py-3 text-[10px] font-black text-gray-400 uppercase tracking-widest">행사명</th>
                                <th class="px-4 py-3 text-[10px] font-black text-gray-400 uppercase tracking-widest">태그</th>
                                <th class="px-4 py-3 text-[10px] font-black text-gray-400 uppercase tracking-widest text-center">증빙</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-gray-50">
                            ${pageTxns.map((t, idx) => `
                                <tr class="${idx % 2 === 1 ? 'bg-gray-50/30' : 'bg-white'} hover:bg-primary-50/30 transition-colors">
                                    <td class="px-4 py-3.5 text-xs text-gray-500 tabular-nums">${t.date || '-'}</td>
                                    <td class="px-4 py-3.5">
                                        <div class="text-sm font-bold text-gray-900">${escapeHtml(t.name)}</div>
                                        <div class="text-[10px] text-gray-400">${escapeHtml(t.category || '-')} | ${escapeHtml(t.method || '-')}</div>
                                    </td>
                                    <td class="px-4 py-3.5 text-sm font-black text-red-600 tabular-nums">${t.type === 'EXPENSE' ? formatAmount(t.amount) : ''}</td>
                                    <td class="px-4 py-3.5 text-sm font-black text-primary tabular-nums">${t.type === 'INCOME' ? formatAmount(t.amount) : ''}</td>
                                    <td class="px-4 py-3.5">
                                        <span class="text-xs font-medium text-gray-600 bg-gray-100 px-2 py-1 rounded-md">${escapeHtml(t.event || '공통')}</span>
                                    </td>
                                    <td class="px-4 py-3.5">
                                        <div class="flex flex-wrap gap-1">
                                            ${(t.tags || []).map(tag => `<span class="text-[9px] font-bold px-1.5 py-0.5 bg-primary-50 text-primary-600 rounded-md border border-primary-100">${escapeHtml(tag)}</span>`).join('')}
                                        </div>
                                    </td>
                                    <td class="px-4 py-3.5 text-center">
                                        <span class="inline-flex items-center justify-center w-6 h-6 rounded-full ${t.proof === 'Y' ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'} text-[10px] font-black">
                                            ${t.proof === 'Y' ? 'Y' : 'N'}
                                        </span>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>

                ${totalPages > 1 ? `
                    <div class="p-4 border-t border-gray-100 bg-gray-50/50 flex items-center justify-between">
                        <p class="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Page ${BUDGET_TABLE_PAGE} of ${totalPages}</p>
                        <div class="flex items-center gap-1">
                            <button onclick="changeBudgetPage(${BUDGET_TABLE_PAGE - 1})" ${BUDGET_TABLE_PAGE === 1 ? 'disabled' : ''} class="p-2 border border-gray-200 rounded-lg hover:bg-white disabled:opacity-30">
                                ${icon('chevronLeft', 14)}
                            </button>
                            <button onclick="changeBudgetPage(${BUDGET_TABLE_PAGE + 1})" ${BUDGET_TABLE_PAGE === totalPages ? 'disabled' : ''} class="p-2 border border-gray-200 rounded-lg hover:bg-white disabled:opacity-30">
                                ${icon('chevronRight', 14)}
                            </button>
                        </div>
                    </div>
                ` : ''}
            </div>
        </div>
    `;
}

async function handleBudgetExcelUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    BUDGET_IMPORT_STATUS = `"${file.name}" 분석 중...`;
    renderMainContent();

    try {
        const data = await file.arrayBuffer();
        const workbook = XLSX.read(data, { type: 'array', cellDates: true });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // 엑셀 시리얼 날짜를 사람이 읽을 수 있는 형식으로 변환하는 헬퍼
        const formatExcelDate = (val) => {
            if (!val) return '';
            if (val instanceof Date) {
                return `${val.getFullYear()}.${val.getMonth() + 1}.${val.getDate()}`;
            }
            if (typeof val === 'number' && val > 40000) {
                // 엑셀 시리얼 날짜 처리
                const d = new Date((val - 25569) * 86400 * 1000);
                return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
            }
            return String(val);
        };

        const json = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '', blankrows: false }); // ✅ 수정

        if (json.length < 1) throw new Error('데이터가 없는 빈 파일입니다.');

        // 진짜 헤더가 있는 줄 찾기
        let headerRowIdx = -1;
        for (let i = 0; i < Math.min(json.length, 10); i++) {
            const row = json[i];
            const hasDate = row.some(cell => /일자|날짜|date/i.test(String(cell || '')));
            const hasAmount = row.some(cell => /^금액$|^금액\(|합계|가액|amount/i.test(String(cell || '')));
            if (hasDate && hasAmount) {
                headerRowIdx = i;
                break;
            }
        }

        if (headerRowIdx === -1) headerRowIdx = 0;

        const rawHeaders = json[headerRowIdx];
        const rows = json.slice(headerRowIdx + 1);
        const headerMap = {};
        rawHeaders.forEach((h, i) => {
            const normalized = normalizeHeader(String(h || ''));
            if (normalized) headerMap[normalized] = i;
        });
        
        // 🐛 디버깅: 헤더 매핑 확인
        console.log('📊 엑셀 헤더 원본:', rawHeaders);
        console.log('🔍 헤더 매핑 결과:', headerMap);
        console.log('✅ 태그 컬럼 인식:', headerMap['tags'] !== undefined ? `있음 (${headerMap['tags']}번째 컬럼)` : '없음 ❌');

        const required = ['date', 'name', 'amount'];
        const missing = required.filter(r => headerMap[r] === undefined);
        if (missing.length > 0) {
            const missingNames = missing.map(m => {
                if (m === 'date') return '일자';
                if (m === 'name') return '거래내역';
                if (m === 'amount') return '금액';
                return m;
            });
            throw new Error(`필수 항목을 찾을 수 없습니다: ${missingNames.join(', ')}`);
        }

        BUDGET_IMPORT_STATUS = `데이터를 정리하고 있습니다...`;
        renderMainContent();

        setTimeout(() => {
            const carryValues = {}; // ✅ 수정
            const getCellText = (row, key) => { // ✅ 수정
                if (headerMap[key] === undefined) return ''; // ✅ 수정
                return String(row[headerMap[key]] || '').trim(); // ✅ 수정
            }; // ✅ 수정
            const getCarryText = (row, key) => { // ✅ 수정
                const value = getCellText(row, key); // ✅ 수정
                if (value) { // ✅ 수정
                    carryValues[key] = value; // ✅ 수정
                    return value; // ✅ 수정
                } // ✅ 수정
                return carryValues[key] || ''; // ✅ 수정
            }; // ✅ 수정
            const inferEventName = (row) => { // ✅ 수정
                const directEvent = getCellText(row, 'event'); // ✅ 수정
                const explicitEvent = directEvent || getCarryText(row, 'event'); // ✅ 수정
                const source = `${getCellText(row, 'name')} ${getCellText(row, 'category')} ${getCellText(row, 'tags')}`; // ✅ 수정
                const matchedEvent = (window.EVENTS || []).find(event => event?.name && source.includes(event.name)); // ✅ 수정
                const keywordEvent = source.match(/졸업작품전시회|졸업전시회|졸업작품|졸작|개강총회|종강총회|대면식|대동제|축제|체육대회|새내기|오리엔테이션|OT|MT|엠티|총회|회의/u)?.[0] || ''; // ✅ 수정
                if (directEvent && directEvent !== '공통') return directEvent; // ✅ 수정
                if (matchedEvent?.name) return matchedEvent.name; // ✅ 수정
                if (keywordEvent && explicitEvent === '공통') return keywordEvent; // ✅ 수정
                return explicitEvent || keywordEvent || ''; // ✅ 수정
            }; // ✅ 수정

            const txns = rows.map((row) => {
                const amountVal = String(row[headerMap['amount']] || '0').replace(/[^0-9.-]+/g, '');
                const amount = Math.abs(Number(amountVal));
                
                // 수입/지출 판별 로직
                let type = 'EXPENSE';
                if (headerMap['type'] !== undefined) {
                    const typeStr = String(row[headerMap['type']] || '').toUpperCase();
                    if (typeStr.includes('수입') || typeStr.includes('INCOME') || typeStr.includes('입금')) type = 'INCOME';
                }
                
                const txn = {
                    date: formatExcelDate(row[headerMap['date']]),
                    name: String(row[headerMap['name']] || '').trim(),
                    amount: amount,
                    type: type,
                    category: row[headerMap['category']] || '',
                    event: inferEventName(row), // ✅ 수정
                    method: row[headerMap['method']] || '',
                    proof: (String(row[headerMap['proof']] || '').toUpperCase().includes('Y')) ? 'Y' : 'N',
                    department: row[headerMap['department']] ? String(row[headerMap['department']]).trim() : '',
                    tags: []
                };

                if (headerMap['tags'] !== undefined) {
                    const tagStr = String(row[headerMap['tags']] || '');
                    txn.tags = tagStr.split(/[,,|/]/).map(t => t.trim().replace(/^#/, '')).filter(Boolean);
                }

                if (txn.tags.length === 0) txn.tags = autoTagsForTxn(txn);

                return txn;
            }).filter(t => t.name && !isNaN(t.amount) && t.amount > 0);

            if (txns.length === 0) {
                BUDGET_IMPORT_STATUS = '불러올 수 있는 유효한 데이터가 없습니다.';
            } else {
                BUDGET_TXNS = txns;
                BUDGET_IMPORT_STATUS = `✅ ${txns.length}건의 데이터를 성공적으로 분석했습니다!`;
                BUDGET_VIEW_MODE = 'summary';
                saveBudgetToLocal();
            }
            renderMainContent();
            
            setTimeout(() => {
                BUDGET_IMPORT_STATUS = '';
                if (activeTab === 'budget') renderMainContent();
            }, 3000);
        }, 800);

    } catch (err) {
        console.error(err);
        BUDGET_IMPORT_STATUS = `❌ 오류: ${err.message}`;
        renderMainContent();
    }
}

function normalizeHeader(h) {
    h = h.trim().replace(/\s+/g, '');
    if (/^일자$|^날짜$|date/i.test(h)) return 'date';
    if (/^내역$|^적요$|^거래내역$|name|item/i.test(h)) return 'name';
    if (/^금액$|^합계$|^amount$/i.test(h)) return 'amount';
    if (/행사명|행사|사업명|프로그램|프로젝트|event/i.test(h)) return 'event'; // ✅ 수정
    if (/수입지출|구분|유형|type/i.test(h)) return 'type';
    if (/항목|분류|category/i.test(h)) return 'category';
    if (/결제|수단|method/i.test(h)) return 'method';
    if (/증빙|proof/i.test(h)) return 'proof';
    if (/태그|tags/i.test(h)) return 'tags';
    if (/^부서$|^담당$|^국$|^팀$|department|dept/i.test(h)) return 'department';
    return null;
}

function autoTagsForTxn(t) {
    const tags = [];
    const n = t.name + ' ' + (t.category || '');
    if (n.includes('식대') || n.includes('식사') || n.includes('회식') || n.includes('카페') || n.includes('다과')) tags.push('식비');
    if (n.includes('인쇄') || n.includes('포스터') || n.includes('현수막') || n.includes('배너')) tags.push('홍보');
    if (n.includes('대여') || n.includes('임차')) tags.push('임차료');
    if (n.includes('사무') || n.includes('볼펜') || n.includes('용지')) tags.push('운영');
    if (t.event) tags.push('행사비');
    return tags;
}

function computeBudgetSummary(txns) {
    let income = 0, expense = 0, missing = 0;
    const byEvent = {};
    const byTag = {};
    const byDepartment = {};

    txns.forEach(t => {
        if (t.type === 'INCOME') {
            income += t.amount;
            // 수입도 부서별로 집계
            if (t.department) {
                if (!byDepartment[t.department]) {
                    byDepartment[t.department] = { income: 0, expense: 0 };
                }
                byDepartment[t.department].income += t.amount;
            }
        } else {
            expense += t.amount;
            const event = t.event || '공통';
            byEvent[event] = (byEvent[event] || 0) + t.amount;
            (t.tags || []).forEach(tag => {
                byTag[tag] = (byTag[tag] || 0) + t.amount;
            });
            // 지출 부서별 집계
            if (t.department) {
                if (!byDepartment[t.department]) {
                    byDepartment[t.department] = { income: 0, expense: 0 };
                }
                byDepartment[t.department].expense += t.amount;
            }
        }
        if (t.proof !== 'Y' && t.type === 'EXPENSE') missing++;
    });

    return { 
        totalIncome: income, 
        totalExpense: expense, 
        balance: income - expense, 
        missingProofCount: missing,
        byEvent,
        byTag,
        byDepartment
    };
}

// ✅ Supabase 연동으로 변경
async function saveBudgetToLocal() {
    // 로컬스토리지도 백업용으로 유지
    localStorage.setItem(`asso_budget_${BUDGET_SELECTED_YEAR}`, JSON.stringify(BUDGET_TXNS));
    
    // Supabase에 저장
    try {
        await window.saveBudgetToSupabase(BUDGET_TXNS);
    } catch (error) {
        alert(`데이터 저장 실패: ${error.message}`);
    }
}

async function loadBudgetFromLocal() {
    // Supabase에서 로드
    await window.loadBudgetFromSupabase();
    
    // 로컬스토리지 백업도 갱신
    localStorage.setItem(`asso_budget_${BUDGET_SELECTED_YEAR}`, JSON.stringify(BUDGET_TXNS));
}

async function clearBudgetData() {
    if (!confirm('현재 연도의 모든 데이터를 삭제하시겠습니까?')) return;
    
    try {
        await window.clearBudgetDataFromSupabase();
        BUDGET_TXNS = [];
        localStorage.removeItem(`asso_budget_${BUDGET_SELECTED_YEAR}`);
        renderMainContent();
    } catch (error) {
        alert(`데이터 삭제 실패: ${error.message}`);
    }
}

function setBudgetFilter(key, value) {
    BUDGET_FILTERS[key] = value;
    BUDGET_TABLE_PAGE = 1;
    renderMainContent();
}

function applyBudgetSearch() {
    BUDGET_FILTERS.search = BUDGET_SEARCH_DRAFT;
    BUDGET_TABLE_PAGE = 1;
    renderMainContent();
}

function clearBudgetSearch() {
    BUDGET_SEARCH_DRAFT = '';
    BUDGET_FILTERS.search = '';
    BUDGET_TABLE_PAGE = 1;
    renderMainContent();
}

function changeBudgetPage(page) {
    BUDGET_TABLE_PAGE = page;
    renderMainContent();
}

function downloadBudgetTemplate() {
    const headers = ['일자', '거래내역', '금액', '수입지출(수입/지출)', '항목', '행사명', '결제수단', '증빙(Y/N)', '태그'];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers]);
    XLSX.utils.book_append_sheet(wb, ws, 'Template');
    XLSX.writeFile(wb, `assoai_budget_template.xlsx`);
}

function exportBudgetToExcel() {
    if (!BUDGET_TXNS.length) return;
    const headers = ['일자', '거래내역', '금액', '수입지출', '항목', '행사명', '결제수단', '증빙', '태그'];
    const rows = BUDGET_TXNS.map(t => [
        t.date, t.name, t.amount, t.type === 'INCOME' ? '수입' : '지출', t.category, t.event, t.method, t.proof, (t.tags || []).join(', ')
    ]);
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, 'Budget');
    XLSX.writeFile(wb, `assoai_budget_${BUDGET_SELECTED_YEAR}.xlsx`);
}

async function setBudgetYear(year) {
    BUDGET_SELECTED_YEAR = Number(year);
    await loadBudgetFromLocal();
    renderMainContent();
}

function setBudgetViewMode(mode) {
    BUDGET_VIEW_MODE = mode;
    renderMainContent();
}
