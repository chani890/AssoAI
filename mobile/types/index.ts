import type { ComponentProps } from "react";
import type { Ionicons } from "@expo/vector-icons";

export type IconName = ComponentProps<typeof Ionicons>["name"];

export type DashboardStat = {
  id: string;
  label: string;
  value: string;
  icon: IconName;
  tone: "blue" | "green" | "amber";
};

export type QuickAction = {
  id: string;
  title: string;
  icon: IconName;
  route?: string;
};

export type Activity = {
  id: string;
  title: string;
  description: string;
  time: string;
  icon: IconName;
};

export type FileCategory = "전체" | "공문" | "회의록" | "예산" | "기타";

export type FileItem = {
  id: string;
  name: string;
  category: Exclude<FileCategory, "전체">;
  uploadedAt: string;
  uploadedAtRaw?: string; // ✅ 수정
  uploader: string;
  size: string;
  source: "웹 업로드" | "모바일 업로드" | "AI 생성";
  linkedLabel?: string;
  status?: string;
  eventId?: string | null;
};

export type FileDetail = FileItem & {
  rawText?: string;
  summary?: string;
  hasPersistedSummary?: boolean; // ✅ 수정
};

export type Meeting = {
  id: string;
  title: string;
  date: string;
  time: string;
  groupLabel: string;
  agenda: string;
  participantCount: number;
  status: string;
  decisionCount: number;
  todoCount: number;
  attachmentCount: number;
};

export type MeetingTodo = {
  id: string;
  assignee: string;
  task: string;
  due: string;
};

export type Expense = {
  id: string;
  vendor: string;
  category: string;
  amount: string;
  date: string;
};

export type FinancialTransaction = { // ✅ 수정
  id: string; // ✅ 수정
  title: string; // ✅ 수정
  type: "INCOME" | "EXPENSE"; // ✅ 수정
  amount: number; // ✅ 수정
  amountText: string; // ✅ 수정
  date: string; // ✅ 수정
  dateRaw?: string; // ✅ 수정
  category: string; // ✅ 수정
  eventId?: string | null; // ✅ 수정
  department?: string; // ✅ 수정
  paymentMethod?: string; // ✅ 수정
  tags: string[]; // ✅ 수정
  receiptId?: string | null; // ✅ 수정
  proof: "Y" | "N"; // ✅ 수정
}; // ✅ 수정

export type CalendarEvent = {
  id: string;
  name: string;
  eventType: string;
  startDate: string;
  endDate?: string;
  startDateRaw?: string;
  endDateRaw?: string;
  year?: number;
  description?: string;
  status?: string;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  sources?: string[];
};

export type TeamMessage = {
  id: string;
  author: string;
  role: string;
  text: string;
  time: string;
  createdAt?: string; // ✅ 수정
  mine?: boolean;
  uploadStatus?: "uploading" | "failed"; // ✅ 수정
  uploadProgress?: number; // ✅ 수정
  uploadFileName?: string; // ✅ 수정
  uploadMimeType?: string; // ✅ 수정
  uploadLocalUri?: string; // ✅ 수정
  uploadSize?: number; // ✅ 수정
};

export type AiInsight = {
  id: string;
  title: string;
  description: string;
  icon: IconName;
  tone: "blue" | "green" | "amber";
};
