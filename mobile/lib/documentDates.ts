import { parseCalendarDate } from "@/lib/calendar"; // ✅ 수정

export type EventDateDocument = { id: string; name: string; text: string }; // ✅ 수정
export type DocumentDateProposal = { startDate: string; endDate: string; sources: { name: string; quote: string }[] }; // ✅ 수정

function quotedDates(quote: string) { // ✅ 수정
  const dates = new Set<string>(); // ✅ 수정
  let year = ""; // ✅ 수정
  const pattern = /(?:(\d{4})\s*(?:년|[-./])\s*)?(\d{1,2})\s*(?:월|[-./])\s*(\d{1,2})\s*일?/g; // ✅ 수정
  for (const match of quote.matchAll(pattern)) { // ✅ 수정
    if (match[1]) year = match[1]; // ✅ 수정
    if (!year) continue; // ✅ 수정
    const value = `${year}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`; // ✅ 수정
    if (parseCalendarDate(value)) dates.add(value); // ✅ 수정
  } // ✅ 수정
  return dates; // ✅ 수정
} // ✅ 수정
export function validateDocumentDateProposal(raw: string, documents: EventDateDocument[], eventYear?: number): DocumentDateProposal { // ✅ 수정
  const result = JSON.parse(raw); // ✅ 수정
  if (!Array.isArray(result.candidates) || !result.candidates.length) throw new Error("문서에서 행사 날짜를 확인하지 못했습니다. 행사일이 적힌 문서를 연결하거나 날짜를 직접 입력해주세요."); // ✅ 수정
  const sources: DocumentDateProposal["sources"] = []; // ✅ 수정
  const ranges = new Set<string>(); // ✅ 수정
  const normalize = (text: string) => text.replace(/\s+/g, " ").trim(); // ✅ 수정
  for (const candidate of result.candidates) { // ✅ 수정
    const { startDate, endDate, sourceId, quote } = candidate; // ✅ 수정
    const source = documents.find((document) => document.id === sourceId); // ✅ 수정
    if (!source || typeof quote !== "string" || !quote.trim() || quote.length > 600 || !normalize(source.text).includes(normalize(quote))) throw new Error("날짜의 원문 근거를 검증하지 못했습니다. 기존 날짜는 유지했습니다."); // ✅ 수정
    const dates = quotedDates(quote); // ✅ 수정
    if (typeof startDate !== "string" || typeof endDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || !dates.has(startDate) || !dates.has(endDate) || endDate < startDate || (eventYear && Number(startDate.slice(0, 4)) !== eventYear)) throw new Error("문서에서 해당 연도의 시작일·종료일을 검증하지 못했습니다. 기존 날짜는 유지했습니다."); // ✅ 수정
    ranges.add(`${startDate}/${endDate}`); // ✅ 수정
    sources.push({ name: source.name, quote }); // ✅ 수정
  } // ✅ 수정
  if (ranges.size !== 1) throw new Error(`문서마다 행사 날짜가 다릅니다. 원문을 확인해 날짜를 직접 선택해주세요.\n${[...ranges].join("\n")}`); // ✅ 수정
  const [startDate, endDate] = [...ranges][0].split("/"); // ✅ 수정
  return { startDate, endDate, sources }; // ✅ 수정
} // ✅ 수정
