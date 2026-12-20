// AI 검토: ① 초안의 미비한 점을 질문으로 돌려주고 ② 사용자 답변을 어느 칸에 넣을지 제안한다.
// 이름·주소 같은 개인정보는 받지 않는다(클라이언트에서 빼고 보냄). 법률 판단은 하지 않는다.
import { NextResponse } from "next/server";
import { askGeminiJson, isoOrEmpty, statusOf, str } from "@/lib/gemini";
import { LAWS, lawCite } from "@/lib/laws";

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
  action?: "questions" | "apply" | "polish" | "report" | "laws" | "relevance";
  lawIds?: string[];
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

  if (b.action === "report") {
    const prompt = `너는 ${kind}를 보내기 전에 점검하는 문서 검토자다. 법률 판단(위법성·승소 가능성·법적 효력·법적 기한)은 하지 않고, 문서 자체의 완성도만 본다.
점검 영역:
1) facts(사실 일치): 날짜 순서, 금액·이름·장소가 문서 안에서 서로 맞는지, 육하원칙 빈칸, 모호한 표현(언제·얼마·누가가 불분명)
2) tone(표현): 감정적·위협적·비방·단정 표현, 추측 표현, 구어체
3) clarity(명확성): 요청이 구체적인지(무엇을·언제까지), 문장이 너무 길거나 중복되는지
4) spelling(맞춤법·띄어쓰기): 국립국어원 한글 맞춤법·표준어 규정 기준. 입력칸 원문에 실제로 있는 틀린 부분만 from에 정확히 그대로 적고, to에 고친 형태를 적는다. 사실·의미는 바꾸지 않는다.
규칙:
- 각 영역 score는 0~10 정수. notes는 영역별 최대 3개, 각각 field(who|where|what|why|damage|request|progress|document), issue(무엇이 문제인지), fix(어떻게 고치면 좋은지)를 짧게.
- grade: A(그대로 보내도 될 만큼 문서 완성도 높음), B(작은 보완 권장), C(꼭 보완 필요). verdict는 한 문장으로, 칭찬·과장 없이.
- strengths: 잘된 점 최대 2개.
- 법률 표현(적법·위법·의무·권리·효력·책임·소송·승소)을 쓰지 않는다. 개인정보를 요구하지 않는다.
형식:
{ "grade": "A|B|C", "verdict": "...", "strengths": ["..."],
  "areas": { "facts": { "score": 0, "notes": [{ "field": "...", "issue": "...", "fix": "..." }] }, "tone": { "score": 0, "notes": [] }, "clarity": { "score": 0, "notes": [] } },
  "spelling": [{ "field": "who|where|what|why|damage|request|progress", "index": 0, "from": "틀린 부분 원문 그대로", "to": "고친 형태", "why": "짧게" }] }
(progress의 index는 경과 목록 순서, 0부터)

입력칸(JSON, 개인정보 제외): ${fieldsJson}
초안 본문:
"""${doc}"""`;
    const r = await askGeminiJson(prompt, 0.1);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: statusOf(r.error) });
    const d = r.data as Record<string, unknown>;
    const LEGAL = /(적법|위법|불법|의무|권리|효력|책임|소송|승소|패소|법적)/;
    const clean = (t: unknown, max = 300) => { const v = str(t, max); return LEGAL.test(v) ? "" : v; };
    const area = (a: unknown) => {
      const o = (a || {}) as Record<string, unknown>;
      const score = Math.max(0, Math.min(10, Math.round(Number(o.score) || 0)));
      const notes = Array.isArray(o.notes)
        ? o.notes.slice(0, 3).map((n) => n as Record<string, unknown>).map((n) => ({ field: str(n.field, 20), issue: clean(n.issue), fix: clean(n.fix) })).filter((n) => n.issue)
        : [];
      return { score, notes };
    };
    const areas = (d.areas || {}) as Record<string, unknown>;
    const SF = [...FIELDS, "progress"];
    const spelling = Array.isArray(d.spelling)
      ? d.spelling.slice(0, 15).map((x) => x as Record<string, unknown>)
          .filter((x) => SF.includes(str(x.field, 20)) && str(x.from, 100) && str(x.to, 100) && str(x.from) !== str(x.to))
          .map((x) => ({ field: str(x.field, 20), index: Math.max(0, Math.round(Number(x.index) || 0)), from: str(x.from, 100), to: str(x.to, 100), why: clean(x.why, 120) }))
      : [];
    const grade = ["A", "B", "C"].includes(str(d.grade, 1)) ? str(d.grade, 1) : "B";
    return NextResponse.json({
      grade, verdict: clean(d.verdict, 200),
      strengths: Array.isArray(d.strengths) ? d.strengths.slice(0, 2).map((x) => clean(x, 120)).filter(Boolean) : [],
      areas: { facts: area(areas.facts), tone: area(areas.tone), clarity: area(areas.clarity) },
      spelling,
    });
  }

  if (b.action === "relevance") {
    // 확인된 후보 목록 안에서만 내용 연관율(0~100)을 매긴다. 법 적용 여부 판단이 아니다.
    const cands = (b.lawIds || []).filter((id) => LAWS[id]).slice(0, 30).map((id) => LAWS[id]);
    if (!cands.length) return NextResponse.json({ error: "no_laws" }, { status: 400 });
    const list = cands.map((l) => `- ${l.id}: ${lawCite(l)} — ${l.summary}${l.note ? ` (확인할 점: ${l.note})` : ""}`).join("\n");
    const prompt = `너는 ${kind}를 쓰는 사람을 돕는 편집 도우미다. 아래 조문 후보 각각이 이 문서에 적힌 사건 사실과 '내용상 얼마나 관련되는지'를 0~100 정수로 매긴다.
기준:
- 90~100: 사건의 핵심 사실(무엇을 요구하는지, 어떤 관계인지)과 조문 주제가 바로 맞닿음
- 60~89: 관련 있음(사건의 일부 사실과 맞닿음)
- 30~59: 간접적이거나 조건이 맞는지 확인이 필요함(예: 주거용인지, 근로자인지, 계약 방식이 맞는지 문서에 없음)
- 0~29: 거의 관련 없음 또는 문서의 사실과 맞지 않음
- reason: 왜 그 점수인지 문서의 사실을 들어 쉬운 말 한 문장(30자 안팎). 없는 사실을 지어내지 않는다.
- 위반 여부·책임 유무·승소 가능성·법적 효력 같은 판단은 쓰지 않는다. 이것은 법 적용 여부가 아니라 내용 연관도다.
- 목록에 있는 id만, 모두 빠짐없이 돌려준다.
형식: { "items": [{ "id": "후보 id 그대로", "score": 0, "reason": "..." }] }
조문 후보:
${list}
입력칸(JSON, 개인정보 제외): ${fieldsJson}
초안 본문:
"""${doc}"""`;
    const r = await askGeminiJson(prompt, 0);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: statusOf(r.error) });
    const d = r.data as Record<string, unknown>;
    const JUDGE = /(위반|위법|불법|적법|승소|패소|효력이|책임이 있|의무가 있)/;
    const ids = new Set(cands.map((l) => l.id));
    const items = Array.isArray(d.items)
      ? d.items.map((x) => x as Record<string, unknown>).filter((x) => ids.has(str(x.id)))
          .map((x) => {
            const n = Math.round(Number(x.score));
            const reason = str(x.reason, 120);
            return { id: str(x.id), score: Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0, reason: JUDGE.test(reason) ? "" : reason };
          })
      : [];
    return NextResponse.json({ items });
  }

  if (b.action === "laws") {
    // 사용자가 고른 조문만 받는다. 목록 밖 id는 버리고, 조문 내용은 서버의 확인된 요약을 쓴다.
    const picked = (b.lawIds || []).filter((id) => LAWS[id]).slice(0, 6).map((id) => LAWS[id]);
    if (!picked.length) return NextResponse.json({ error: "no_laws" }, { status: 400 });
    const list = picked.map((l) => `- id: ${l.id} / ${lawCite(l)} / 요약: ${l.summary}${l.note ? ` / 확인할 점: ${l.note}` : ""}`).join("\n");
    const prompt = `너는 ${kind}의 '참고 법령' 부분을 마무리 정리하는 편집 도우미다. 이용자가 직접 고른 조문만 다룬다. 새 조문을 추가하거나 조문 번호·내용을 바꾸지 않는다.
각 조문마다:
- related: 이 문서의 사실 중 그 조문과 관련된 사실을 한 문장으로 정리한다. 문서에 있는 사실(날짜·금액·행동)만 쓰고, 없는 사실을 지어내지 않는다. 차분한 문서체(~하였습니다). 사람은 이름 대신 '발신인'·'수신인'(민원서는 '신청인')으로 쓴다.
- 위반 여부·책임 유무·승소 가능성·법적 효력 같은 판단은 절대 쓰지 않는다. '위반', '위법', '불법', '책임이 있', '의무가 있', '효력' 같은 표현을 쓰지 않는다.
- caution: 문서의 사실만 보면 이 조문이 상황과 잘 맞지 않아 보이거나(예: 주거용이 아닌데 주택임대차보호법, 근로자가 아닌데 근로기준법) 날짜·사실 확인이 더 필요하면 그 점을 쉬운 말 한 문장으로. 문제없으면 빈 문자열.
- 관련 사실이 문서에 전혀 없으면 related는 빈 문자열.
형식: { "items": [{ "id": "조문 id 그대로", "related": "...", "caution": "..." }] }
고른 조문:
${list}
입력칸(JSON, 개인정보 제외): ${fieldsJson}
초안 본문:
"""${doc}"""`;
    const r = await askGeminiJson(prompt, 0.1);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: statusOf(r.error) });
    const d = r.data as Record<string, unknown>;
    const JUDGE = /(위반|위법|불법|적법|승소|패소|효력|책임이 있|의무가 있|배상하여야|청구할 수 있)/;
    const ids = new Set(picked.map((l) => l.id));
    const items = Array.isArray(d.items)
      ? d.items.map((x) => x as Record<string, unknown>).filter((x) => ids.has(str(x.id)))
          .map((x) => { const rel = str(x.related, 300); return { id: str(x.id), related: JUDGE.test(rel) ? "" : rel, caution: str(x.caution, 200) }; })
      : [];
    return NextResponse.json({ items });
  }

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
