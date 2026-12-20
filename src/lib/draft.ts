// 작성 중인 서류 한 건의 입력값 — 육하원칙(누가·언제·어디서·무엇을·어떻게·왜) + 피해 + 요청.
// 이용자가 적은 원문을 그대로 보존하고, 적지 않은 사실은 만들지 않는다.
import { DocType, StoredDoc, loadDocs, saveDocs } from "./storage";

export interface Fact {
  id: string;
  date: string; // YYYY-MM-DD
  dateUnknown: boolean;
  text: string;
}

export interface Draft {
  type: DocType;
  purpose: string;
  purposeOther: string;
  // 사건 (육하원칙)
  who: string; // 누가 (상대방·원인 제공자)
  whenDate: string; // 언제 — 일이 시작된 날(계약일 또는 처음 문제가 생긴 날)
  whenUnknown: boolean;
  where: string; // 어디서
  what: string; // 무엇을 — 무슨 일이 있었나 (발단)
  progress: Fact[]; // 어떻게 — 그 뒤 경과
  why: string; // 왜 — 상대가 댄 이유·원인
  damage: string; // 피해 상황
  // 요청
  request: { text: string; amount: string; replyBy: string; replyMethod: string };
  evidence: string[]; // 가지고 있는 자료
  laws?: string[]; // 사용자가 고른 참고 법령 id (lib/laws.ts)
  lawNotes?: Record<string, string>; // AI 마무리 정리: 조문별 관련 사실 한 줄
  lawScores?: { sig: string; items: Record<string, { score: number; reason: string }> }; // AI 내용 연관율(사건 내용이 바뀌면 다시 계산)
  // 당사자
  sender: { name: string; address: string; phone: string };
  receiver: { name: string; address: string };
  agency: { name: string; dept: string };
  aiSource: string; // AI 정리에 쓴 원문(이용자 입력 그대로)
  step: number; // 0 상황 · 1 사건 적기 · 2 당사자·확인
}

export const PURPOSES: Record<DocType, { key: string; label: string; desc: string }[]> = {
  certified: [
    { key: "deposit", label: "보증금을 못 돌려받았어요", desc: "전세·월세 계약이 끝났는데 보증금 반환이 늦어질 때" },
    { key: "payment", label: "돈을 못 받았어요", desc: "물건·용역 대금, 빌려준 돈, 밀린 급여 등" },
    { key: "defect", label: "하자·피해를 고쳐 주세요", desc: "누수·파손·부실 공사·불량 물건 등" },
    { key: "contract", label: "계약을 끝내겠다고 알릴래요", desc: "해지·갱신 거절 등 내 의사를 남기고 싶을 때" },
    { key: "other", label: "기타 사실 통지", desc: "위에 없는 내용을 상대방에게 알릴 때" },
  ],
  civil: [
    { key: "living", label: "생활 불편", desc: "소음·쓰레기·불법 주정차·악취 등" },
    { key: "facility", label: "시설 고장·개선", desc: "도로·가로등·공원·버스정류장 시설 등" },
    { key: "safety", label: "안전 위험", desc: "파손·붕괴 우려 등 다칠 수 있는 곳" },
    { key: "other", label: "기타 민원", desc: "위에 없는 내용을 기관에 요청할 때" },
  ],
};

export const STEPS = ["상황 고르기", "사건 적기", "받는 사람·확인"] as const;

// 상황별 예시 (입력칸 안내 문구). 실제 값이 아니라 쓰는 방법을 보여 주는 예시다.
export const EXAMPLES: Record<string, Partial<Record<"who" | "where" | "what" | "how" | "why" | "damage" | "request", string>>> = {
  deposit: { who: "집주인 김○○", where: "서울시 ○○구 ○○빌라 301호 (임차한 집)", what: "임대차 계약이 끝나 집을 비우고 열쇠를 돌려드렸으나 보증금 1,000만 원을 돌려받지 못했습니다.", how: "문자로 세 차례 반환을 요청했으나 답이 없었습니다.", why: "새 세입자가 구해지지 않았다는 이유를 들었습니다.", damage: "새 집 잔금을 치르기 위해 대출을 받아 이자를 내고 있습니다.", request: "보증금 1,000만 원을 아래 날짜까지 돌려주시기 바랍니다." },
  payment: { who: "○○상사 대표 이○○", where: "○○상사 사무실 (거래 장소)", what: "주문받은 가구를 납품했으나 대금 300만 원을 받지 못했습니다.", how: "납품 뒤 두 차례 전화로 지급을 요청했습니다.", why: "자금 사정이 어렵다는 말을 들었습니다.", damage: "재료비를 먼저 지출해 운영 자금이 부족해졌습니다.", request: "미지급 대금 300만 원을 지급해 주시기 바랍니다." },
  defect: { who: "윗집 거주자 박○○", where: "○○아파트 101동 1001호 욕실 천장", what: "윗집에서 물이 새어 욕실 천장이 젖고 곰팡이가 생겼습니다.", how: "관리사무소와 함께 확인했고, 수리를 요청했습니다.", why: "윗집 욕실 배관 문제로 보인다는 관리사무소 의견을 들었습니다.", damage: "천장 도배가 손상되었고 욕실을 쓰기 어렵습니다.", request: "누수 원인을 수리하고 손상된 천장을 원상 복구해 주시기 바랍니다." },
  contract: { who: "○○헬스장 운영자", where: "○○헬스장 (계약 장소)", what: "1년 이용 계약을 해지하려고 합니다.", how: "방문해 해지를 요청했으나 처리되지 않았습니다.", why: "", damage: "", request: "계약 해지를 처리하고 남은 기간 요금을 환불해 주시기 바랍니다." },
  living: { who: "인근 공사 현장", where: "○○동 ○○번지 공사 현장 앞", what: "밤 11시 이후에도 공사 장비 소리가 계속 났습니다.", how: "일주일 동안 거의 매일 같은 일이 있었습니다.", why: "", damage: "잠을 자기 어려워 생활에 불편이 큽니다.", request: "야간 공사 시간을 지키도록 확인해 주시기 바랍니다." },
  facility: { who: "", where: "○○동 경의선숲길 입구 가로등 (전봇대 번호 ○○)", what: "가로등이 꺼져 밤에 길이 매우 어둡습니다.", how: "일주일째 같은 상태입니다.", why: "", damage: "밤에 지나다니기 위험합니다.", request: "가로등을 수리해 주시기 바랍니다." },
  safety: { who: "", where: "○○초등학교 정문 앞 보도", what: "보도블록이 깨져 들떠 있습니다.", how: "아이들이 걸려 넘어질 뻔한 것을 여러 번 봤습니다.", why: "", damage: "통학하는 아이들이 다칠 위험이 있습니다.", request: "파손된 보도블록을 보수해 주시기 바랍니다." },
};

