// 기기 저장소 (로그인 없음). 서버로 보내지 않는다.
export type DocType = "certified" | "civil"; // 내용증명 | 일반 행정민원
export type DocStatus = "draft" | "review" | "done"; // 임시저장 | 검토중 | 완료

export interface CaseLog { id: string; date: string; text: string }
export interface CaseInfo {
  sentAt: string; // 발송·접수일
  method: string; // 우체국 창구, 인터넷우체국, 국민신문고 등
  trackingNo: string; // 등기번호·접수번호
  deliveredAt: string; // 도달일
  reply: "" | "waiting" | "replied" | "none";
  replyAt: string;
  replyNote: string;
  logs: CaseLog[];
}
export const emptyCase = (): CaseInfo => ({ sentAt: "", method: "", trackingNo: "", deliveredAt: "", reply: "", replyAt: "", replyNote: "", logs: [] });

export interface StoredDoc {
  id: string;
  type: DocType;
  title: string;
  status: DocStatus;
  updatedAt: string; // ISO
  data?: Record<string, unknown>;
  caseInfo?: CaseInfo;
}

const KEY = "ttobak.documents.v1";

export const TYPE_LABEL: Record<DocType, string> = { certified: "내용증명", civil: "일반 행정민원" };
export const STATUS_LABEL: Record<DocStatus, string> = { draft: "임시저장", review: "검토중", done: "완료" };

export function loadDocs(): StoredDoc[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as StoredDoc[]) : [];
    return Array.isArray(list) ? list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : [];
  } catch {
    return [];
  }
}

export function saveDocs(list: StoredDoc[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function deleteDoc(id: string) {
  return saveDocs(loadDocs().filter((d) => d.id !== id));
}

export function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

export function updateDoc(id: string, patch: Partial<StoredDoc>) {
  const list = loadDocs();
  const i = list.findIndex((d) => d.id === id);
  if (i < 0) return false;
  list[i] = { ...list[i], ...patch, updatedAt: new Date().toISOString() };
  return saveDocs(list);
}

// 목록에 보일 진행 상태
export function progressLabel(d: StoredDoc): { label: string; tone: "draft" | "review" | "done" | "sent" | "replied" } {
  const c = d.caseInfo;
  if (c?.reply === "replied") return { label: "회신 받음", tone: "replied" };
  if (c?.sentAt) return { label: "발송함", tone: "sent" };
  if (d.status === "done") return { label: "발송 준비", tone: "done" };
  if (d.status === "review") return { label: "검토중", tone: "review" };
  return { label: "작성 중", tone: "draft" };
}

export function dday(iso: string, from = new Date()) {
  if (!iso) return null;
  const t = new Date(iso + "T00:00:00");
  const f = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.round((t.getTime() - f.getTime()) / 86400000);
}
