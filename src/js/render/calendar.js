// ==================== 학사일정 렌더링 ====================

// 🎌 한국 공휴일 하드코딩 (매년 반복)
function getKoreanHolidays(year) {
    const holidays = [
        // 양력 공휴일
        { name: '신정', date: `${year}-01-01`, type: 'HOLIDAY' },
        { name: '삼일절', date: `${year}-03-01`, type: 'HOLIDAY' },
        { name: '어린이날', date: `${year}-05-05`, type: 'HOLIDAY' },
        { name: '현충일', date: `${year}-06-06`, type: 'HOLIDAY' },
        { name: '광복절', date: `${year}-08-15`, type: 'HOLIDAY' },
        { name: '개천절', date: `${year}-10-03`, type: 'HOLIDAY' },
        { name: '한글날', date: `${year}-10-09`, type: 'HOLIDAY' },
        { name: '성탄절', date: `${year}-12-25`, type: 'HOLIDAY' },
    ];
    
    // 음력 공휴일 (간단 버전 - 2025년 예시)
    if (year === 2025) {
        holidays.push(
            { name: '설날 연휴', date: '2025-01-28', type: 'HOLIDAY' },
            { name: '설날', date: '2025-01-29', type: 'HOLIDAY' },
            { name: '설날 연휴', date: '2025-01-30', type: 'HOLIDAY' },
            { name: '석가탄신일', date: '2025-05-05', type: 'HOLIDAY' },
            { name: '추석 연휴', date: '2025-10-05', type: 'HOLIDAY' },
            { name: '추석', date: '2025-10-06', type: 'HOLIDAY' },
            { name: '추석 연휴', date: '2025-10-07', type: 'HOLIDAY' }
        );
    }
    
    return holidays.map(h => ({
        id: `holiday_${h.date}`,
        name: h.name,
        start_date: h.date,
        end_date: h.date,
        event_type: h.type,
        is_template: true,
        editable: false,
        color: '#f59e0b',
        icon: '☀️',
        __isHoliday: true  // 하드코딩된 공휴일 표시
    }));
}

// 이벤트 타입별 정보 (기존 DB의 event_type 사용)
const EVENT_TYPE_INFO = {
    'ORIENTATION': { label: '학사', color: 'blue', icon: 'book' },
    'GENERAL_MEETING': { label: '총회', color: 'purple', icon: 'users' },
    'GRADUATION': { label: '졸업식', color: 'indigo', icon: 'award' },
    'MEETING': { label: '회의/시험', color: 'red', icon: 'alert-circle' },
    'FESTIVAL': { label: '축제', color: 'pink', icon: 'music' },
    'HOLIDAY': { label: '공휴일', color: 'amber', icon: 'sun' },
    'WORKSHOP': { label: '워크샵', color: 'emerald', icon: 'home' },
    'ELECTION': { label: '선거', color: 'violet', icon: 'check' },
    'OTHER': { label: '기타', color: 'gray', icon: 'star' }
};

// 학사일정 메인 렌더링
function renderCalendar() {
    // 현재 월의 이벤트 로드
    loadCurrentMonthEvents();
    
    return `
        <div class="h-full flex flex-col bg-gray-50">
            <!-- 헤더 -->
            <div class="bg-white border-b border-gray-200 px-6 py-5">
                <div class="flex items-center justify-between mb-4">
                    <div>
                        <h1 class="text-2xl font-black text-gray-900 flex items-center gap-2">
                            ${icon('calendar', 28)}
                            학사일정
                        </h1>
                        <p class="text-sm text-gray-500 mt-1">학교 공식 일정과 학생회 행사를 확인하세요</p>
                    </div>
                    <button 
                        onclick="openAddEventModal()" 
                        class="px-5 py-2.5 bg-gradient-to-br from-primary to-primary-light text-white rounded-xl text-sm font-bold hover:shadow-xl transition-all flex items-center gap-2">
                        ${icon('plus', 18)} 일정 추가
                    </button>
                </div>
                
                <!-- 타입 필터 -->
                <div class="flex flex-wrap gap-2" id="calendar-type-filters">
                    ${renderTypeFilters()}
                </div>
            </div>
            
            <!-- 달력 영역 -->
            <div class="flex-1 overflow-y-auto p-6">
                <div class="max-w-7xl mx-auto">
                    <div id="calendar-view">
                        ${renderMonthView()}
                    </div>
                </div>
            </div>
        </div>
    `;
}

// 타입 필터 렌더링
function renderTypeFilters() {
    return Object.entries(EVENT_TYPE_INFO).map(([type, info]) => {
        const isActive = CALENDAR_SELECTED_TYPES.includes(type);
        return `
            <button 
                onclick="toggleEventType('${type}')"
                class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    isActive 
                        ? `bg-${info.color}-100 text-${info.color}-700 border-2 border-${info.color}-300` 
                        : 'bg-gray-100 text-gray-400 border-2 border-gray-200 hover:border-gray-300'
                }">
                ${icon(info.icon, 14)} ${info.label}
            </button>
        `;
    }).join('');
}

