// 편하게 적은 글을 육하원칙 칸으로 나눠 주는 AI 정리 (Google Gemini).
// 입력하지 않은 사실·날짜·금액은 만들지 않고, 빠진 항목은 되물을 질문으로 돌려준다.
import { NextResponse } from "next/server";

const MODELS = [process.env.GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-3.8-flash"].filter(Boolean) as string[];

const SCHEMA_HINT = `{
  "who": "상대방 또는 원인 제공자 (글에 있으면)",
  "whenDate": "사건의 발단 날짜 YYYY-MM-DD — 계약일처럼 일이 시작된 날, 없으면 처음 문제가 생긴 날 (글에 정확한 날짜가 있을 때만, 아니면 빈 문자열)",
  "where": "장소",
  "what": "발단 — 일이 시작된 사실(계약·거래·처음 생긴 문제) 한두 문장",
  "progress": [{ "date": "YYYY-MM-DD 또는 빈 문자열", "text": "그 뒤 있었던 일 한 문장" }],
  "why": "상대가 댄 이유나 원인 (글에 있으면)",
  "damage": "피해·불편 상황",
  "request": "상대방(또는 기관)에게 바라는 것을 '~해 주시기 바랍니다' 형태로",
  "amount": "요청 금액 숫자만 (글에 있으면)",
  "questions": ["빠졌거나 모호한 항목을 묻는 쉬운 질문, 최대 4개"]
}`;

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "not_configured" }, { status: 503 });

  let body: { text?: string; type?: string; purpose?: string; today?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const text = (body.text || "").trim();
  if (text.length < 10) return NextResponse.json({ error: "too_short" }, { status: 400 });
  if (text.length > 4000) return NextResponse.json({ error: "too_long" }, { status: 400 });

  const docKind = body.type === "civil" ? "행정기관에 내는 민원서" : "상대방에게 보내는 내용증명";
  const prompt = `너는 ${docKind} 작성을 돕는 정리 도우미다. 아래 이용자 글을 육하원칙 항목으로 나눠 JSON으로만 답하라.
규칙:
- 글에 있는 내용만 쓴다. 날짜·금액·이름·법령·사실을 추측하거나 지어내지 않는다. 없으면 빈 문자열.
- 문장은 이용자의 표현을 살리되 욕설·위협·비방은 빼고 차분한 존댓말 평서문(~했습니다)으로 다듬는다.
- 상대가 '언제' 했는지 연도가 없으면 whenDate는 비운다. 오늘 날짜: ${body.today || ""}.
- 법적 판단(위법, 승소 가능성, 법적 기한)은 하지 않는다.
- questions에는 비어 있는 육하원칙 항목을 일상어로 묻는다. 예: "처음 문제가 생긴 날이 언제였나요?"
형식:
${SCHEMA_HINT}

이용자 글:
"""${text}"""`;

  let lastErr = "";
  for (const model of MODELS) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
        }),
      });
      if (r.status === 404) { lastErr = `model_not_found:${model}`; continue; }
      if (r.status === 429) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
      if (!r.ok) { lastErr = `upstream_${r.status}`; continue; }
      const j = await r.json();
      const raw: string = j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
      const parsed = JSON.parse(raw.replace(/^```json\s*|```$/g, ""));
      return NextResponse.json({ result: sanitize(parsed), model });
    } catch (e) {
      lastErr = e instanceof Error ? e.message : "unknown";
    }
  }
  return NextResponse.json({ error: "ai_failed", detail: lastErr }, { status: 502 });
}

const str = (v: unknown, max = 1000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isoOrEmpty = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

function sanitize(p: Record<string, unknown>) {
  const progress = Array.isArray(p.progress)
    ? p.progress.slice(0, 10).map((x) => ({ date: isoOrEmpty((x as Record<string, unknown>)?.date), text: str((x as Record<string, unknown>)?.text, 500) })).filter((x) => x.text)
    : [];
  return {
    who: str(p.who, 200), whenDate: isoOrEmpty(p.whenDate), where: str(p.where, 300), what: str(p.what),
    progress, why: str(p.why), damage: str(p.damage), request: str(p.request),
    amount: str(p.amount, 20).replace(/[^\d]/g, ""),
    questions: Array.isArray(p.questions) ? p.questions.slice(0, 4).map((q) => str(q, 200)).filter(Boolean) : [],
  };
}
