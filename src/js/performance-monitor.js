// ==================== PERFORMANCE MONITORING ====================

/**
 * 성능 측정 시스템
 * 각 로딩 단계의 정확한 시간을 측정하고 시각화
 */

class PerformanceMonitor {
    constructor() {
        this.metrics = {};
        this.startTime = null;
        this.logs = [];
    }

    /**
     * 측정 시작
     */
    start(key) {
        this.metrics[key] = {
            start: performance.now(),
            end: null,
            duration: null
        };
    }

    /**
     * 측정 종료
     */
    end(key) {
        if (this.metrics[key]) {
            this.metrics[key].end = performance.now();
            this.metrics[key].duration = this.metrics[key].end - this.metrics[key].start;
            return this.metrics[key].duration;
        }
        return 0;
    }

    /**
     * 로그 추가
     */
    log(category, action, duration, meta = {}) {
        const log = {
            timestamp: Date.now(),
            category,
            action,
            duration: Math.round(duration),
            meta
        };
        this.logs.push(log);
        
        // Console에 색상별로 출력
        const emoji = this.getCategoryEmoji(category);
        const color = this.getCategoryColor(category);
        console.log(
            `%c${emoji} [${category}] ${action}: ${Math.round(duration)}ms`,
            `color: ${color}; font-weight: bold`,
            meta
        );
    }

    /**
     * 카테고리별 이모지
     */
    getCategoryEmoji(category) {
        const emojis = {
            'AUTH': '🔐',
            'DB': '💾',
            'CACHE': '📦',
            'NETWORK': '🌐',
            'UI': '🎨',
            'TOTAL': '⚡'
        };
        return emojis[category] || '📊';
    }

    /**
     * 카테고리별 색상
     */
    getCategoryColor(category) {
        const colors = {
            'AUTH': '#9333ea',    // purple
            'DB': '#3b82f6',      // blue
            'CACHE': '#10b981',   // green
            'NETWORK': '#f59e0b', // orange
            'UI': '#ec4899',      // pink
            'TOTAL': '#ef4444'    // red
        };
        return colors[category] || '#6b7280';
    }

    /**
     * 요약 리포트 생성
     */
    generateReport() {
        console.log('\n' + '='.repeat(60));
        console.log('📊 성능 측정 리포트');
        console.log('='.repeat(60));

        // 카테고리별 그룹화
        const byCategory = {};
        this.logs.forEach(log => {
            if (!byCategory[log.category]) {
                byCategory[log.category] = [];
            }
            byCategory[log.category].push(log);
        });

        // 카테고리별 출력
        Object.entries(byCategory).forEach(([category, logs]) => {
            const totalDuration = logs.reduce((sum, log) => sum + log.duration, 0);
            const emoji = this.getCategoryEmoji(category);
            
            console.log(`\n${emoji} ${category} (총 ${totalDuration}ms)`);
            logs.forEach(log => {
                const bar = '█'.repeat(Math.ceil(log.duration / 50));
                console.log(`  ├─ ${log.action.padEnd(30)} ${log.duration.toString().padStart(6)}ms ${bar}`);
                if (Object.keys(log.meta).length > 0) {
                    console.log(`  │  └─`, log.meta);
                }
            });
        });

        // 총 시간
        const totalTime = this.logs.reduce((sum, log) => sum + log.duration, 0);
        console.log('\n' + '='.repeat(60));
        console.log(`⚡ 총 측정 시간: ${totalTime}ms`);
        console.log('='.repeat(60) + '\n');

        // 느린 작업 경고
        const slowOps = this.logs.filter(log => log.duration > 500);
        if (slowOps.length > 0) {
            console.warn('⚠️  500ms 이상 걸린 작업:');
            slowOps.forEach(log => {
                console.warn(`  - ${log.category}: ${log.action} (${log.duration}ms)`);
            });
        }

        return {
            byCategory,
            totalTime,
            slowOps,
            logs: this.logs
        };
    }

    /**
     * 초기화
     */
    reset() {
        this.metrics = {};
        this.logs = [];
    }
}

// 전역 인스턴스
window.perfMonitor = new PerformanceMonitor();

/**
 * 편의 함수
 */
window.startPerfMeasure = (key) => window.perfMonitor.start(key);
window.endPerfMeasure = (key) => window.perfMonitor.end(key);
window.logPerf = (category, action, duration, meta) => window.perfMonitor.log(category, action, duration, meta);
window.generatePerfReport = () => window.perfMonitor.generateReport();




