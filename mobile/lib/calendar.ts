import type { CalendarEvent, FileItem } from "@/types"; // ✅ 수정

export const eventTypes = [ // ✅ 수정
  { value: "GENERAL_MEETING", label: "총회" }, // ✅ 수정
  { value: "MEETING", label: "회의·시험" }, // ✅ 수정
  { value: "ORIENTATION", label: "학사" }, // ✅ 수정
  { value: "FESTIVAL", label: "축제" }, // ✅ 수정
  { value: "WORKSHOP", label: "워크숍" }, // ✅ 수정
  { value: "GRADUATION", label: "졸업식" }, // ✅ 수정
  { value: "ELECTION", label: "선거" }, // ✅ 수정
  { value: "OTHER", label: "기타" } // ✅ 수정
]; // ✅ 수정

export function eventTypeLabel(value: string) { // ✅ 수정
  if (value === "HOLIDAY") return "공휴일"; // ✅ 수정
  return eventTypes.find((type) => type.value === value)?.label || "기타"; // ✅ 수정
} // ✅ 수정

export function dateKey(date: Date) { // ✅ 수정
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; // ✅ 수정
} // ✅ 수정

export function parseCalendarDate(value?: string) { // ✅ 수정
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T|\s)/); // ✅ 수정
  if (!match) return null; // ✅ 수정
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]); // ✅ 수정
  const date = new Date(year, month - 1, day); // ✅ 수정
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null; // ✅ 수정
} // ✅ 수정

export function eventStart(event: CalendarEvent) { // ✅ 수정
  return parseCalendarDate(event.startDateRaw); // ✅ 수정
} // ✅ 수정

export function eventEnd(event: CalendarEvent) { // ✅ 수정
  const start = eventStart(event); // ✅ 수정
  const end = parseCalendarDate(event.endDateRaw); // ✅ 수정
  return end && start && end >= start ? end : start; // ✅ 수정
} // ✅ 수정

export function eventOverlaps(event: CalendarEvent, from: Date, to = from) { // ✅ 수정
  const start = eventStart(event), end = eventEnd(event); // ✅ 수정
  return Boolean(start && end && start <= to && end >= from); // ✅ 수정
} // ✅ 수정

export function eventYear(event: CalendarEvent) { // ✅ 수정
  return event.year || eventStart(event)?.getFullYear() || null; // ✅ 수정
} // ✅ 수정

export function recordYear(file: FileItem, events: CalendarEvent[]) { // ✅ 수정
  const linked = events.find((event) => event.id === file.eventId); // ✅ 수정
  return (linked && eventYear(linked)) || parseCalendarDate(file.uploadedAtRaw)?.getFullYear() || null; // ✅ 수정
} // ✅ 수정

export function buildMonthCells(cursor: Date) { // ✅ 수정
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1); // ✅ 수정
  const total = Math.ceil((first.getDay() + new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate()) / 7) * 7; // ✅ 수정
  return Array.from({ length: total }, (_, i) => new Date(cursor.getFullYear(), cursor.getMonth(), i - first.getDay() + 1)); // ✅ 수정
} // ✅ 수정

export function sortCalendarEvents(events: CalendarEvent[]) { // ✅ 수정
  return [...events].sort((a, b) => (eventStart(a)?.getTime() ?? Infinity) - (eventStart(b)?.getTime() ?? Infinity) || a.name.localeCompare(b.name, "ko")); // ✅ 수정
} // ✅ 수정

export type CalendarRecordFolder = { id: string; name: string; note: string; files: FileItem[]; event?: CalendarEvent }; // ✅ 수정

export function eventPeriod(event: CalendarEvent) { // ✅ 수정
  const start = eventStart(event), end = eventEnd(event); // ✅ 수정
  if (!start) { // ✅ 수정
    const recorded = event.description?.match(/^기록 일정: (.+)$/m)?.[1]; // ✅ 수정
    if (recorded) { // ✅ 수정
      const periods = recorded.split(", ").map((period) => { // ✅ 수정
        const [from, to = from] = period.split(" ~ "); // ✅ 수정
        return parseCalendarDate(from) && parseCalendarDate(to) ? eventPeriod({ ...event, description: undefined, startDateRaw: from, endDateRaw: to }) : null; // ✅ 수정
      }).filter(Boolean); // ✅ 수정
      if (periods.length) return periods.join(" · "); // ✅ 수정
    } // ✅ 수정
    return "날짜 미정"; // ✅ 수정
  } // ✅ 수정
  const crossesYear = end && start.getFullYear() !== end.getFullYear(); // ✅ 수정
  const format = (date: Date) => `${crossesYear ? `${date.getFullYear()}.` : ""}${date.getMonth() + 1}.${date.getDate()}`; // ✅ 수정
  return end && dateKey(start) !== dateKey(end) ? `${format(start)} – ${format(end)}` : format(start); // ✅ 수정
} // ✅ 수정

export function buildRecordFolders(events: CalendarEvent[], files: FileItem[], year: number): CalendarRecordFolder[] { // ✅ 수정
  const yearFiles = files.filter((file) => recordYear(file, events) === year); // ✅ 수정
  const meetingIds = new Set(events.filter((event) => event.eventType === "MEETING").map((event) => event.id)); // ✅ 수정
  const knownIds = new Set(events.filter((event) => event.eventType !== "HOLIDAY").map((event) => event.id)); // ✅ 수정
  const isMeeting = (file: FileItem) => Boolean(file.eventId && meetingIds.has(file.eventId)) || (file.category === "회의록" && (!file.eventId || !knownIds.has(file.eventId))); // ✅ 수정
  const yearEvents = sortCalendarEvents(events).filter((event) => eventYear(event) === year && event.eventType !== "MEETING" && event.eventType !== "HOLIDAY"); // ✅ 수정
  return [ // ✅ 수정
    { id: "meetings", name: "회의록", note: "정기·임시 회의 기록", files: yearFiles.filter(isMeeting) }, // ✅ 수정
    ...yearEvents.map((event) => ({ id: event.id, name: event.name, note: eventPeriod(event), event, files: yearFiles.filter((file) => file.eventId === event.id && !isMeeting(file)) })), // ✅ 수정
    { id: "unfiled", name: "미분류 파일", note: "아직 일정에 연결하지 않은 자료", files: yearFiles.filter((file) => !isMeeting(file) && (!file.eventId || !knownIds.has(file.eventId))) } // ✅ 수정
  ]; // ✅ 수정
} // ✅ 수정