// 로컬 스토리지에서 캐시 복원 (페이지 로드 시 즉시 표시)
function restoreCalendarCache() {
    try {
        const cached = localStorage.getItem('calendar_cache');
        if (!cached) {
            // 캐시 없으면 공휴일만이라도 표시
            const holidays = getKoreanHolidays(CALENDAR_YEAR);
            const cacheKey = `${CALENDAR_YEAR}-${String(CALENDAR_MONTH + 1).padStart(2, '0')}`;
            CALENDAR_EVENTS = holidays.filter(e => {
                const eventDate = new Date(e.start_date);
                return eventDate.getMonth() === CALENDAR_MONTH;
            });
            
            const calendarView = document.getElementById('calendar-view');
            if (calendarView) {
                calendarView.innerHTML = renderMonthView();
            }
            return;
        }
        
        const { timestamp, data } = JSON.parse(cached);
        
        // 캐시가 24시간 이내면 사용
        if (Date.now() - timestamp < 24 * 60 * 60 * 1000) {
            Object.assign(CALENDAR_EVENTS_CACHE, data);
            
            const cacheKey = `${CALENDAR_YEAR}-${String(CALENDAR_MONTH + 1).padStart(2, '0')}`;
            if (CALENDAR_EVENTS_CACHE[cacheKey]) {
                CALENDAR_EVENTS = CALENDAR_EVENTS_CACHE[cacheKey];
                
                // 공휴일 추가 (캐시에 없을 수 있음)
                const holidays = getKoreanHolidays(CALENDAR_YEAR);
                const holidaysThisMonth = holidays.filter(e => {
                    const eventDate = new Date(e.start_date);
                    return eventDate.getMonth() === CALENDAR_MONTH;
                });
                
                // 중복 제거
                const existingDates = new Set(CALENDAR_EVENTS.map(e => e.start_date));
                const uniqueHolidays = holidaysThisMonth.filter(h => !existingDates.has(h.start_date));
                
                CALENDAR_EVENTS = [...CALENDAR_EVENTS, ...uniqueHolidays];
                
                // 즉시 렌더링
                const calendarView = document.getElementById('calendar-view');
                if (calendarView) {
                    calendarView.innerHTML = renderMonthView();
                }
            }
        } else {
            // 오래된 캐시 삭제
            localStorage.removeItem('calendar_cache');
        }
    } catch (e) {
        // 캐시 복원 실패 시 무시
    }
}

// 🚀 실무 최적화: 3개월 배치 로딩 (이전, 현재, 다음)
async function loadCurrentMonthEvents() {
    try {
        const cacheKey = `${CALENDAR_YEAR}-${String(CALENDAR_MONTH + 1).padStart(2, '0')}`;
        
        // 캐시 확인
        if (CALENDAR_EVENTS_CACHE[cacheKey]) {
            CALENDAR_EVENTS = CALENDAR_EVENTS_CACHE[cacheKey];
            
            // 달력 즉시 업데이트
            const calendarView = document.getElementById('calendar-view');
            if (calendarView) {
                calendarView.innerHTML = renderMonthView();
            }
            
            // 백그라운드에서 인접 월 미리 로드
            preloadAdjacentMonths();
            return;
        }
        
        // 캐시 없으면 3개월치 한 번에 로드
        await load3MonthsBatch();
        
    } catch (error) {
        console.error('❌ 이벤트 로드 실패:', error);
    }
}

// 3개월치 한 번에 로드 (이전, 현재, 다음)
async function load3MonthsBatch() {
    const months = [
        { year: CALENDAR_YEAR, month: CALENDAR_MONTH - 1 },  // 이전 월
        { year: CALENDAR_YEAR, month: CALENDAR_MONTH },      // 현재 월
        { year: CALENDAR_YEAR, month: CALENDAR_MONTH + 1 }   // 다음 월
    ];
    
    // 월이 넘어가는 경우 년도 조정
    months.forEach(m => {
        if (m.month < 0) { m.month = 11; m.year--; }
        if (m.month > 11) { m.month = 0; m.year++; }
    });
    
    // 한 번에 3개월치 로드 (DB 쿼리 1번)
    const startDate = `${months[0].year}-${String(months[0].month + 1).padStart(2, '0')}-01`;
    
    // 🔧 마지막 날짜 계산 (2월 같은 경우 대응)
    const lastMonth = months[2];
    const lastDayOfMonth = new Date(lastMonth.year, lastMonth.month + 1, 0).getDate(); // 해당 월의 마지막 날
    const endDate = `${lastMonth.year}-${String(lastMonth.month + 1).padStart(2, '0')}-${String(lastDayOfMonth).padStart(2, '0')}`;
    
        // 🔥 응급처치: file_count 제거, 필요한 컬럼만 select
        const { data, error } = await supabaseClient
            .from('events')
            .select('id, org_id, name, start_date, end_date, event_type, description, status, editable, is_template, color, year')
            .eq('org_id', getCurrentOrgId())  // 🔒 동적 조직 ID
            .gte('start_date', startDate)
            .lte('start_date', endDate)
            .order('start_date', { ascending: true })
            .limit(100); // 🔥 한 달에 100개 제한
    
    if (error) throw error;
    
    const dbEvents = data || [];
    
    // 🎌 공휴일 추가 (하드코딩)
    const years = [...new Set(months.map(m => m.year))];
    const holidays = years.flatMap(y => getKoreanHolidays(y));
    
    // 중복 제거: DB에 이미 있는 날짜는 하드코딩 공휴일 제외
    const dbDates = new Set(dbEvents.map(e => e.start_date));
    const uniqueHolidays = holidays.filter(h => !dbDates.has(h.start_date));
    
    // DB 이벤트 + 공휴일 합치기
    const allEvents = [...dbEvents, ...uniqueHolidays];
    
    // 월별로 캐싱
    months.forEach(m => {
        const key = `${m.year}-${String(m.month + 1).padStart(2, '0')}`;
        CALENDAR_EVENTS_CACHE[key] = allEvents.filter(e => {
            const eventDate = new Date(e.start_date);
            return eventDate.getFullYear() === m.year && eventDate.getMonth() === m.month;
        });
    });
    
    // 현재 월 설정
    const currentKey = `${CALENDAR_YEAR}-${String(CALENDAR_MONTH + 1).padStart(2, '0')}`;
    CALENDAR_EVENTS = CALENDAR_EVENTS_CACHE[currentKey] || [];
    
    // 달력 업데이트
    const calendarView = document.getElementById('calendar-view');
    if (calendarView) {
        calendarView.innerHTML = renderMonthView();
    }
    
    // 로컬 스토리지에도 캐싱 (다음 방문 시 빠른 로드)
    try {
        localStorage.setItem('calendar_cache', JSON.stringify({
            timestamp: Date.now(),
            data: CALENDAR_EVENTS_CACHE
        }));
    } catch (e) {
        // 용량 초과 시 무시
    }
}

