// AI 검토: ① 초안의 미비한 점을 질문으로 돌려주고 ② 사용자 답변을 어느 칸에 넣을지 제안한다.
// 이름·주소 같은 개인정보는 받지 않는다(클라이언트에서 빼고 보냄). 법률 판단은 하지 않는다.
import { NextResponse } from "next/server";
import { askGeminiJson, isoOrEmpty, statusOf, str } from "@/lib/gemini";

const FIELDS = ["who", "where", "what", "why", "damage", "request"] as const;
const FIELD_KO: Record<string, string> = { who: "누가(상대방)", where: "어디서", what: "무엇을(발단)", why: "왜(이유·원인)", damage: "피해", request: "요청", progress: "그 뒤 경과(날짜별)" };

// 상황별로 문서에 있으면 좋은 사실 (법률 판단이 아니라 사실 확인용 점검 목록)
const CHECKLIST: Record<string, string> = {
  deposit: "계약 기간(시작·종료일), 계약이 끝난 방식(만료·해지 통보 여부와 날짜), 집을 비우고 열쇠를 돌려준 날, 보증금 금액과 지급 방법, 이미 반환을 요청한 날짜·방법·상대 답변, 보증금을 돌려받을 방법(계좌는 문서에 직접 적도록 안내만), 피해의 구체적 금액·기간",
  payment: "거래 내용(무엇을 얼마에), 거래·납품 완료일, 약속한 지급일, 받지 못한 금액, 일부 받은 금액이 있는지, 이미 지급을 요청한 날짜·방법·상대 답변, 지급 받을 방법, 피해 내용",
  defect: "하자·피해를 처음 발견한 날, 하자 위치와 상태, 원인으로 확인된 내용(누가 확인했는지), 수리를 요청한 날짜·방법·상대 답변, 수리 견적·비용, 원하는 조치와 기한",
  contract: "계약 내용(무엇을 언제부터 언제까지), 해지하려는 이유가 된 사실, 해지 의사를 이미 전한 날짜·방법, 원하는 처리(해지일·환불 금액)",
  living: "발생 일시와 반복 정도(요일·시간대), 정확한 위치, 불편의 구체적 내용, 이미 신고·요청한 적이 있는지, 원하는 조치",
  facility: "정확한 위치(주소·시설 번호), 처음 발견한 날, 현재 상태, 위험하거나 불편한 점, 원하는 조치",
  safety: "정확한 위치, 위험 상태와 처음 발견한 날, 다칠 뻔한 일 등 구체적 사례, 원하는 조치",
};

type Body = {
  purpose?: string;
  action?: "questions" | "apply" | "polish";
  docKind?: string;
  situation?: string;
  fields?: Record<string, unknown>;
  documentText?: string;
  qa?: { question: string; answer: string }[];
  today?: string;
};

