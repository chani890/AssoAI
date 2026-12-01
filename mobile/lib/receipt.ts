import { parseCalendarDate } from "@/lib/calendar"; // ✅ 수정

export type ReceiptOcrResult = { // ✅ 수정
  isReceipt: boolean; // ✅ 수정
  vendor: string | null; // ✅ 수정
  amount: number | null; // ✅ 수정
  date: string | null; // ✅ 수정
  paymentMethod: string | null; // ✅ 수정
  items: string[]; // ✅ 수정
  warnings: string[]; // ✅ 수정
}; // ✅ 수정

export type ReceiptExpenseInput = { // ✅ 수정
  vendor: string; // ✅ 수정
  amount: string; // ✅ 수정
  date: string; // ✅ 수정
  category: string; // ✅ 수정
  paymentMethod?: string; // ✅ 수정
  eventId?: string | null; // ✅ 수정
}; // ✅ 수정

export const receiptCategories = ["회의비", "행사비", "홍보비", "운영비", "물품구입비", "기타"]; // ✅ 수정
export const maxReceiptImageBytes = 6 * 1024 * 1024; // ✅ 수정

function cleanText(value: unknown, limit = 160) { // ✅ 수정
  return typeof value === "string" && value.trim() ? value.trim().slice(0, limit) : null; // ✅ 수정
} // ✅ 수정

export function receiptImageData(base64: string) { // ✅ 수정
  const value = base64.replace(/^data:image\/[\w.+-]+;base64,/, "").replace(/\s/g, ""); // ✅ 수정
  if (!value || value.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new Error("사진 데이터를 읽지 못했습니다. 사진을 다시 선택해주세요."); // ✅ 수정
  const bytes = value.length * 3 / 4 - (value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0); // ✅ 수정
  if (bytes > maxReceiptImageBytes) throw new Error("사진은 6MB 이하로 선택해주세요. 영수증 부분만 촬영하면 용량을 줄일 수 있습니다."); // ✅ 수정
  const mimeType = value.startsWith("/9j/") ? "image/jpeg" : value.startsWith("iVBORw0KGgo") ? "image/png" : value.startsWith("UklGR") ? "image/webp" : ""; // ✅ 수정
  if (!mimeType) throw new Error("JPG, PNG, WebP 사진을 선택해주세요."); // ✅ 수정
  return { base64: value, mimeType, bytes, extension: mimeType.split("/")[1] === "jpeg" ? "jpg" : mimeType.split("/")[1] }; // ✅ 수정
} // ✅ 수정

export function parseReceiptOcr(raw: string): ReceiptOcrResult { // ✅ 수정
  let data: Record<string, unknown>; // ✅ 수정
  try { // ✅ 수정
    const parsed = JSON.parse(raw); // ✅ 수정
    if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") throw new Error(); // ✅ 수정
    data = parsed; // ✅ 수정
  } catch { throw new Error("인식 결과를 읽지 못했습니다. 다시 인식하거나 직접 입력해주세요."); } // ✅ 수정
  const isReceipt = data.is_receipt === true; // ✅ 수정
  if (!isReceipt) return { isReceipt: false, vendor: null, amount: null, date: null, paymentMethod: null, items: [], warnings: ["영수증으로 확인되지 않았습니다. 사진을 확인하거나 직접 입력해주세요."] }; // ✅ 수정
  const vendor = cleanText(data.vendor); // ✅ 수정
  const amount = data.currency === "KRW" && typeof data.amount === "number" && Number.isSafeInteger(data.amount) && data.amount > 0 ? data.amount : null; // ✅ 수정
  const date = typeof data.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(data.date) && parseCalendarDate(data.date) ? data.date : null; // ✅ 수정
  const paymentMethod = typeof data.payment_method === "string" && ["카드", "현금", "계좌이체"].includes(data.payment_method) ? data.payment_method : null; // ✅ 수정
  const warnings = Array.isArray(data.warnings) ? data.warnings.map((item) => cleanText(item, 200)).filter((item): item is string => Boolean(item)).slice(0, 5) : []; // ✅ 수정
  if (!vendor) warnings.push("사용처를 직접 확인해주세요."); // ✅ 수정
  if (amount === null) warnings.push("원화 결제 총액을 직접 확인해주세요."); // ✅ 수정
  if (!date) warnings.push("결제 날짜를 직접 확인해주세요."); // ✅ 수정
  return { isReceipt, vendor, amount, date, paymentMethod, items: Array.isArray(data.items) ? data.items.map((item) => cleanText(item)).filter((item): item is string => Boolean(item)).slice(0, 20) : [], warnings: [...new Set(warnings)] }; // ✅ 수정
} // ✅ 수정

export function validateReceiptExpense(input: ReceiptExpenseInput) { // ✅ 수정
  if (!input.vendor.trim()) throw new Error("사용처를 입력해주세요."); // ✅ 수정
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date) || !parseCalendarDate(input.date)) throw new Error("결제 날짜를 YYYY-MM-DD 형식으로 확인해주세요."); // ✅ 수정
  if (!/^\d+(?:,\d{3})*$/.test(input.amount.trim()) && !/^\d+$/.test(input.amount.trim())) throw new Error("결제 금액은 원 단위의 정수로 입력해주세요."); // ✅ 수정
  const amount = Number(input.amount.replace(/,/g, "").trim()); // ✅ 수정
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("결제 금액은 0원보다 큰 정수로 입력해주세요."); // ✅ 수정
  if (!receiptCategories.includes(input.category)) throw new Error("지출 분류를 선택해주세요."); // ✅ 수정
  return { ...input, vendor: input.vendor.trim().slice(0, 160), amount }; // ✅ 수정
} // ✅ 수정

// 저장 재시도 시 같은 ID를 사용해 지출 중복 등록을 방지합니다. // ✅ 수정
export function createReceiptDraftId() { // ✅ 수정
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => { // ✅ 수정
    const value = Math.floor(Math.random() * 16); // ✅ 수정
    return (char === "x" ? value : (value & 3) | 8).toString(16); // ✅ 수정
  }); // ✅ 수정
} // ✅ 수정