// 인접 월 미리 로드 (백그라운드)
async function preloadAdjacentMonths() {
    const prevMonth = CALENDAR_MONTH - 1 < 0 ? 11 : CALENDAR_MONTH - 1;
    const prevYear = CALENDAR_MONTH - 1 < 0 ? CALENDAR_YEAR - 1 : CALENDAR_YEAR;
    const nextMonth = CALENDAR_MONTH + 1 > 11 ? 0 : CALENDAR_MONTH + 1;
    const nextYear = CALENDAR_MONTH + 1 > 11 ? CALENDAR_YEAR + 1 : CALENDAR_YEAR;
    
    const prevKey = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}`;
    const nextKey = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}`;
    
    // 캐시 없는 월만 로드
    const toLoad = [];
    if (!CALENDAR_EVENTS_CACHE[prevKey]) toLoad.push({ year: prevYear, month: prevMonth });
    if (!CALENDAR_EVENTS_CACHE[nextKey]) toLoad.push({ year: nextYear, month: nextMonth });
    
    if (toLoad.length === 0) return;
    
    // 백그라운드에서 로드
    for (const m of toLoad) {
        try {
            const events = await loadCalendarEvents(m.year, m.month);
            const key = `${m.year}-${String(m.month + 1).padStart(2, '0')}`;
            CALENDAR_EVENTS_CACHE[key] = events;
        } catch (e) {
            // 실패 시 무시
        }
    }
}

