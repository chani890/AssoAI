import type { FinancialTransaction } from "@/types";

// 합계는 조회 범위의 전체 거래로 계산하고 답변에 전달할 상세 행만 제한한다.
export function buildBudgetContext(transactions: FinancialTransaction[], question: string, now = new Date(), previousQuestion = "") {
  const periodPattern = /(?:20\d{2}[-./]\d{1,2}|\d{1,2}\s*월|이번\s*달|지난\s*달|저번\s*달|다음\s*달|작년|올해|내년|20\d{2}\s*년)/;
  const followUp = /그럼|그러면|그달|그 달|해당|지출|수입|예산|자세|내역|증빙|카테고리|분류|비중|항목|분석|합계|총액|얼마|가장|많이/.test(question);
  const periodText = periodPattern.test(question) ? question : /전체\s*기간|모든\s*기간|전체\s*연도/.test(question) ? "" : followUp ? previousQuestion : "";
  const explicitYear = periodText.match(/(20\d{2})(?:\s*년|[-./])/);
  let year = explicitYear ? Number(explicitYear[1]) : now.getFullYear() + (/작년/.test(periodText) ? -1 : /내년/.test(periodText) ? 1 : 0);
  const months = [...periodText.matchAll(/(?:^|[^\d])(1[0-2]|0?[1-9])\s*월/g)].map(match => Number(match[1]));
  const isoMonth = periodText.match(/20\d{2}[-./](1[0-2]|0?[1-9])(?:\D|$)/);
  if (isoMonth) months.push(Number(isoMonth[1]));
  if (/이번\s*달|지난\s*달|저번\s*달|다음\s*달/.test(periodText)) {
    const relative = new Date(now.getFullYear(), now.getMonth() + (/지난|저번/.test(periodText) ? -1 : /다음/.test(periodText) ? 1 : 0), 1);
    year = relative.getFullYear(); months.push(relative.getMonth() + 1);
  }
  const hasPeriod = Boolean(periodText && periodPattern.test(periodText));
  const dateOf = (item: FinancialTransaction) => (item.dateRaw || item.date).slice(0, 10);
  const selected = transactions.filter(item => {
    if (!hasPeriod) return true;
    const date = dateOf(item).match(/^(\d{4})-(\d{2})/);
    if (!date || Number(date[1]) !== year) return false;
    const month = Number(date[2]);
    if (months.length === 2 && /부터|~|～|까지/.test(periodText)) return month >= Math.min(...months) && month <= Math.max(...months);
    return !months.length || months.includes(month);
  });
  const sum = (rows: FinancialTransaction[], type: FinancialTransaction["type"]) => rows.filter(item => item.type === type).reduce((total, item) => total + item.amount, 0);
  const income = sum(selected, "INCOME"), expense = sum(selected, "EXPENSE");
  const monthly = new Map<string, FinancialTransaction[]>();
  for (const item of selected) { const key = dateOf(item).slice(0, 7); monthly.set(key, [...(monthly.get(key) || []), item]); }
  const categories = new Map<string, number>();
  for (const item of selected.filter(item => item.type === "EXPENSE")) categories.set(item.category || "미분류", (categories.get(item.category || "미분류") || 0) + item.amount);
  const details = selected.slice(0, 100).map(item => JSON.stringify({ 날짜: dateOf(item), 구분: item.type, 내용: item.title, 금액: item.amount, 분류: item.category, 증빙: item.proof }));
  const scope = hasPeriod ? `${year}년${months.length ? ` ${[...new Set(months)].join(", ")}월${months.length === 2 && /부터|~|～|까지/.test(periodText) ? " 사이 전체" : ""}` : " 전체"}` : "전체 기간";
  return [
    `예산 원장 (출처: 예산 원장, 조회 전체 ${transactions.length}건, 선택 기간: ${scope}). 연도 생략 시 사용자 현재 연도 ${now.getFullYear()}년 기준.`,
    `등록된 원장 기간: ${[...new Set(transactions.map(item => dateOf(item).slice(0, 7)))].sort().join(", ") || "없음"}`,
    `기간 일치 ${selected.length}건. 수입 ${income}원, 지출 ${expense}원, 기간 순증감 ${income - expense}원, 증빙누락 ${selected.filter(item => item.type === "EXPENSE" && item.proof === "N").length}건. 기간 순증감은 기초 잔액을 포함한 잔액이 아닙니다.`,
    `월별 전체 합계: ${[...monthly].sort(([a], [b]) => a.localeCompare(b)).map(([month, rows]) => `${month}: ${rows.length}건, 수입 ${sum(rows, "INCOME")}원, 지출 ${sum(rows, "EXPENSE")}원`).join("; ") || "선택 기간 거래 없음"}`,
    `지출 카테고리별 전체 집계: ${[...categories].sort((a, b) => b[1] - a[1]).map(([name, amount]) => `${name}: ${amount}원 (${expense ? (amount / expense * 100).toFixed(1) : "0.0"}%)`).join("; ") || "지출 없음"}. 비중은 소수점 반올림으로 합계가 100%와 조금 다를 수 있습니다.`,
    `선택 기간 상세 ${details.length}/${selected.length}건${selected.length > details.length ? " (상세 일부 생략, 위 합계는 기간 전체 기준이며 누락된 상세를 추측하지 마세요)" : " (전체)"}:\n${details.join("\n") || "없음"}`,
    "예산 질문에는 이 원장을 우선 사용하고, 최근 지출 목록이나 문서 검색 결과가 없다는 이유로 원장 내역도 없다고 답하지 마세요. 기간 거래가 없으면 선택 기간과 등록된 다른 기간을 구분해 설명하세요."
  ].join("\n");
}
