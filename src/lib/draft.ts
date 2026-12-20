// 작성 중인 서류 한 건의 입력값. 이용자가 적은 원문을 그대로 보존한다(FR-03).
import { DocType, StoredDoc, loadDocs, saveDocs } from "./storage";

export interface Fact {
  id: string;
  date: string; // YYYY-MM-DD, 비어 있으면 미입력
  dateUnknown: boolean;
  text: string;
}
export interface Attachment {
  id: string;
  name: string;
  date: string;
  have: boolean;
}
export interface Draft {
  type: DocType;
  purpose: string;
  purposeOther: string;
  ack: { scope: boolean; privacy: boolean; review: boolean };
  sender: { name: string; address: string; phone: string };
  receiver: { name: string; address: string }; // 내용증명: 받는 사람
  agency: { name: string; dept: string }; // 행정민원: 대상 기관(선택)
  place: string; // 행정민원: 발생 장소
  facts: Fact[];
  request: { text: string; amount: string; replyBy: string; replyMethod: string };
  attachments: Attachment[];
  step: number;
}

export const PURPOSES: Record<DocType, { key: string; label: string; desc: string }[]> = {
  certified: [
    { key: "deposit", label: "보증금 반환 요청", desc: "계약이 끝났는데 보증금을 돌려받지 못한 경우" },
    { key: "payment", label: "대금 지급 요청", desc: "물건·용역 대금이나 빌려준 돈을 받지 못한 경우" },
    { key: "contract", label: "계약 관련 사실 통지", desc: "계약 해지·갱신 거절 등 의사를 알리는 경우" },
    { key: "other", label: "기타 사실 통지", desc: "위에 없는 내용을 상대방에게 알리는 경우" },
  ],
  civil: [
    { key: "living", label: "생활 불편", desc: "소음·쓰레기·불법 주정차 등 일상 불편" },
    { key: "facility", label: "시설 개선 요청", desc: "도로·가로등·공원 시설 등의 고장이나 개선" },
    { key: "safety", label: "안전 위험 신고", desc: "파손·붕괴 우려 등 위험해 보이는 곳" },
    { key: "other", label: "기타 민원", desc: "위에 없는 내용을 기관에 요청하는 경우" },
  ],
};

export const STEPS: Record<DocType, string[]> = {
  certified: ["목적 선택", "작성 안내", "보내는·받는 사람", "사실관계", "요청사항", "첨부자료", "입력 확인"],
  civil: ["민원 유형", "작성 안내", "신청인·대상 기관", "발생 장소·사실", "요청 조치", "첨부자료", "입력 확인"],
};

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function emptyDraft(type: DocType): Draft {
  return {
    type,
    purpose: "",
    purposeOther: "",
    ack: { scope: false, privacy: false, review: false },
    sender: { name: "", address: "", phone: "" },
    receiver: { name: "", address: "" },
    agency: { name: "", dept: "" },
    place: "",
    facts: [{ id: uid(), date: "", dateUnknown: false, text: "" }],
    request: { text: "", amount: "", replyBy: "", replyMethod: "" },
    attachments: [],
    step: 0,
  };
}

export function purposeLabel(d: Draft) {
  if (d.purpose === "other") return d.purposeOther.trim() || (d.type === "certified" ? "기타 사실 통지" : "기타 민원");
  return PURPOSES[d.type].find((p) => p.key === d.purpose)?.label || "";
}

export function draftTitle(d: Draft) {
  const p = purposeLabel(d) || (d.type === "certified" ? "내용증명" : "행정민원");
  const who = d.type === "certified" ? d.receiver.name.trim() : d.agency.name.trim();
  return who ? `${p} — ${who}` : p;
}

/* ── 검증 ───────────────────────── */
export type Errors = Record<string, string>;

const blank = (v: string) => !v || !v.trim();

// 주민등록번호처럼 보이는 숫자, 계좌 비밀번호·인증번호 언급을 찾는다 (입력 금지 안내용).
const RRN = /\b\d{6}\s*[-–]?\s*[1-8]\d{6}\b/;
export function sensitiveWarning(v: string): string {
  if (!v) return "";
  if (RRN.test(v)) return "주민등록번호로 보이는 숫자가 있어요. 문서에 필요하지 않으니 지워 주세요.";
  if (/(비밀번호|인증번호|OTP|CVC)\s*[:：]?\s*\d{3,}/i.test(v)) return "비밀번호·인증번호로 보이는 내용이 있어요. 입력하지 말아 주세요.";
  return "";
}