function formatCalendarDateString(year, month, date) { // ✅ 수정
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(date).padStart(2, '0')}`; // ✅ 수정
} // ✅ 수정

function isEventOnDate(event, dateStr) { // ✅ 수정
    const startDate = event.start_date; // ✅ 수정
    const endDate = event.end_date || event.start_date; // ✅ 수정
    return startDate <= dateStr && endDate >= dateStr; // ✅ 수정
} // ✅ 수정

function getEventSegmentType(event, dateStr) { // ✅ 수정
    const startDate = event.start_date; // ✅ 수정
    const endDate = event.end_date || event.start_date; // ✅ 수정
    if (startDate === dateStr && endDate === dateStr) return 'single'; // ✅ 수정
    if (startDate === dateStr) return 'start'; // ✅ 수정
    if (endDate === dateStr) return 'end'; // ✅ 수정
    return 'middle'; // ✅ 수정
} // ✅ 수정

function getEventDurationDays(event) { // ✅ 수정
    const start = new Date(event.start_date); // ✅ 수정
    const end = new Date(event.end_date || event.start_date); // ✅ 수정
    return Math.max(1, Math.round((end - start) / (24 * 60 * 60 * 1000)) + 1); // ✅ 수정
} // ✅ 수정

// 월별 달력 렌더링
function renderMonthView() {
    const firstDay = new Date(CALENDAR_YEAR, CALENDAR_MONTH, 1);
    const lastDay = new Date(CALENDAR_YEAR, CALENDAR_MONTH + 1, 0);
    
    const firstDayOfWeek = firstDay.getDay();
    const lastDate = lastDay.getDate();
    const prevMonth = new Date(CALENDAR_YEAR, CALENDAR_MONTH, 0);
    const prevLastDate = prevMonth.getDate();
    
    // 필터링된 이벤트
    const filteredEvents = CALENDAR_EVENTS.filter(event => 
        CALENDAR_SELECTED_TYPES.includes(event.event_type || 'STUDENT')
    );
    
    // 날짜별 이벤트 그룹화
    const eventsByDate = {};
    filteredEvents.forEach(event => {
        const eventStart = new Date(event.start_date); // ✅ 수정
        const eventEnd = new Date(event.end_date || event.start_date); // ✅ 수정
        const monthStart = new Date(CALENDAR_YEAR, CALENDAR_MONTH, 1); // ✅ 수정
        const monthEnd = new Date(CALENDAR_YEAR, CALENDAR_MONTH + 1, 0); // ✅ 수정
        const rangeStart = new Date(Math.max(eventStart.getTime(), monthStart.getTime())); // ✅ 수정
        const rangeEnd = new Date(Math.min(eventEnd.getTime(), monthEnd.getTime())); // ✅ 수정

        for (let d = new Date(rangeStart); d <= rangeEnd; d.setDate(d.getDate() + 1)) { // ✅ 수정
            const date = d.getDate(); // ✅ 수정
            if (!eventsByDate[date]) eventsByDate[date] = []; // ✅ 수정
            eventsByDate[date].push(event); // ✅ 수정
        } // ✅ 수정
    });

    Object.keys(eventsByDate).forEach(date => { // ✅ 수정
        const dateStr = formatCalendarDateString(CALENDAR_YEAR, CALENDAR_MONTH, Number(date)); // ✅ 수정
        eventsByDate[date].sort((a, b) => { // ✅ 수정
            const segmentA = getEventSegmentType(a, dateStr); // ✅ 수정
            const segmentB = getEventSegmentType(b, dateStr); // ✅ 수정
            if (segmentA === 'start' && segmentB !== 'start') return -1; // ✅ 수정
            if (segmentA !== 'start' && segmentB === 'start') return 1; // ✅ 수정
            return getEventDurationDays(b) - getEventDurationDays(a); // ✅ 수정
        }); // ✅ 수정
    }); // ✅ 수정
    
    let html = `
        <div class="bg-white rounded-2xl shadow-lg p-6">
            <!-- 월 네비게이션 -->
            <div class="flex items-center justify-between mb-6">
                <button onclick="changeMonth(-1)" class="p-2 hover:bg-gray-100 rounded-lg transition text-gray-700 hover:text-primary">
                    ${icon('chevronLeft', 24)}
                </button>
                <h2 class="text-2xl font-black text-gray-900">
                    ${CALENDAR_YEAR}년 ${CALENDAR_MONTH + 1}월
                </h2>
                <button onclick="changeMonth(1)" class="p-2 hover:bg-gray-100 rounded-lg transition text-gray-700 hover:text-primary">
                    ${icon('chevronRight', 24)}
                </button>
            </div>
            
            <!-- 요일 헤더 -->
            <div class="grid grid-cols-7 gap-2 mb-2">
                ${['일', '월', '화', '수', '목', '금', '토'].map((day, i) => `
                    <div class="text-center text-sm font-bold ${i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-500' : 'text-gray-700'}">
                        ${day}
                    </div>
                `).join('')}
            </div>
            
            <!-- 날짜 그리드 -->
            <div class="grid grid-cols-7 gap-2">
    `;
    
    // 이전 달 빈 칸
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
        const date = prevLastDate - i;
        html += `
            <div class="aspect-square p-2 bg-gray-50 rounded-lg">
                <div class="text-xs text-gray-400 font-bold">${date}</div>
            </div>
        `;
    }
    
    // 이번 달 날짜
    const today = new Date();
    const isThisMonth = today.getFullYear() === CALENDAR_YEAR && today.getMonth() === CALENDAR_MONTH;
    
    for (let date = 1; date <= lastDate; date++) {
        const isToday = isThisMonth && today.getDate() === date;
        const dayOfWeek = new Date(CALENDAR_YEAR, CALENDAR_MONTH, date).getDay();
        const events = eventsByDate[date] || [];
        
        html += `
            <div class="aspect-square p-2 rounded-lg border ${
                isToday 
                    ? 'bg-primary-50 border-primary-300 ring-2 ring-primary-200' 
                    : 'bg-white border-gray-200'
            } hover:shadow-md transition-all cursor-pointer"
            onclick="showDateEvents('${formatCalendarDateString(CALENDAR_YEAR, CALENDAR_MONTH, date)}')">
                <div class="text-xs font-bold mb-1 ${
                    dayOfWeek === 0 ? 'text-red-500' : 
                    dayOfWeek === 6 ? 'text-blue-500' : 
                    isToday ? 'text-primary-700' :
                    'text-gray-700'
                }">${date}</div>
                <div class="space-y-0.5">
                    ${events.slice(0, 2).map(event => {
                        const info = EVENT_TYPE_INFO[event.event_type || 'ORIENTATION'];
                        const dateStr = formatCalendarDateString(CALENDAR_YEAR, CALENDAR_MONTH, date); // ✅ 수정
                        const segment = getEventSegmentType(event, dateStr); // ✅ 수정
                        const roundedClass = segment === 'single'
                            ? 'rounded'
                            : segment === 'start'
                                ? 'rounded-l rounded-r-none -mr-2'
                                : segment === 'end'
                                    ? 'rounded-r rounded-l-none -ml-2'
                                    : '-mx-2 rounded-none'; // ✅ 수정
                        const content = segment === 'middle' || segment === 'end'
                            ? '&nbsp;'
                            : escapeHtml(event.name); // ✅ 수정
                        return `
                            <div class="text-[9px] px-1.5 py-0.5 ${roundedClass} bg-${info.color}-100 text-${info.color}-700 font-bold truncate" title="${escapeHtml(event.name)}">
                                ${content}
                            </div>
                        `;
                    }).join('')}
                    ${events.length > 2 ? `
                        <div class="text-[9px] text-gray-500 font-bold">+${events.length - 2}개</div>
                    ` : ''}
                </div>
            </div>
        `;
    }
    
    // 다음 달 빈 칸 (7의 배수로 만들기)
    const totalCells = firstDayOfWeek + lastDate;
    const remainingCells = 7 - (totalCells % 7);
    if (remainingCells < 7) {
        for (let i = 1; i <= remainingCells; i++) {
            html += `
                <div class="aspect-square p-2 bg-gray-50 rounded-lg">
                    <div class="text-xs text-gray-400 font-bold">${i}</div>
                </div>
            `;
        }
    }
    
    html += `
            </div>
        </div>
    `;
    
    return html;
}

// 특정 날짜의 일정 모달 표시
function showDateEvents(dateStr) {
    const events = CALENDAR_EVENTS.filter(event => {
        return isEventOnDate(event, dateStr) && 
               CALENDAR_SELECTED_TYPES.includes(event.event_type || 'ORIENTATION');
    });
    
    const date = new Date(dateStr);
    const formatted = `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
    
    if (events.length === 0) {
        const modalContent = `
            <p class="text-gray-500 text-center py-8">이 날짜에는 일정이 없습니다.</p>
            <div class="flex justify-center pt-4">
                <button 
                    onclick="openAddEventModalDirectly('${dateStr}')" 
                    class="px-6 py-2.5 bg-primary text-white rounded-xl font-bold hover:bg-primary-dark transition flex items-center gap-2">
                    ${icon('plus', 18)} 일정 추가하기
                </button>
            </div>
        `;
        showModal(formatted, modalContent);
        return;
    }
    
    const modalContent = `
        <div class="space-y-3">
            ${events.map(event => {
                const info = EVENT_TYPE_INFO[event.event_type || 'STUDENT'];
                return `
                    <div class="p-4 rounded-xl border-2 border-${info.color}-200 bg-${info.color}-50">
                        <div class="flex items-start justify-between mb-2">
                            <div class="flex items-center gap-2">
                                ${icon(info.icon, 18)}
                                <span class="text-xs font-bold text-${info.color}-700">${info.label}</span>
                                ${event.is_template ? `
                                    <span class="text-[10px] bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full">학교 공식</span>
                                ` : ''}
                            </div>
                            ${event.editable !== false ? `
                                <div class="flex gap-1">
                                    <button onclick="editEventDirectly('${event.id}')" class="p-1.5 hover:bg-white rounded transition text-${info.color}-600 hover:text-${info.color}-700">
                                        ${icon('edit-2', 16)}
                                    </button>
                                    <button onclick="deleteEventConfirm('${event.id}')" class="p-1.5 hover:bg-white rounded transition text-red-500 hover:text-red-600">
                                        ${icon('trash-2', 16)}
                                    </button>
                                </div>
                            ` : ''}
                        </div>
                        <h4 class="font-bold text-gray-900 mb-1 text-lg">${escapeHtml(event.name)}</h4>
                        ${event.description ? `
                            <p class="text-sm text-gray-600 mt-2">${escapeHtml(event.description)}</p>
                        ` : ''}
                    </div>
                `;
            }).join('')}
        </div>
        <div class="flex justify-end pt-4 border-t border-gray-200 mt-4">
            <button 
                onclick="openAddEventModalDirectly('${dateStr}')" 
                class="px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-bold hover:bg-primary-dark transition flex items-center gap-2">
                ${icon('plus', 16)} 일정 추가
            </button>
        </div>
    `;
    
    showModal(formatted, modalContent);
}

