import data from "@/data/korean-holidays.json"; // ✅ 수정
import type { CalendarEvent } from "@/types"; // ✅ 수정

// 월력요항 기반 공개 자료: https://github.com/hyunbinseo/holidays-kr (MIT). // ✅ 수정
const holidays = data as Record<string, string[]>; // ✅ 수정
export const holidayYears = [...new Set(Object.keys(holidays).map((day) => Number(day.slice(0, 4))))].sort(); // ✅ 수정
export function koreanHolidays(year: number): CalendarEvent[] { // ✅ 수정
  return Object.entries(holidays).filter(([day]) => day.startsWith(`${year}-`)).map(([day, names]) => ({ // ✅ 수정
    id: `holiday:${day}`, name: names.join(" · "), eventType: "HOLIDAY", startDate: day, endDate: day, startDateRaw: day, endDateRaw: day, year, // ✅ 수정
    description: "대한민국 공휴일 · 기본 달력에 표시됩니다." // ✅ 수정
  })); // ✅ 수정
} // ✅ 수정
export function withKoreanHolidays(events: CalendarEvent[], years: number[]) { // ✅ 수정
  const dates = new Set(events.filter((event) => event.eventType === "HOLIDAY").map((event) => event.startDateRaw?.slice(0, 10))); // ✅ 수정
  return [...events, ...[...new Set(years)].flatMap(koreanHolidays).filter((event) => !dates.has(event.startDateRaw))]; // ✅ 수정
} // ✅ 수정