export const EVIDENCE_PRESETS: Record<DocType, string[]> = {
  certified: ["계약서", "문자·카카오톡 내용", "이체·영수증 내역", "사진·동영상", "녹음", "견적서·수리 내역"],
  civil: ["현장 사진", "동영상", "위치 지도", "이전 민원 접수 번호"],
};

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function emptyDraft(type: DocType, purpose = ""): Draft {
  return {
    type, purpose, purposeOther: "",
    who: "", whenDate: "", whenUnknown: false, where: "", what: "",
    progress: [], why: "", damage: "",
    request: { text: "", amount: "", replyBy: "", replyMethod: "" },
    evidence: [],
    laws: [],
    lawNotes: {},
    sender: { name: "", address: "", phone: "" },
    receiver: { name: "", address: "" },
    agency: { name: "", dept: "" },
    aiSource: "",
    step: purpose ? 1 : 0,
  };
}

export function purposeLabel(d: Pick<Draft, "type" | "purpose" | "purposeOther">) {
  if (d.purpose === "other") return d.purposeOther.trim() || (d.type === "certified" ? "기타 사실 통지" : "기타 민원");
  return PURPOSES[d.type].find((p) => p.key === d.purpose)?.label || "";
}

// 문서 제목: 상황 → 정식 제목
const DOC_TITLES: Record<string, string> = {
  deposit: "임대차보증금 반환 요청", payment: "미지급 대금 지급 요청", defect: "하자 보수 및 피해 복구 요청",
  contract: "계약 해지 통지", living: "생활 불편 해결 요청", facility: "시설 보수·개선 요청", safety: "안전 위험 시설 조치 요청",
};
export function docTitle(d: Draft) {
  if (d.purpose === "other") return d.purposeOther.trim() || (d.type === "certified" ? "사실 통지" : "민원 요청");
  return DOC_TITLES[d.purpose] || (d.type === "certified" ? "내용증명" : "민원");
}

export function draftTitle(d: Draft) {
  const who = d.type === "certified" ? d.receiver.name.trim() || d.who.trim() : d.agency.name.trim();
  return who ? `${docTitle(d)} — ${who}` : docTitle(d);
}

/* ── 검증 ───────────────────────── */
export type Errors = Record<string, string>;
const blank = (v: string) => !v || !v.trim();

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
  if (step === 0) {
    if (!d.purpose) e.purpose = "상황을 하나 골라 주세요.";
    if (d.purpose === "other" && blank(d.purposeOther)) e.purposeOther = "어떤 내용인지 짧게 적어 주세요.";
  }
  if (step === 1) {
    if (cert && blank(d.who)) e.who = "상대방이 누구인지 적어 주세요.";
    if (!d.whenDate && !d.whenUnknown) e.when = "일이 시작된 날(계약일 등)을 고르거나 '날짜 모름'에 표시해 주세요.";
    if (!cert && blank(d.where)) e.where = "기관이 찾을 수 있게 장소를 적어 주세요.";
    if (blank(d.what)) e.what = "무슨 일이 있었는지 적어 주세요.";
    d.progress.forEach((f) => {
      if (!blank(f.text) && !f.date && !f.dateUnknown) e[`p.${f.id}`] = "날짜를 고르거나 '날짜 모름'에 표시해 주세요.";
    });
    if (blank(d.request.text)) e.request = cert ? "상대방에게 바라는 것을 적어 주세요." : "기관에 바라는 조치를 적어 주세요.";
    if (d.request.amount && !/^\d+$/.test(d.request.amount)) e.amount = "금액은 숫자만 적어 주세요.";
  }
  if (step === 2) {
    if (blank(d.sender.name)) e["sender.name"] = cert ? "보내는 사람 이름을 적어 주세요." : "신청인 이름을 적어 주세요.";
    if (cert && blank(d.sender.address)) e["sender.address"] = "보내는 사람 주소를 적어 주세요. 내용증명에는 주소가 꼭 들어가요.";
    if (!cert && blank(d.sender.phone)) e["sender.phone"] = "기관이 회신할 연락처를 적어 주세요.";
    if (cert && blank(d.receiver.name)) e["receiver.name"] = "받는 사람 이름(상호)을 적어 주세요.";
    if (cert && blank(d.receiver.address)) e["receiver.address"] = "받는 사람 주소를 적어 주세요.";
  }
  return e;
}