// 모달을 닫고 일정 추가 모달 열기 (안전하게)
function openAddEventModalDirectly(dateStr) {
    // 모달을 닫지 않고 내용만 교체
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    
    if (titleEl && bodyEl) {
        titleEl.textContent = '일정 추가';
        
        const modalContent = `
            <div class="space-y-4" id="addEventForm">
                <div>
                    <label class="block text-sm font-bold text-gray-700 mb-2">일정 제목 *</label>
                    <input type="text" id="event-title" required 
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                        placeholder="예: 총학생회 정기 총회">
                </div>
                
                <div class="grid grid-cols-3 gap-4">
                    <div>
                        <label class="block text-sm font-bold text-gray-700 mb-2">시작일 *</label>
                        <input type="date" id="event-date" required value="${dateStr}"
                            class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
                    </div>

                    <div>
                        <label class="block text-sm font-bold text-gray-700 mb-2">종료일 *</label>
                        <input type="date" id="event-end-date" required value="${dateStr}"
                            class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
                    </div>
                    
                    <div>
                        <label class="block text-sm font-bold text-gray-700 mb-2">일정 유형 *</label>
                        <select id="event-type" required
                            class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
                            ${Object.entries(EVENT_TYPE_INFO).map(([type, info]) => `
                                <option value="${type}" ${type === 'ORIENTATION' ? 'selected' : ''}>${info.label}</option>
                            `).join('')}
                        </select>
                    </div>
                </div>
                
                <div>
                    <label class="block text-sm font-bold text-gray-700 mb-2">설명</label>
                    <textarea id="event-description" rows="3"
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
                        placeholder="일정에 대한 상세 설명을 입력하세요"></textarea>
                </div>
                
                <div class="flex gap-3 pt-4">
                    <button type="button" onclick="closeModal()" 
                        class="flex-1 px-4 py-2.5 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition">
                        취소
                    </button>
                    <button type="button" onclick="submitAddEvent()" 
                        class="flex-1 px-4 py-2.5 bg-primary text-white rounded-xl font-bold hover:bg-primary-dark transition">
                        추가
                    </button>
                </div>
            </div>
        `;
        
        bodyEl.innerHTML = modalContent;
    }
}

// 디바운스 타이머
let changeMonthTimer = null;

// 월 변경 (디바운싱 적용)
function changeMonth(delta) {
    CALENDAR_MONTH += delta;
    if (CALENDAR_MONTH < 0) {
        CALENDAR_MONTH = 11;
        CALENDAR_YEAR--;
    } else if (CALENDAR_MONTH > 11) {
        CALENDAR_MONTH = 0;
        CALENDAR_YEAR++;
    }
    
    // 즉시 UI 업데이트 (캐시된 데이터 또는 이전 데이터)
    const calendarView = document.getElementById('calendar-view');
    if (calendarView) {
        calendarView.innerHTML = renderMonthView();
    }
    
    // 디바운싱: 빠른 클릭 시 마지막 것만 실행
    clearTimeout(changeMonthTimer);
    changeMonthTimer = setTimeout(() => {
        loadCurrentMonthEvents();
    }, 150); // 150ms 디바운스
}

// 이벤트 타입 필터 토글
function toggleEventType(type) {
    if (CALENDAR_SELECTED_TYPES.includes(type)) {
        CALENDAR_SELECTED_TYPES = CALENDAR_SELECTED_TYPES.filter(t => t !== type);
    } else {
        CALENDAR_SELECTED_TYPES.push(type);
    }
    
    // 필터와 달력 업데이트
    const filtersEl = document.getElementById('calendar-type-filters');
    if (filtersEl) {
        filtersEl.innerHTML = renderTypeFilters();
    }
    
    const calendarView = document.getElementById('calendar-view');
    if (calendarView) {
        calendarView.innerHTML = renderMonthView();
    }
}

// 일정 추가 모달
function openAddEventModal() {
    const today = new Date().toISOString().split('T')[0];
    openAddEventModalWithDate(today);
}

