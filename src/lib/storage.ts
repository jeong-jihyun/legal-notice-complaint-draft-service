// 기기 저장소 (로그인 없음). 서버로 보내지 않는다.
export type DocType = "certified" | "civil"; // 내용증명 | 일반 행정민원
export type DocStatus = "draft" | "review" | "done"; // 임시저장 | 검토중 | 완료

export interface StoredDoc {
  id: string;
  type: DocType;
  title: string;
  status: DocStatus;
  updatedAt: string; // ISO
  data?: Record<string, unknown>;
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
