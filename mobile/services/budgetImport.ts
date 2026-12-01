import { supabase } from "@/lib/supabase"; // ✅ 수정
import { excludeExistingBudgetRows, type BudgetImportRow } from "@/lib/budgetImport"; // ✅ 수정
import { loadBudgetTransactions } from "@/services/assoai"; // ✅ 수정

export async function resetBudgetTransactions(orgId: string): Promise<void> { // ✅ 수정
  if (!orgId) throw new Error("초기화할 조직을 선택해주세요."); // ✅ 수정
  const { data: auth, error: authError } = await supabase.auth.getSession(); // ✅ 수정
  if (authError) throw authError; // ✅ 수정
  if (!auth.session?.user) throw new Error("로그인 후 다시 시도해주세요."); // ✅ 수정
  const { error } = await supabase.from("financial_transactions").delete().eq("org_id", orgId); // ✅ 수정
  if (error) throw new Error(error.message); // ✅ 수정
  const remaining = await loadBudgetTransactions(orgId); // ✅ 수정
  if (remaining.length) throw new Error("원장이 비워지지 않았습니다. 삭제 권한을 확인하거나 새로고침 후 다시 시도해주세요."); // ✅ 수정
} // ✅ 수정

export async function importBudgetTransactions(orgId: string, rows: BudgetImportRow[]) { // ✅ 수정
  if (!orgId || !rows.length) throw new Error("조직과 불러올 내역을 확인해주세요."); // ✅ 수정
  const { data: auth, error: authError } = await supabase.auth.getSession(); // ✅ 수정
  if (authError) throw authError; // ✅ 수정
  if (!auth.session?.user) throw new Error("로그인 후 다시 시도해주세요."); // ✅ 수정
  const [existing, eventResult] = await Promise.all([ // ✅ 수정
    loadBudgetTransactions(orgId), // ✅ 수정
    supabase.from("events").select("id, name, year, start_date").eq("org_id", orgId) // ✅ 수정
  ]); // ✅ 수정
  if (eventResult.error) throw new Error(eventResult.error.message); // ✅ 수정
  const events = eventResult.data || []; // ✅ 수정
  const eventNames = new Map(events.map(event => [event.id, event.name || ""])); // ✅ 수정
  const newRows = excludeExistingBudgetRows(rows, existing.map(item => ({ // ✅ 수정
    date: (item.dateRaw || item.date).slice(0, 10), title: item.title, amount: item.amount, type: item.type, // ✅ 수정
    category: item.category === "미분류" ? "" : item.category, // ✅ 수정
    event: item.tags.find(tag => tag.startsWith("__event:"))?.slice(8) || (item.eventId ? eventNames.get(item.eventId) : "") || "", // ✅ 수정
    paymentMethod: item.paymentMethod || "", proof: item.proof, tags: item.tags.filter(tag => !tag.startsWith("__")) // ✅ 수정
  }))); // ✅ 수정
  if (!newRows.length) return { imported: 0, skipped: rows.length }; // ✅ 수정
  const values = newRows.map(row => { // ✅ 수정
    const event = events.find(event => event.name === row.event && Number(event.year || String(event.start_date || "").slice(0, 4)) === Number(row.date.slice(0, 4))); // ✅ 수정
    return { // ✅ 수정
      org_id: orgId, budget_id: null, event_id: event?.id || null, created_by: auth.session!.user.id, // ✅ 수정
      date: row.date, title: row.title, amount: row.amount, type: row.type, category: row.category || null, // ✅ 수정
      payment_method: row.paymentMethod || null, receipt_required: row.proof === "N", // ✅ 수정
      tags: [...row.tags, ...(row.event ? [`__event:${row.event}`] : [])] // ✅ 수정
    }; // ✅ 수정
  }); // ✅ 수정
  const { error } = await supabase.from("financial_transactions").insert(values); // ✅ 수정
  if (error) throw new Error(error.message); // ✅ 수정
  return { imported: newRows.length, skipped: rows.length - newRows.length }; // ✅ 수정
} // ✅ 수정