function openAddEventModalWithDate(defaultDate) {
    const modalContent = `
        <div class="space-y-4" id="addEventForm">
            <div>
                <label class="block text-sm font-bold text-gray-700 mb-2">일정 제목 *</label>
                <input type="text" id="event-title" required 
                    class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent"
                    placeholder="예: 총학생회 정기 총회">
            </div>
            
            <div class="grid grid-cols-3 gap-4">
                <div>
                    <label class="block text-sm font-bold text-gray-700 mb-2">시작일 *</label>
                    <input type="date" id="event-date" required value="${defaultDate}"
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
                </div>

                <div>
                    <label class="block text-sm font-bold text-gray-700 mb-2">종료일 *</label>
                    <input type="date" id="event-end-date" required value="${defaultDate}"
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
                </div>
                
                <div>
                    <label class="block text-sm font-bold text-gray-700 mb-2">일정 유형 *</label>
                    <select id="event-type" required
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
                        ${Object.entries(EVENT_TYPE_INFO).map(([type, info]) => `
                            <option value="${type}" ${type === 'ORIENTATION' ? 'selected' : ''}>${info.label}</option>
                        `).join('')}
                    </select>
                </div>
            </div>
            
            <div>
                <label class="block text-sm font-bold text-gray-700 mb-2">설명</label>
                <textarea id="event-description" rows="3"
                    class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
                    placeholder="일정에 대한 상세 설명을 입력하세요"></textarea>
            </div>
            
            <div class="flex gap-3 pt-4">
                <button type="button" onclick="closeModal()" 
                    class="flex-1 px-4 py-2.5 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition">
                    취소
                </button>
                <button type="button" onclick="submitAddEvent()" 
                    class="flex-1 px-4 py-2.5 bg-primary text-white rounded-xl font-bold hover:bg-primary-dark transition">
                    추가
                </button>
            </div>
        </div>
    `;
    
    showModal('일정 추가', modalContent);
}

// 캐시 무효화
function invalidateCalendarCache(eventDate) {
    const date = new Date(eventDate);
    const cacheKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    delete CALENDAR_EVENTS_CACHE[cacheKey];
}

function syncCalendarMonthCache(year, month, events) { // ✅ 수정
    const cacheKey = `${year}-${String(month + 1).padStart(2, '0')}`; // ✅ 수정
    CALENDAR_EVENTS_CACHE[cacheKey] = [...events]; // ✅ 수정
} // ✅ 수정

function persistCalendarCache() { // ✅ 수정
    try { // ✅ 수정
        localStorage.setItem('calendar_cache', JSON.stringify({ // ✅ 수정
            timestamp: Date.now(), // ✅ 수정
            data: CALENDAR_EVENTS_CACHE // ✅ 수정
        })); // ✅ 수정
    } catch (e) { // ✅ 수정
        // 용량 초과 시 무시 // ✅ 수정
    } // ✅ 수정
} // ✅ 수정

// 일정 추가 제출 (Optimistic Update)
async function submitAddEvent() {
    const title = document.getElementById('event-title').value.trim();
    const event_date = document.getElementById('event-date').value;
    const event_end_date = document.getElementById('event-end-date').value || event_date; // ✅ 수정
    const event_type = document.getElementById('event-type').value;
    const description = document.getElementById('event-description').value.trim() || null;
    
    if (!title || !event_date || !event_end_date || !event_type) { // ✅ 수정
        showToast('❌ 필수 항목을 모두 입력해주세요.', 'error');
        return;
    }

    if (event_end_date < event_date) { // ✅ 수정
        showToast('❌ 종료일은 시작일보다 빠를 수 없습니다.', 'error'); // ✅ 수정
        return; // ✅ 수정
    } // ✅ 수정
    
    // 🚀 Optimistic Update: UI를 즉시 업데이트 (DB 저장 전)
    const tempEvent = {
        id: `temp_${Date.now()}`,
        name: title,
        start_date: event_date,
        end_date: event_end_date, // ✅ 수정
        event_type: event_type,
        description: description,
        status: 'PLANNED',
        editable: true,
        is_template: false,
        __isOptimistic: true  // 임시 표시
    };
    
    // 이벤트 날짜가 현재 표시 중인 월에 속하면 즉시 추가
    const eventDate = new Date(event_date);
    if (eventDate.getFullYear() === CALENDAR_YEAR && eventDate.getMonth() === CALENDAR_MONTH) {
        CALENDAR_EVENTS.push(tempEvent);
        syncCalendarMonthCache(CALENDAR_YEAR, CALENDAR_MONTH, CALENDAR_EVENTS); // ✅ 수정
        persistCalendarCache(); // ✅ 수정
        
        // 달력 즉시 업데이트
        const calendarView = document.getElementById('calendar-view');
        if (calendarView) {
            calendarView.innerHTML = renderMonthView();
        }
    }
    
    closeModal();
    showToast('✅ 일정이 추가되었습니다!', 'success');
    
    // 캐시 무효화
    invalidateCalendarCache(event_date);
    
    // 백그라운드에서 DB 저장
    try {
        const eventData = {
            title,
            event_date,
            end_date: event_end_date, // ✅ 수정
            event_type,
            description,
            status: 'PLANNED',
            editable: true,
            is_template: false
        };
        
        const newEvent = await addEventToDB(eventData);
        
        // 임시 이벤트를 실제 이벤트로 교체
        const index = CALENDAR_EVENTS.findIndex(e => e.id === tempEvent.id);
        if (index !== -1) {
            CALENDAR_EVENTS[index] = newEvent;
            syncCalendarMonthCache(CALENDAR_YEAR, CALENDAR_MONTH, CALENDAR_EVENTS); // ✅ 수정
            persistCalendarCache(); // ✅ 수정
            
            // 화면 업데이트 (조용하게)
            const calendarView = document.getElementById('calendar-view');
            if (calendarView) {
                calendarView.innerHTML = renderMonthView();
            }
        }
        
        // 학사 행사 + 축제이면 연도별 기록(EVENTS)에도 추가
        const yearlyRecordTypes = ['ORIENTATION', 'GENERAL_MEETING', 'FESTIVAL', 'GRADUATION'];
        if (yearlyRecordTypes.includes(event_type)) {
            EVENTS.push(newEvent);
            // 연도별 기록 탭이 열려있으면 업데이트
            if (activeTab === 'events') {
                renderMainContent();
            }
        }
    } catch (error) {
        console.error('❌ 일정 저장 실패:', error);
        
        // 실패 시 임시 이벤트 제거
        const index = CALENDAR_EVENTS.findIndex(e => e.id === tempEvent.id);
        if (index !== -1) {
            CALENDAR_EVENTS.splice(index, 1);
            syncCalendarMonthCache(CALENDAR_YEAR, CALENDAR_MONTH, CALENDAR_EVENTS); // ✅ 수정
            persistCalendarCache(); // ✅ 수정
            
            const calendarView = document.getElementById('calendar-view');
            if (calendarView) {
                calendarView.innerHTML = renderMonthView();
            }
        }
        
        showToast('❌ 일정 저장에 실패했습니다. 다시 시도해주세요.', 'error');
    }
}