// 육하원칙 채움 현황 (권장 항목 포함)
export function wCheck(d: Draft) {
  const cert = d.type === "certified";
  return [
    { key: "who", label: "누가", ok: !blank(d.who) || !cert, optional: !cert },
    { key: "when", label: "언제", ok: !!d.whenDate || d.whenUnknown },
    { key: "where", label: "어디서", ok: !blank(d.where) },
    { key: "what", label: "무엇을", ok: !blank(d.what) },
    { key: "how", label: "어떻게", ok: d.progress.some((p) => !blank(p.text)) },
    { key: "why", label: "왜", ok: !blank(d.why) },
    { key: "damage", label: "피해", ok: !blank(d.damage) },
    { key: "request", label: "요청", ok: !blank(d.request.text) },
  ];
}

/* ── 저장 ───────────────────────── */
export function readDoc(id: string): StoredDoc | undefined {
  return loadDocs().find((d) => d.id === id);
}

export function createDoc(type: DocType, purpose = ""): string {
  const id = uid();
  const draft = emptyDraft(type, purpose);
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

export function sortedProgress(list: Fact[]) {
  const filled = list.filter((f) => f.text.trim());
  const dated = filled.filter((f) => f.date && !f.dateUnknown).sort((a, b) => a.date.localeCompare(b.date));
  return [...dated, ...filled.filter((f) => !f.date || f.dateUnknown)];
}

/* ── 확인 필요 알림 (규칙 기반, 진행을 막지 않음) ─────────
   다른 작업(2026-12-20 17:19 커밋)의 3단계 사전 검토 아이디어를 3화면 구조로 옮김. */
export interface ReviewHint { key: string; message: string }

function amountsIn(text: string): number[] {
  const out: number[] = [];
  const re = /(\d[\d,]*(?:\.\d+)?)\s*(억|만)?\s*원/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const n = parseFloat(m[1].replace(/,/g, ""));
    if (Number.isNaN(n)) continue;
    out.push(Math.round(m[2] === "억" ? n * 1e8 : m[2] === "만" ? n * 1e4 : n));
  }
  return out;
}

export function reviewHints(d: Draft): ReviewHint[] {
  const hints: ReviewHint[] = [];
  const filled = d.progress.filter((p) => p.text.trim());
  const unknown = filled.filter((p) => p.dateUnknown || !p.date).length + (d.whenUnknown ? 1 : 0);
  if (unknown) hints.push({ key: "unknown", message: `날짜를 모른다고 한 일이 ${unknown}건 있어요. 추측해서 채우지 말고 '날짜 미상'으로 두어도 괜찮아요.` });

  if (d.whenDate && filled.some((p) => p.date && !p.dateUnknown && p.date < d.whenDate))
    hints.push({ key: "order", message: "'그 뒤 있었던 일' 중에 일이 시작된 날보다 앞선 날짜가 있어요. 날짜를 다시 확인해 주세요." });

  const norm = [d.what, ...filled.map((p) => p.text)].map((t) => t.trim().replace(/\s+/g, " ")).filter(Boolean);
  if (new Set(norm).size !== norm.length) hints.push({ key: "dup", message: "같은 문장이 두 번 들어가 있어요. 중복인지 확인해 주세요." });

  if (d.type === "certified" && /^\d+$/.test(d.request.amount)) {
    const req = Number(d.request.amount);
    const mentioned = amountsIn([d.what, d.damage, d.request.text, ...filled.map((p) => p.text)].join(" "));
    if (mentioned.length && !mentioned.includes(req))
      hints.push({ key: "amount", message: `요청 금액(${formatAmount(d.request.amount)})과 본문에 적은 금액이 달라요. 어느 쪽이 맞는지 확인해 주세요.` });
  }

  if (d.type === "certified" && d.who.trim() && d.receiver.name.trim()) {
    const a = d.who.replace(/\s/g, ""), b = d.receiver.name.replace(/\s/g, "");
    if (!a.includes(b) && !b.includes(a)) hints.push({ key: "name", message: `사건의 상대방('${d.who.trim()}')과 받는 사람('${d.receiver.name.trim()}')이 달라요. 같은 사람인지 확인해 주세요.` });
  }
  return hints;
}