export function validateStep(d: Draft, step: number): Errors {
  const e: Errors = {};
  const cert = d.type === "certified";
  switch (step) {
    case 0:
      if (!d.purpose) e.purpose = cert ? "목적을 하나 골라 주세요." : "민원 유형을 하나 골라 주세요.";
      if (d.purpose === "other" && blank(d.purposeOther)) e.purposeOther = "어떤 내용인지 짧게 적어 주세요.";
      break;
    case 1:
      if (!d.ack.scope || !d.ack.privacy || !d.ack.review) e.ack = "세 가지 안내를 모두 확인해 주세요.";
      break;
    case 2:
      if (blank(d.sender.name)) e["sender.name"] = cert ? "보내는 사람 이름을 적어 주세요." : "신청인 이름을 적어 주세요.";
      if (cert && blank(d.sender.address)) e["sender.address"] = "보내는 사람 주소를 적어 주세요. 내용증명에는 주소가 필요해요.";
      if (!cert && blank(d.sender.phone)) e["sender.phone"] = "기관이 회신할 연락처를 적어 주세요.";
      if (cert && blank(d.receiver.name)) e["receiver.name"] = "받는 사람 이름(상호)을 적어 주세요.";
      if (cert && blank(d.receiver.address)) e["receiver.address"] = "받는 사람 주소를 적어 주세요.";
      break;
    case 3:
      if (!cert && blank(d.place)) e.place = "일이 생긴 장소를 적어 주세요.";
      if (!d.facts.some((f) => !blank(f.text))) e.facts = "일어난 일을 한 가지 이상 적어 주세요.";
      d.facts.forEach((f) => {
        if (!blank(f.text) && !f.date && !f.dateUnknown) e[`fact.${f.id}`] = "날짜를 고르거나 '날짜 모름'에 표시해 주세요.";
      });
      break;
    case 4:
      if (blank(d.request.text)) e["request.text"] = cert ? "상대방에게 요청할 내용을 적어 주세요." : "기관에 바라는 조치를 적어 주세요.";
      if (d.request.amount && !/^\d+$/.test(d.request.amount)) e["request.amount"] = "금액은 숫자만 적어 주세요.";
      break;
    case 5:
      d.attachments.forEach((a) => {
        if (blank(a.name)) e[`att.${a.id}`] = "자료 이름을 적거나 이 줄을 지워 주세요.";
      });
      break;
  }
  return e;
}

/* ── 저장 ───────────────────────── */
export function readDoc(id: string): StoredDoc | undefined {
  return loadDocs().find((d) => d.id === id);
}

export function createDoc(type: DocType): string {
  const id = uid();
  const draft = emptyDraft(type);
  const list = loadDocs();
  list.unshift({ id, type, title: draftTitle(draft), status: "draft", updatedAt: new Date().toISOString(), data: draft as unknown as Record<string, unknown> });
  saveDocs(list);
  return id;
}

export function saveDraft(id: string, draft: Draft): string | null {
  const list = loadDocs();
  const now = new Date().toISOString();
  const i = list.findIndex((d) => d.id === id);
  const doc: StoredDoc = { id, type: draft.type, title: draftTitle(draft), status: i >= 0 ? list[i].status : "draft", updatedAt: now, data: draft as unknown as Record<string, unknown> };
  if (i >= 0) list[i] = doc;
  else list.unshift(doc);
  return saveDocs(list) ? now : null;
}

export function formatAmount(v: string) {
  return v && /^\d+$/.test(v) ? Number(v).toLocaleString("ko-KR") + "원" : "";
}

export function sortedFacts(facts: Fact[]) {
  const filled = facts.filter((f) => f.text.trim());
  const dated = filled.filter((f) => f.date && !f.dateUnknown).sort((a, b) => a.date.localeCompare(b.date));
  const undated = filled.filter((f) => !f.date || f.dateUnknown);
  return [...dated, ...undated];
}
