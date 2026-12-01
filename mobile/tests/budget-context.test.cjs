// ✅ 수정: 월별 원장이 최신 거래 제한 때문에 답변 근거에서 빠지지 않도록 검사합니다.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const path = require('node:path');
const box = { exports: {}, Map, Set, Date };
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../lib/budgetContext.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, box);
const build = box.exports.buildBudgetContext;
const now = new Date(2026, 10, 12);
const row = (dateRaw, title, amount = 100, type = 'EXPENSE') => ({ id: title, date: '표시 날짜', dateRaw, title, amount, type, category: '운영비', proof: 'Y', tags: [], amountText: `${amount}원` });
const rows = [...Array.from({ length: 20 }, (_, i) => row('2026-12-01', `12월항목${i}`)), row('2026-11-01', '11월수입', 500, 'INCOME'), row('2026-11-03', '11월지출', 200), row('2025-11-01', '작년항목', 900), row('2026-10-01', '10월항목', 300)];
test('November includes its actual rows beyond the twelve most recent transactions', () => {
 const result = build(rows, '11월 예산 내역', now);
 assert.match(result, /기간 일치 2건/); assert.match(result, /수입 500원, 지출 200원/);
 assert.match(result, /11월지출/); assert.doesNotMatch(result, /12월항목|작년항목/);
});
test('explicit year and ISO month override current year', () => {
 for (const question of ['2025년 11월 지출', '2025-11 내역']) assert.match(build(rows, question, now), /작년항목/);
});
test('relative month crosses year boundary', () => {
 assert.match(build([row('2025-12-01', '연말지출')], '지난달 지출', new Date(2026, 0, 5)), /연말지출/);
});
test('follow-up preserves previous period but a new month overrides it', () => {
 assert.match(build(rows, '그럼 지출만', now, '11월 예산'), /기간 일치 2건/);
 assert.match(build(rows, '10월은?', now, '11월 예산'), /10월항목/);
});
test('range includes intervening months', () => {
 assert.match(build(rows, '10월부터 12월까지 예산', now), /기간 일치 23건/);
});
test('missing month is distinct from empty ledger', () => {
 const result = build(rows, '9월 예산', now); assert.match(result, /조회 전체 24건/); assert.match(result, /기간 일치 0건/);
});
test('large month totals include all rows even if detailed rows are truncated', () => {
 const result = build(Array.from({ length: 110 }, (_, i) => row('2026-11-01', `항목${i}`)), '11월 예산', now);
 assert.match(result, /지출 11000원/); assert.match(result, /상세 100\/110건/); assert.match(result, /상세 일부 생략/);
});
test('category breakdown is computed over all selected expenses and excludes income', () => {
 const result = build([row('2026-11-01', '수입', 500, 'INCOME'), row('2026-11-02', '비용', 200), { ...row('2026-11-03', '물품', 300), category: '물품비' }], '11월 분석', now);
 assert.match(result, /물품비: 300원 \(60.0%\)/); assert.match(result, /운영비: 200원 \(40.0%\)/);
});
test('category follow-up keeps month while explicit all-period request removes it', () => {
 assert.match(build(rows, '카테고리별로 분석해줘', now, '11월 예산'), /기간 일치 2건/);
 assert.match(build(rows, '전체 기간 예산', now, '11월 예산'), /기간 일치 24건/);
});