// 일정 수정
function editEvent(eventId) {
    const event = CALENDAR_EVENTS.find(e => e.id === eventId);
    if (!event) return;
    
    const modalContent = `
        <div class="space-y-4" id="editEventForm" data-event-id="${eventId}">
            <div>
                <label class="block text-sm font-bold text-gray-700 mb-2">일정 제목 *</label>
                <input type="text" id="edit-event-title" required value="${escapeHtml(event.name)}"
                    class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
            </div>
            
            <div class="grid grid-cols-3 gap-4">
                <div>
                    <label class="block text-sm font-bold text-gray-700 mb-2">시작일 *</label>
                    <input type="date" id="edit-event-date" required value="${event.start_date}"
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
                </div>

                <div>
                    <label class="block text-sm font-bold text-gray-700 mb-2">종료일 *</label>
                    <input type="date" id="edit-event-end-date" required value="${event.end_date || event.start_date}"
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
                </div>
                
                <div>
                    <label class="block text-sm font-bold text-gray-700 mb-2">일정 유형 *</label>
                    <select id="edit-event-type" required
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
                        ${Object.entries(EVENT_TYPE_INFO).map(([type, info]) => `
                            <option value="${type}" ${event.event_type === type ? 'selected' : ''}>${info.label}</option>
                        `).join('')}
                    </select>
                </div>
            </div>
            
            <div>
                <label class="block text-sm font-bold text-gray-700 mb-2">설명</label>
                <textarea id="edit-event-description" rows="3"
                    class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent resize-none">${event.description || ''}</textarea>
            </div>
            
            <div class="flex gap-3 pt-4">
                <button type="button" onclick="closeModal()" 
                    class="flex-1 px-4 py-2.5 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition">
                    취소
                </button>
                <button type="button" onclick="submitUpdateEvent('${eventId}')" 
                    class="flex-1 px-4 py-2.5 bg-primary text-white rounded-xl font-bold hover:bg-primary-dark transition">
                    수정
                </button>
            </div>
        </div>
    `;
    
    showModal('일정 수정', modalContent);
}

// 모달을 닫지 않고 일정 수정 모달로 전환
function editEventDirectly(eventId) {
    const event = CALENDAR_EVENTS.find(e => e.id === eventId);
    if (!event) return;
    
    const titleEl = document.getElementById('modal-title');
    const bodyEl = document.getElementById('modal-body');
    
    if (titleEl && bodyEl) {
        titleEl.textContent = '일정 수정';
        
        const modalContent = `
            <div class="space-y-4" id="editEventForm" data-event-id="${eventId}">
                <div>
                    <label class="block text-sm font-bold text-gray-700 mb-2">일정 제목 *</label>
                    <input type="text" id="edit-event-title" required value="${escapeHtml(event.name)}"
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
                </div>
                
                <div class="grid grid-cols-3 gap-4">
                    <div>
                        <label class="block text-sm font-bold text-gray-700 mb-2">시작일 *</label>
                        <input type="date" id="edit-event-date" required value="${event.start_date}"
                            class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
                    </div>

                    <div>
                        <label class="block text-sm font-bold text-gray-700 mb-2">종료일 *</label>
                        <input type="date" id="edit-event-end-date" required value="${event.end_date || event.start_date}"
                            class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
                    </div>
                    
                    <div>
                        <label class="block text-sm font-bold text-gray-700 mb-2">일정 유형 *</label>
                        <select id="edit-event-type" required
                            class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent">
                            ${Object.entries(EVENT_TYPE_INFO).map(([type, info]) => `
                                <option value="${type}" ${event.event_type === type ? 'selected' : ''}>${info.label}</option>
                            `).join('')}
                        </select>
                    </div>
                </div>
                
                <div>
                    <label class="block text-sm font-bold text-gray-700 mb-2">설명</label>
                    <textarea id="edit-event-description" rows="3"
                        class="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-primary focus:border-transparent resize-none">${event.description || ''}</textarea>
                </div>
                
                <div class="flex gap-3 pt-4">
                    <button type="button" onclick="closeModal()" 
                        class="flex-1 px-4 py-2.5 bg-gray-200 text-gray-700 rounded-xl font-bold hover:bg-gray-300 transition">
                        취소
                    </button>
                    <button type="button" onclick="submitUpdateEvent('${eventId}')" 
                        class="flex-1 px-4 py-2.5 bg-primary text-white rounded-xl font-bold hover:bg-primary-dark transition">
                        수정
                    </button>
                </div>
            </div>
        `;
        
        bodyEl.innerHTML = modalContent;
    }
}

