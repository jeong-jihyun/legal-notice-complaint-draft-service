// 입력값으로 내용증명·행정민원 초안을 조립한다(규칙 기반).
// 이용자가 쓴 문장을 그대로 쓰고, 연결 문구와 서식만 붙인다. 없는 사실·법령·금액은 만들지 않는다.
import { Draft, docTitle, formatAmount, sortedProgress } from "./draft";

export function koDate(iso: string) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return "";
  return `${y}년 ${m}월 ${d}일`;
}

// 문장에 그 날짜가 이미 들어 있으면 앞에 또 붙이지 않는다.
function mentionsDate(text: string, iso: string) {
  if (!iso) return false;
  const [, m, d] = iso.split("-").map(Number);
  const t = text.replace(/\s+/g, "");
  return t.includes(`${m}월${d}일`) || text.includes(iso) || text.includes(iso.replace(/-/g, "."));
}

const end = (s: string) => {
  const t = s.trim();
  if (!t) return "";
  return /[.!?。」”"')]$/.test(t) ? t : t + ".";
};

// 받침에 따라 와/과 고르기 (한글이 아니면 '와(과)')
export function wa(word: string) {
  const w = word.trim();
  const c = w.charCodeAt(w.length - 1);
  if (c >= 0xac00 && c <= 0xd7a3) return w + ((c - 0xac00) % 28 ? "과" : "와");
  return w + "와(과)";
}

export interface DocBlock {
  kind: "title" | "meta" | "heading" | "para" | "item" | "sign" | "gap";
  text: string;
  label?: string;
}

export function composeDocument(d: Draft, today = new Date()): DocBlock[] {
  const cert = d.type === "certified";
  const out: DocBlock[] = [];
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const progress = sortedProgress(d.progress);
  const amount = formatAmount(d.request.amount);
  const whenTxt = d.whenUnknown || !d.whenDate || mentionsDate(d.what, d.whenDate) ? "" : `${koDate(d.whenDate)}`;

  out.push({ kind: "title", text: cert ? "내 용 증 명" : "민 원 서" });
  out.push({ kind: "meta", label: "제목", text: docTitle(d) });
  out.push({ kind: "gap", text: "" });

  if (cert) {
    out.push({ kind: "meta", label: "수신인", text: d.receiver.name || "(받는 사람 이름)" });
    out.push({ kind: "meta", label: "주소", text: d.receiver.address || "(받는 사람 주소)" });
    out.push({ kind: "meta", label: "발신인", text: d.sender.name || "(보내는 사람 이름)" });
    out.push({ kind: "meta", label: "주소", text: d.sender.address || "(보내는 사람 주소)" });
    if (d.sender.phone) out.push({ kind: "meta", label: "연락처", text: d.sender.phone });
  } else {
    out.push({ kind: "meta", label: "신청인", text: d.sender.name || "(신청인 이름)" });
    out.push({ kind: "meta", label: "연락처", text: d.sender.phone || "(연락처)" });
    if (d.sender.address) out.push({ kind: "meta", label: "주소", text: d.sender.address });
    if (d.agency.name || d.agency.dept) out.push({ kind: "meta", label: "대상 기관", text: [d.agency.name, d.agency.dept].filter(Boolean).join(" ") });
  }
  out.push({ kind: "gap", text: "" });

  let n = 1;
  if (cert) {
    out.push({ kind: "para", text: `${n++}. 발신인은 ${wa(d.receiver.name || d.who || "귀하")} 관련하여 아래와 같은 사실을 알려 드리고, 요청 사항을 전달합니다.` });
  } else {
    if (d.where) out.push({ kind: "para", text: `${n++}. 발생 장소: ${d.where.trim()}` });
  }

  out.push({ kind: "heading", text: `${n++}. ${cert ? "사실관계" : "경위"}` });
  const letters = "가나다라마바사아자차카타파하";
  let li = 0;
  const startParts = [whenTxt, cert && d.where ? `${d.where.trim()}에서` : "", !cert && d.who ? `${wa(d.who)} 관련하여` : ""].filter(Boolean).join(" ");
  out.push({ kind: "item", label: `${letters[li++]}.`, text: `${startParts ? startParts + " " : ""}${end(d.what) || "(무슨 일이 있었는지)"}${d.whenUnknown ? " (발생 날짜는 확인되지 않음)" : ""}` });
  progress.forEach((f) => {
    const dt = f.date && !f.dateUnknown && !mentionsDate(f.text, f.date) ? `${koDate(f.date)} ` : "";
    out.push({ kind: "item", label: `${letters[li++ % letters.length]}.`, text: `${dt}${end(f.text)}${f.dateUnknown || !f.date ? " (날짜 미상)" : ""}` });
  });
  if (d.why.trim()) out.push({ kind: "item", label: `${letters[li++ % letters.length]}.`, text: `이에 대하여 ${end(d.why)}` });

  if (d.damage.trim()) {
    out.push({ kind: "heading", text: `${n++}. ${cert ? "피해 상황" : "불편·피해 내용"}` });
    out.push({ kind: "para", text: end(d.damage) });
  }

  out.push({ kind: "heading", text: `${n++}. ${cert ? "요청 사항" : "요청 조치"}` });
  out.push({ kind: "para", text: end(d.request.text) || "(바라는 것)" });
  if (amount) out.push({ kind: "para", text: `요청 금액: 금 ${amount}` });
  if (!cert && d.request.replyMethod) out.push({ kind: "para", text: `회신 방법: ${d.request.replyMethod}` });
  if (d.request.replyBy) out.push({ kind: "para", text: `${koDate(d.request.replyBy)}까지 회신하여 주시기 바랍니다.` });

  if (d.evidence.length) {
    out.push({ kind: "heading", text: `${n++}. 첨부 자료` });
    d.evidence.forEach((e, i) => out.push({ kind: "item", label: `${i + 1})`, text: e }));
  }

  out.push({ kind: "gap", text: "" });
  out.push({ kind: "sign", text: koDate(todayIso) });
  out.push({ kind: "sign", text: `${cert ? "발신인" : "신청인"}  ${d.sender.name || "(이름)"}  (서명 또는 인)` });
  return out;
}

export function documentToText(blocks: DocBlock[]) {
  return blocks
    .map((b) => {
      if (b.kind === "gap") return "";
      if (b.kind === "meta") return `${b.label} : ${b.text}`;
      if (b.kind === "item") return `   ${b.label} ${b.text}`;
      return b.text;
    })
    .join("\n");
}

/* ── 표현 점검 (규칙 기반) ───────── */
export interface ToneIssue {
  field: string;
  fieldLabel: string;
  level: "danger" | "warn" | "info";
  match: string;
  message: string;
}

const RULES: { re: RegExp; level: ToneIssue["level"]; message: string }[] = [
  { re: /(씨발|시발|개새|병신|미친\s*(놈|년|것)|새끼|꺼져)/, level: "danger", message: "욕설은 문서의 신뢰를 떨어뜨려요. 지워 주세요." },
  { re: /(가만\s*두지|죽여|죽을\s*줄|각오\s*해|보복|인터넷에\s*(올리|퍼뜨|폭로)|회사에\s*알리|가족에게\s*알리|찾아가겠)/, level: "danger", message: "위협으로 읽힐 수 있는 표현이에요. 있었던 일과 요청만 남겨 주세요." },
  { re: /(사기꾼|도둑놈?|범죄자|악질|양심도\s*없|인간\s*말종)/, level: "warn", message: "상대를 단정하거나 깎아내리는 표현은 빼고, 있었던 일만 적는 게 좋아요." },
  { re: /(불법|위법|처벌\s*받|고소하겠|고발하겠|소송하겠|법적\s*조치)/, level: "warn", message: "법적 판단이나 조치 예고는 신중해야 해요. 꼭 넣어야 한다면 전문가와 상담한 뒤 넣어 주세요." },
  { re: /(것\s*같|아마도?|일부러|분명히)/, level: "info", message: "추측처럼 읽힐 수 있어요. 직접 확인한 사실인지 다시 봐 주세요." },
];

export function checkTone(d: Draft): ToneIssue[] {
  const fields: [string, string, string][] = [
    ["what", "무엇을", d.what], ["why", "왜", d.why], ["damage", "피해", d.damage], ["request", "요청", d.request.text],
    ...d.progress.map((p, i) => [`p.${p.id}`, `경과 ${i + 1}`, p.text] as [string, string, string]),
  ];
  const issues: ToneIssue[] = [];
  for (const [field, fieldLabel, text] of fields) {
    if (!text) continue;
    for (const r of RULES) {
      const m = text.match(r.re);
      if (m) issues.push({ field, fieldLabel, level: r.level, match: m[0], message: r.message });
    }
  }
  return issues;
}