export async function POST(req: Request) {
  let b: Body;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "bad_request" }, { status: 400 }); }
  const doc = str(b.documentText, 6000);
  if (doc.length < 30) return NextResponse.json({ error: "too_short" }, { status: 400 });
  const kind = b.docKind === "civil" ? "행정기관에 내는 민원서" : "상대방에게 보내는 내용증명";
  const fieldsJson = JSON.stringify(b.fields || {}).slice(0, 6000);

  if (b.action === "polish") {
    const prompt = `너는 ${kind} 문장을 다듬는 편집 도우미다. 각 입력칸 문장을 문서에 어울리는 차분한 존댓말 평서문으로 다듬은 안을 JSON으로만 만든다.
규칙:
- 사실(날짜·금액·이름·장소·순서·횟수)은 한 글자도 바꾸거나 더하거나 빼지 않는다. 표현만 다듬는다.
- 구어체(~했어요, ~줘요)는 문서체(~했습니다, ~주시기 바랍니다)로, 감정적·위협적·비방 표현은 중립적으로 바꾼다.
- 이미 충분히 좋은 문장은 수정안을 만들지 않는다.
- 법률 용어를 새로 넣거나 법적 판단을 하지 않는다.
입력칸: who, where, what, why, damage, request
형식: { "patches": [{ "field": "who|where|what|why|damage|request", "newText": "다듬은 문장", "reason": "무엇을 다듬었는지 짧게" }] }
현재 입력칸(JSON): ${fieldsJson}`;
    const r = await askGeminiJson(prompt, 0.2);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: statusOf(r.error) });
    const d = r.data as Record<string, unknown>;
    const cur = (b.fields || {}) as Record<string, unknown>;
    const patches = Array.isArray(d.patches)
      ? d.patches.slice(0, 8).map((p) => p as Record<string, unknown>)
          .filter((p) => FIELDS.includes(p.field as (typeof FIELDS)[number]) && str(p.newText) && str(p.newText) !== str(cur[p.field as string]))
          .map((p) => ({ field: p.field as string, newText: str(p.newText, 1200), reason: str(p.reason, 200) }))
      : [];
    return NextResponse.json({ patches, progressAdd: [] });
  }

  if (b.action === "apply") {
    const qa = (b.qa || []).filter((x) => str(x.answer)).slice(0, 6).map((x) => ({ q: str(x.question, 300), a: str(x.answer, 800) }));
    if (!qa.length) return NextResponse.json({ error: "no_answers" }, { status: 400 });
    const prompt = `너는 ${kind} 작성을 돕는 편집 도우미다. 이용자가 질문에 답한 내용을 문서 입력칸에 반영할 수정안을 JSON으로만 만든다.
규칙:
- 이용자 답변과 기존 입력에 있는 사실만 쓴다. 새로운 사실·날짜·금액·이름·법령을 지어내지 않는다.
- 기존 칸에 내용이 있으면 그 문장을 살려서 답변 내용을 자연스럽게 덧붙인 '완성 문장'을 newText로 준다(기존 사실을 빼지 않는다).
- 날짜가 있는 새 사건(요청한 날, 통지한 날 등)은 progressAdd에 넣는다(date는 YYYY-MM-DD, 연도를 모르면 빈 문자열).
- 차분한 존댓말 평서문(~했습니다/~바랍니다). 위협·비방·법적 단정은 쓰지 않는다.
- 답변이 문서에 넣을 만한 내용이 아니면 수정안을 만들지 않는다.
- 오늘 날짜: ${b.today || ""}.
입력칸: who, where, what, why, damage, request (각각 ${FIELDS.map((f) => FIELD_KO[f]).join(", ")})
형식:
{ "patches": [{ "field": "who|where|what|why|damage|request", "newText": "칸에 들어갈 완성 문장", "reason": "어떤 답변을 반영했는지 짧게" }],
  "progressAdd": [{ "date": "YYYY-MM-DD 또는 빈 문자열", "text": "한 문장", "reason": "짧게" }] }

현재 입력칸(JSON): ${fieldsJson}
질문과 답변: ${JSON.stringify(qa)}`;
    const r = await askGeminiJson(prompt);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: statusOf(r.error) });
    const d = r.data as Record<string, unknown>;
    const patches = Array.isArray(d.patches)
      ? d.patches.slice(0, 8).map((p) => p as Record<string, unknown>)
          .filter((p) => FIELDS.includes(p.field as (typeof FIELDS)[number]) && str(p.newText))
          .map((p) => ({ field: p.field as string, newText: str(p.newText, 1200), reason: str(p.reason, 200) }))
      : [];
    const progressAdd = Array.isArray(d.progressAdd)
      ? d.progressAdd.slice(0, 5).map((p) => p as Record<string, unknown>).filter((p) => str(p.text))
          .map((p) => ({ date: isoOrEmpty(p.date), text: str(p.text, 500), reason: str(p.reason, 200) }))
      : [];
    return NextResponse.json({ patches, progressAdd });
  }

  const prompt = `너는 ${kind} 초안을 검토하는 도우미다. 법률 판단(위법성·승소 가능성·법적 기한·권리 유무)은 하지 않는다.
목표: 문서를 읽는 사람이 사건을 정확히 이해하고, 나중에 사실을 확인할 수 있도록 '빠졌거나 모호한 사실'을 찾아 이용자에게 쉬운 말로 묻는다.
살펴볼 것: 육하원칙(누가·언제·어디서·무엇을·어떻게·왜), 일이 시작된 근거(계약·거래 내용), 이미 요청하거나 통지한 날짜와 방법, 상대방의 답변, 피해의 구체적 내용(금액·기간), 요청이 구체적인지(무엇을·언제까지·어떤 방법으로), 금액·날짜가 서로 맞는지, 증거 자료와 본문이 연결되는지.
규칙:
- 이 상황에서 확인할 사실 목록: ${CHECKLIST[str(b.purpose, 20)] || "육하원칙 각 항목의 구체적 사실"}
- 위 목록 중 문서에 없거나 모호한 것을 골라 질문한다. 질문은 최소 2개, 최대 5개, 중요한 순서로. 문서에 이미 분명히 있는 내용은 묻지 않는다.
- 질문이 0개인 경우는 위 목록이 모두 문서에 분명히 있을 때뿐이다.
- 이름·주소·연락처·주민등록번호·계좌번호·카드번호 등 개인정보는 절대 묻지 않는다. 돈을 받을 방법은 '계좌 이체·현금' 같은 방식만 묻는다.
- why는 '사건을 읽는 사람이 무엇을 더 분명히 알 수 있는지'만 쉬운 말로 적는다. 적법·위법·의무·권리·효력·책임·소송 같은 법률 표현을 쓰지 않는다.
- 각 질문에 왜 필요한지(why)와 답 예시(example)를 짧게 붙인다. 예시는 실제 사실처럼 단정하지 말고 '예: ~' 형태.
- field는 답이 들어갈 칸: who, where, what, why, damage, request, progress 중 하나.
형식:
{ "summary": "초안 상태 한두 문장(칭찬·과장 없이)", "questions": [{ "field": "...", "question": "...", "why": "...", "example": "예: ..." }] }

상황: ${str(b.situation, 100)}
입력칸(JSON, 개인정보 제외): ${fieldsJson}
초안 본문:
"""${doc}"""`;
  const r = await askGeminiJson(prompt, 0.3);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: statusOf(r.error) });
  const d = r.data as Record<string, unknown>;
  const questions = Array.isArray(d.questions)
    ? d.questions.slice(0, 5).map((q) => q as Record<string, unknown>).filter((q) => str(q.question))
        .map((q, i) => ({ id: `q${i + 1}`, field: [...FIELDS, "progress"].includes(q.field as string) ? (q.field as string) : "what", question: str(q.question, 300), why: str(q.why, 300), example: str(q.example, 300) }))
    : [];
  // 개인정보를 묻거나 법률 판단처럼 읽히는 문장은 서버에서 한 번 더 거른다.
  const PII = /(계좌\s*번호|계좌번호|주민|카드\s*번호|연락처|전화번호|휴대폰|주소|이메일)/;
  const LEGAL = /(적법|위법|불법|의무|권리|효력|책임|소송|승소|패소|법적)/;
  const safe = questions
    .filter((q) => !PII.test(q.question) && !PII.test(q.example))
    .map((q) => ({ ...q, why: LEGAL.test(q.why) ? "사건을 읽는 사람이 상황을 더 분명하게 알 수 있어요." : q.why }));
  return NextResponse.json({ summary: LEGAL.test(str(d.summary)) ? "" : str(d.summary, 400), questions: safe });
}