// 일정 수정 제출 (Optimistic Update)
async function submitUpdateEvent(eventId) {
    const name = document.getElementById('edit-event-title').value.trim();
    const start_date = document.getElementById('edit-event-date').value;
    const end_date = document.getElementById('edit-event-end-date').value || start_date; // ✅ 수정
    const event_type = document.getElementById('edit-event-type').value;
    const description = document.getElementById('edit-event-description').value.trim() || null;
    
    if (!name || !start_date || !end_date || !event_type) { // ✅ 수정
        showToast('❌ 필수 항목을 모두 입력해주세요.', 'error');
        return;
    }

    if (end_date < start_date) { // ✅ 수정
        showToast('❌ 종료일은 시작일보다 빠를 수 없습니다.', 'error'); // ✅ 수정
        return; // ✅ 수정
    } // ✅ 수정
    
    const updates = {
        name,
        start_date,
        end_date, // ✅ 수정
        event_type,
        description
    };
    
    // 원본 데이터 백업 (롤백용)
    const calendarEvent = CALENDAR_EVENTS.find(e => e.id === eventId);
    const eventsEvent = EVENTS.find(e => e.id === eventId);
    
    if (!calendarEvent && !eventsEvent) return;
    
    const originalCalendarData = calendarEvent ? { ...calendarEvent } : null;
    const originalEventsData = eventsEvent ? { ...eventsEvent } : null;
    
    // 🚀 Optimistic Update: UI를 즉시 업데이트
    if (calendarEvent) Object.assign(calendarEvent, updates);
    if (eventsEvent) Object.assign(eventsEvent, updates);
    
    closeModal();
    
    // 화면 즉시 업데이트
    if (activeTab === 'calendar') {
        syncCalendarMonthCache(CALENDAR_YEAR, CALENDAR_MONTH, CALENDAR_EVENTS); // ✅ 수정
        persistCalendarCache(); // ✅ 수정
        const calendarView = document.getElementById('calendar-view');
        if (calendarView) {
            calendarView.innerHTML = renderMonthView();
        }
    } else if (activeTab === 'events') {
        renderMainContent();
    }
    
    showToast('✅ 일정이 수정되었습니다!', 'success');
    
    // 캐시 무효화
    invalidateCalendarCache(start_date);
    if (originalCalendarData) {
        invalidateCalendarCache(originalCalendarData.start_date);
        invalidateCalendarCache(originalCalendarData.end_date || originalCalendarData.start_date); // ✅ 수정
    }
    
    // 백그라운드에서 DB 저장
    try {
        await updateEventInDB(eventId, updates);
    } catch (error) {
        console.error('❌ 일정 수정 실패:', error);
        
        // 실패 시 원본 데이터로 롤백
        if (calendarEvent && originalCalendarData) {
            Object.assign(calendarEvent, originalCalendarData);
        }
        if (eventsEvent && originalEventsData) {
            Object.assign(eventsEvent, originalEventsData);
        }
        
        // 화면 재렌더링
        if (activeTab === 'calendar') {
            syncCalendarMonthCache(CALENDAR_YEAR, CALENDAR_MONTH, CALENDAR_EVENTS); // ✅ 수정
            persistCalendarCache(); // ✅ 수정
            const calendarView = document.getElementById('calendar-view');
            if (calendarView) {
                calendarView.innerHTML = renderMonthView();
            }
        } else if (activeTab === 'events') {
            renderMainContent();
        }
        
        showToast('❌ 일정 수정에 실패했습니다. 다시 시도해주세요.', 'error');
    }
}

// 일정 삭제 확인
function deleteEventConfirm(eventId) {
    // CALENDAR_EVENTS 또는 EVENTS에서 찾기
    const event = CALENDAR_EVENTS.find(e => e.id === eventId) || EVENTS.find(e => e.id === eventId);
    if (!event) return;
    
    const confirmMsg = `"${event.name}" 일정을 삭제하시겠습니까?`;
    if (!confirm(confirmMsg)) return;
    
    deleteEvent(eventId);
}

// 일정 삭제 (Optimistic Update)
async function deleteEvent(eventId) {
    // 원본 데이터 백업 (롤백용)
    const calendarIndex = CALENDAR_EVENTS.findIndex(e => e.id === eventId);
    const eventsIndex = EVENTS.findIndex(e => e.id === eventId);
    
    if (calendarIndex === -1 && eventsIndex === -1) return;
    
    const deletedEvent = CALENDAR_EVENTS[calendarIndex] || EVENTS[eventsIndex];
    
    // 🚀 Optimistic Update: UI에서 즉시 제거
    if (calendarIndex !== -1) {
        CALENDAR_EVENTS.splice(calendarIndex, 1);
    }
    if (eventsIndex !== -1) {
        EVENTS.splice(eventsIndex, 1);
    }
    
    closeModal();
    
    // 연도별 기록에서 삭제한 경우 목록으로 돌아가기
    if (activeTab === 'events' && selectedEventId === eventId) {
        selectedEventId = null;
    }
    
    // 화면 즉시 업데이트 (현재 탭에 따라)
    if (activeTab === 'calendar') {
        const calendarView = document.getElementById('calendar-view');
        if (calendarView) {
            calendarView.innerHTML = renderMonthView();
        }
    } else if (activeTab === 'events') {
        renderMainContent();
    }
    
    showToast('✅ 일정이 삭제되었습니다!', 'success');
    
    // 캐시 무효화
    if (deletedEvent.start_date) {
        invalidateCalendarCache(deletedEvent.start_date);
    }
    
    // 백그라운드에서 DB 삭제
    try {
        await deleteEventFromDB(eventId);
    } catch (error) {
        console.error('❌ 일정 삭제 실패:', error);
        
        // 실패 시 원본 데이터 복원
        if (calendarIndex !== -1) {
            CALENDAR_EVENTS.splice(calendarIndex, 0, deletedEvent);
        }
        if (eventsIndex !== -1) {
            EVENTS.splice(eventsIndex, 0, deletedEvent);
        }
        
        // 화면 재렌더링
        if (activeTab === 'calendar') {
            const calendarView = document.getElementById('calendar-view');
            if (calendarView) {
                calendarView.innerHTML = renderMonthView();
            }
        } else if (activeTab === 'events') {
            renderMainContent();
        }
        
        showToast('❌ 일정 삭제에 실패했습니다. 다시 시도해주세요.', 'error');
    }
}

// Toast 메시지 표시
function showToast(message, type = 'info') {
    const colors = {
        success: 'bg-emerald-500',
        error: 'bg-red-500',
        info: 'bg-primary'
    };
    
    const toast = document.createElement('div');
    toast.className = `fixed bottom-6 right-6 ${colors[type]} text-white px-6 py-3 rounded-xl shadow-2xl font-bold z-50 animate-slide-up`;
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(20px)';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}
