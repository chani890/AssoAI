import { read, SSF, utils } from "xlsx";

export type BudgetImportRow = {
  date: string;
  title: string;
  amount: number;
  type: "INCOME" | "EXPENSE";
  category: string;
  event: string;
  paymentMethod: string;
  proof: "Y" | "N";
  tags: string[];
};

export const MAX_BUDGET_IMPORT_ROWS = 5000;
export const MAX_BUDGET_FILE_BYTES = 5 * 1024 * 1024;

function columnName(value: unknown): string {
  const name = String(value ?? "").trim().replace(/\s/g, "");
  if (/^(일자|날짜|date)$/i.test(name)) return "date";
  if (/^(거래내역|내역|적요|title|name|item)$/i.test(name)) return "title";
  if (/^(금액(\(원\))?|amount)$/i.test(name)) return "amount";
  if (/^(수입지출|구분|유형|type)$/i.test(name)) return "type";
  if (/^(항목|분류|category)$/i.test(name)) return "category";
  if (/^(행사명|행사|event)$/i.test(name)) return "event";
  if (/^(결제수단|결제방법|method)$/i.test(name)) return "paymentMethod";
  if (/^(증빙|proof)$/i.test(name)) return "proof";
  if (/^(태그|tags)$/i.test(name)) return "tags";
  return "";
}

function dateText(value: unknown, date1904: boolean): string {
  let parts: number[];
  if (typeof value === "number") {
    const parsed = SSF.parse_date_code(value, { date1904 });
    if (!parsed) throw new Error("날짜를 확인해주세요.");
    parts = [parsed.y, parsed.m, parsed.d];
  } else {
    const match = String(value ?? "").trim().match(/^(\d{4})[-./년]\s*(\d{1,2})[-./월]\s*(\d{1,2})(?:일)?(?:\s.*|T.*)?$/);
    if (!match) throw new Error("날짜는 YYYY-MM-DD 형식으로 입력해주세요.");
    parts = match.slice(1, 4).map(Number);
  }
  const [year, month, day] = parts;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (year < 1900 || year > 2100 || date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) throw new Error("존재하지 않는 날짜입니다.");
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// 엑셀 헤더를 표준 이름으로 맞추고 거래 날짜·금액·유형을 확인한다.
export function parseBudgetWorkbook(base64: string): BudgetImportRow[] {
  const workbook = read(base64, { type: "base64", cellDates: false, sheetRows: MAX_BUDGET_IMPORT_ROWS + 12 });
  const output: BudgetImportRow[] = [];
  const issues: string[] = [];
  let sheets = 0;
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const data = utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: "", blankrows: true, raw: true });
    const headerIndex = data.slice(0, 10).findIndex(row => ["date", "title", "amount", "type"].every(key => row.some(cell => columnName(cell) === key)));
    if (headerIndex < 0) continue;
    sheets++;
    const fullRange = utils.decode_range(sheet["!fullref"] || sheet["!ref"] || "A1");
    if (fullRange.e.r > MAX_BUDGET_IMPORT_ROWS + headerIndex) throw new Error(`한 번에 최대 ${MAX_BUDGET_IMPORT_ROWS.toLocaleString()}건까지 불러올 수 있습니다.`);
    const columns: Record<string, number> = {};
    data[headerIndex].forEach((cell, index) => { const key = columnName(cell); if (key) columns[key] = index; });
    for (let index = headerIndex + 1; index < data.length; index++) {
      const row = data[index];
      if (row.every(cell => cell === "" || cell == null)) continue;
      const cell = (key: string) => columns[key] === undefined ? "" : row[columns[key]];
      const text = (key: string) => String(cell(key) ?? "").trim();
      if (!text("date") && /^(합계|소계|총계)$/.test(text("title"))) continue;
      try {
        const title = text("title");
        if (!title) throw new Error("거래내역이 비어 있습니다.");
        const rawAmount = text("amount").replace(/[,₩원\s]/g, "");
        if (!/^-?\d+(?:\.\d+)?$/.test(rawAmount)) throw new Error("금액은 숫자로 입력해주세요.");
        const amount = Math.abs(Number(rawAmount));
        if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 100000000000) throw new Error("금액은 1원 이상인 정수여야 합니다.");
        const rawType = text("type").toUpperCase();
        if (!["수입", "입금", "INCOME", "지출", "출금", "EXPENSE"].includes(rawType)) throw new Error("수입지출은 '수입' 또는 '지출'로 입력해주세요.");
        const rawProof = text("proof").toUpperCase();
        if (rawProof && !["Y", "N", "완료", "미비", "누락", "있음", "없음"].includes(rawProof)) throw new Error("증빙은 Y 또는 N으로 입력해주세요.");
        output.push({
          date: dateText(cell("date"), !!workbook.Workbook?.WBProps?.date1904), title, amount,
          type: ["수입", "입금", "INCOME"].includes(rawType) ? "INCOME" : "EXPENSE",
          category: text("category"), event: text("event"), paymentMethod: text("paymentMethod"),
          proof: ["Y", "완료", "있음"].includes(rawProof) ? "Y" : "N",
          tags: text("tags").split(/[,|/]/).map(tag => tag.trim().replace(/^#/, "")).filter(tag => tag && !tag.startsWith("__"))
        });
      } catch (error) {
        issues.push(`${sheetName} ${index + 1}행: ${error instanceof Error ? error.message : "입력값을 확인해주세요."}`);
      }
    }
  }
  if (!sheets) throw new Error("일자·거래내역·금액·수입지출 열이 있는 시트를 찾지 못했습니다.");
  if (issues.length) throw new Error(`${issues.slice(0, 3).join("\n")}${issues.length > 3 ? `\n외 ${issues.length - 3}건` : ""}\n파일을 수정한 뒤 다시 불러와주세요. 아직 저장하지 않았습니다.`);
  if (!output.length) throw new Error("불러올 거래내역이 없습니다.");
  if (output.length > MAX_BUDGET_IMPORT_ROWS) throw new Error(`한 번에 최대 ${MAX_BUDGET_IMPORT_ROWS.toLocaleString()}건까지 불러올 수 있습니다.`);
  return output;
}

export function budgetRowKey(row: BudgetImportRow): string {
  return JSON.stringify([row.date, row.title.trim(), row.amount, row.type, row.category === "미분류" ? "" : row.category, row.event, row.paymentMethod]);
}

// 이미 저장된 거래와 일치하는 입력 행을 제외한다.
export function excludeExistingBudgetRows(rows: BudgetImportRow[], existing: BudgetImportRow[]): BudgetImportRow[] {
  const counts = new Map<string, number>();
  existing.forEach(row => { const key = budgetRowKey(row); counts.set(key, (counts.get(key) || 0) + 1); });
  return rows.filter(row => {
    const key = budgetRowKey(row), count = counts.get(key) || 0;
    if (!count) return true;
    counts.set(key, count - 1);
    return false;
  });
}
