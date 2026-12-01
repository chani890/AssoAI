// ==================== CACHE LAYER (SWR 전략) ====================

/**
 * localStorage 기반 캐시 관리
 * stale-while-revalidate 패턴 구현
 */

const CACHE_VERSION = 'v1';
const CACHE_KEYS = {
    FILES: `asso_files_${CACHE_VERSION}`,
    EVENTS: `asso_events_${CACHE_VERSION}`,
    FILES_TIMESTAMP: `asso_files_ts_${CACHE_VERSION}`,
    EVENTS_TIMESTAMP: `asso_events_ts_${CACHE_VERSION}`
};

const CACHE_TTL = {
    FILES: 1 * 60 * 1000,  // 1분 (5분 → 1분)
    EVENTS: 2 * 60 * 1000 // 2분 (10분 → 2분)
};

function getScopedCacheKey(key) {
    const isOrgScoped = key === 'FILES' || key === 'EVENTS';
    if (!isOrgScoped) return CACHE_KEYS[key];

    const orgId = typeof getCurrentOrgId === 'function' ? getCurrentOrgId() : null;
    if (!orgId) {
        return `${CACHE_KEYS[key]}_no_org`;
    }

    return `${CACHE_KEYS[key]}_${orgId}`;
}

function getScopedTimestampKey(key) {
    const isOrgScoped = key === 'FILES' || key === 'EVENTS';
    if (!isOrgScoped) return CACHE_KEYS[`${key}_TIMESTAMP`];

    const orgId = typeof getCurrentOrgId === 'function' ? getCurrentOrgId() : null;
    if (!orgId) {
        return `${CACHE_KEYS[`${key}_TIMESTAMP`]}_no_org`;
    }

    return `${CACHE_KEYS[`${key}_TIMESTAMP`]}_${orgId}`;
}

/**
 * 캐시에서 데이터 가져오기 (stale 데이터라도 반환)
 */
function getCachedData(key) {
    try {
        const data = localStorage.getItem(getScopedCacheKey(key));
        const timestamp = localStorage.getItem(getScopedTimestampKey(key));
        
        if (data) {
            const parsedData = JSON.parse(data);
            const age = Date.now() - (parseInt(timestamp) || 0);
            const isStale = age > CACHE_TTL[key];
            
            return {
                data: parsedData,
                isStale,
                age
            };
        }
        return null;
    } catch (e) {
        console.warn(`캐시 읽기 실패: ${key}`, e);
        return null;
    }
}

/**
 * 캐시에 데이터 저장
 */
function setCachedData(key, data) {
    try {
        localStorage.setItem(getScopedCacheKey(key), JSON.stringify(data));
        localStorage.setItem(getScopedTimestampKey(key), String(Date.now()));
    } catch (e) {
        console.warn(`캐시 저장 실패: ${key}`, e);
        // localStorage가 가득 찬 경우 오래된 캐시 정리
        if (e.name === 'QuotaExceededError') {
            clearOldCache();
        }
    }
}

/**
 * 오래된 캐시 정리
 */
function clearOldCache() {
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
        if (key.startsWith('asso_') && !key.includes(CACHE_VERSION)) {
            localStorage.removeItem(key);
        }
    });
}

/**
 * SWR 패턴: 캐시 먼저 반환, 백그라운드에서 갱신
 */
async function fetchWithSWR(key, fetchFn, maxStaleAge = 60 * 60 * 1000) {
    // 1. 캐시된 데이터 먼저 확인
    const cached = getCachedData(key);
    
    if (cached) {
        const ageMinutes = Math.round(cached.age / 1000 / 60);
        console.log(`📦 캐시에서 ${key} 로드 (${cached.isStale ? 'stale' : 'fresh'}, ${ageMinutes}분 전)`);
        
        // 🔥 너무 오래된 캐시는 버리고 새로 fetch (1시간 이상)
        if (cached.age > maxStaleAge) {
            console.log(`⚠️  ${key} 캐시가 너무 오래됨 (${ageMinutes}분), 새로 가져옵니다`);
            invalidateCache(key);
            try {
                const data = await fetchFn();
                setCachedData(key, data);
                return { data, fromCache: false };
            } catch (e) {
                console.error(`❌ ${key} 로드 실패:`, e);
                throw e;
            }
        }
        
        // 캐시된 데이터를 즉시 반환
        if (!cached.isStale) {
            return { data: cached.data, fromCache: true };
        }
        
        // stale 데이터지만 일단 보여주고, 백그라운드에서 갱신
        setTimeout(async () => {
            try {
                const freshData = await fetchFn();
                setCachedData(key, freshData);
                if (key === 'FILES') { // ✅ 수정
                    MOCK_FILES = freshData; // ✅ 수정
                    if (typeof renderMainContent === 'function') renderMainContent(); // ✅ 수정
                } // ✅ 수정
                if (key === 'EVENTS') { // ✅ 수정
                    EVENTS = freshData; // ✅ 수정
                    if (typeof renderMainContent === 'function') renderMainContent(); // ✅ 수정
                } // ✅ 수정
                console.log(`🔄 ${key} 백그라운드 갱신 완료`);
            } catch (e) {
                console.warn(`⚠️ ${key} 백그라운드 갱신 실패:`, e);
            }
        }, 0);
        
        return { data: cached.data, fromCache: true, stale: true };
    }
    
    // 2. 캐시가 없으면 fetch 후 저장
    console.log(`🌐 ${key} 서버에서 로드 중...`);
    try {
        const data = await fetchFn();
        setCachedData(key, data);
        return { data, fromCache: false };
    } catch (e) {
        console.error(`❌ ${key} 로드 실패:`, e);
        throw e;
    }
}

/**
 * 특정 키의 캐시 무효화
 */
function invalidateCache(key) {
    localStorage.removeItem(getScopedCacheKey(key));
    localStorage.removeItem(getScopedTimestampKey(key));
}

/**
 * 모든 캐시 초기화
 */
function clearAllCache() {
    Object.values(CACHE_KEYS).forEach(key => {
        localStorage.removeItem(key);
    });
}
