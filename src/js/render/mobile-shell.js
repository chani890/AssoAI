// ✅ 수정: 모바일과 공통인 헤더·메뉴·하단 탭. 기존 화면 전환과 권한 검사를 재사용합니다.
let webMenuReturnFocus = null; // ✅ 수정
function closeWebMenu() { // ✅ 수정
    const menu = document.getElementById('web-menu'); // ✅ 수정
    if (!menu?.classList.contains('is-open')) return; // ✅ 수정
    menu.classList.remove('is-open'); // ✅ 수정
    menu.setAttribute('aria-hidden', 'true'); // ✅ 수정
    menu.inert = true; // ✅ 수정
    document.getElementById('web-menu-backdrop').hidden = true; // ✅ 수정
    document.getElementById('web-menu-toggle').setAttribute('aria-expanded', 'false'); // ✅ 수정
    webMenuReturnFocus?.focus(); // ✅ 수정
} // ✅ 수정
function toggleWebMenu() { // ✅ 수정
    const menu = document.getElementById('web-menu'); // ✅ 수정
    if (menu.classList.contains('is-open')) return closeWebMenu(); // ✅ 수정
    webMenuReturnFocus = document.activeElement; // ✅ 수정
    menu.classList.add('is-open'); // ✅ 수정
    menu.inert = false; // ✅ 수정
    menu.setAttribute('aria-hidden', 'false'); // ✅ 수정
    document.getElementById('web-menu-backdrop').hidden = false; // ✅ 수정
    document.getElementById('web-menu-toggle').setAttribute('aria-expanded', 'true'); // ✅ 수정
    menu.querySelector('button')?.focus(); // ✅ 수정
} // ✅ 수정
function renderMobileBottomNav() { // ✅ 수정
    const nav = document.getElementById('web-bottom-nav'); // ✅ 수정
    if (!nav) return; // ✅ 수정
    const admin = typeof window.isPlatformOnlyMode === 'function' && window.isPlatformOnlyMode(); // ✅ 수정
    const tabs = admin ? [ // ✅ 수정
        ['platform-admin', 'home', '개요'], ['platform-requests', 'inbox', '신청 관리'], ['platform-orgs', 'users', '조직 현황'], ['mypage', 'user', '마이페이지'] // ✅ 수정
    ] : [['home', 'home', '홈'], ['inbox', 'inbox', '인박스'], ['ai-assistant', 'sparkles', 'AI'], ['team-chat', 'messageCircle', '채팅'], ['calendar', 'calendar', '일정']]; // ✅ 수정
    nav.innerHTML = tabs.map(([id, name, label]) => `<button type="button" onclick="switchTab('${id}')" ${activeTab === id ? 'aria-current="page"' : ''}>${icon(name, 23)}<span>${label}</span></button>`).join(''); // ✅ 수정
    document.getElementById('app').dataset.activeTab = activeTab; // ✅ 수정
} // ✅ 수정
document.addEventListener('keydown', (event) => { // ✅ 수정
    const menu = document.getElementById('web-menu'); // ✅ 수정
    if (!menu?.classList.contains('is-open')) return; // ✅ 수정
    if (event.key === 'Escape') { event.preventDefault(); closeWebMenu(); } // ✅ 수정
    if (event.key === 'Tab') { // ✅ 수정
        const elements = [...menu.querySelectorAll('button:not([disabled]),a[href],input:not([disabled])')].filter(el => el.offsetParent !== null); // ✅ 수정
        const first = elements[0], last = elements[elements.length - 1]; // ✅ 수정
        if (!menu.contains(document.activeElement)) { event.preventDefault(); first?.focus(); return; } // ✅ 수정
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); } // ✅ 수정
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); } // ✅ 수정
    } // ✅ 수정
}); // ✅ 수정
window.closeWebMenu = closeWebMenu; // ✅ 수정
window.toggleWebMenu = toggleWebMenu; // ✅ 수정
window.renderMobileBottomNav = renderMobileBottomNav; // ✅ 수정
