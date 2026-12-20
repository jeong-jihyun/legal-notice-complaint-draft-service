"use client";

import { useState } from "react";
import Icon from "../Icon";
import { Draft, purposeLabel } from "@/lib/draft";
import { composeDocument, documentToText, koDate } from "@/lib/compose";

type Question = { id: string; field: string; question: string; why: string; example: string };
export type Patch = { field: "who" | "where" | "what" | "why" | "damage" | "request"; newText: string; reason: string };
export type ProgressAdd = { date: string; text: string; reason: string };

const FIELD_KO: Record<string, string> = { who: "누가", where: "어디서", what: "무엇을", why: "왜", damage: "피해", request: "요청", progress: "그 뒤 경과" };
const ERR: Record<string, string> = {
  not_configured: "AI 검토를 아직 연결하는 중이에요.",
  rate_limited: "AI 사용량이 많아 잠시 쉬고 있어요. 1~2분 뒤 다시 눌러 주세요.",
  too_short: "초안 내용이 너무 짧아요. 사건 적기를 조금 더 채워 주세요.",
  no_answers: "답변을 하나 이상 적어 주세요.",
};

// AI에는 보내는 사람·받는 사람의 이름·주소·연락처를 보내지 않는다.
function masked(d: Draft) {
  const swap = (t: string) => {
    let s = t;
    if (d.receiver.name.trim().length >= 2) s = s.split(d.receiver.name.trim()).join("수신인");
    if (d.sender.name.trim().length >= 2) s = s.split(d.sender.name.trim()).join("발신인");
    return s;
  };
  const m: Draft = {
    ...d,
    who: swap(d.who), where: swap(d.where), what: swap(d.what), why: swap(d.why), damage: swap(d.damage),
    progress: d.progress.map((p) => ({ ...p, text: swap(p.text) })),
    request: { ...d.request, text: swap(d.request.text) },
    sender: { name: "발신인", address: "", phone: "" },
    receiver: { name: "수신인", address: "" },
    agency: { name: d.agency.name ? "대상 기관" : "", dept: "" },
  };
  const fields = {
    who: m.who, when: m.whenUnknown ? "날짜 모름" : m.whenDate, where: m.where, what: m.what,
    progress: m.progress.filter((p) => p.text.trim()).map((p) => ({ date: p.dateUnknown ? "날짜 모름" : p.date, text: p.text })),
    why: m.why, damage: m.damage, request: m.request.text, amount: m.request.amount, replyBy: m.request.replyBy, evidence: m.evidence,
  };
  return { fields, text: documentToText(composeDocument(m)), swapBack: (t: string) => t.split("수신인").join(d.receiver.name.trim() || "수신인").split("발신인").join(d.sender.name.trim() || "발신인") };
}

export default function AiReview({ draft, onApply }: { draft: Draft; onApply: (patches: Patch[], adds: ProgressAdd[]) => void }) {
  const [busy, setBusy] = useState<"" | "questions" | "apply">("");
  const [err, setErr] = useState("");
  const [summary, setSummary] = useState("");
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [skipped, setSkipped] = useState<Record<string, boolean>>({});
  const [patches, setPatches] = useState<Patch[] | null>(null);
  const [adds, setAdds] = useState<ProgressAdd[]>([]);
  const [pick, setPick] = useState<Record<string, boolean>>({});
  const [done, setDone] = useState("");

  const today = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };

  const call = async (body: Record<string, unknown>) => {
    const r = await fetch("/api/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(ERR[j.error] || "AI 검토에 실패했어요. 잠시 뒤 다시 시도해 주세요.");
    return j;
  };

  const review = async () => {
    setBusy("questions"); setErr(""); setDone(""); setPatches(null); setAdds([]);
    try {
      const m = masked(draft);
      const j = await call({ action: "questions", docKind: draft.type, purpose: draft.purpose, situation: purposeLabel(draft), fields: m.fields, documentText: m.text, today: today() });
      setSummary(j.summary || "");
      setQuestions(j.questions || []);
      setAnswers({}); setSkipped({});
    } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  };

  const polish = async () => {
    setBusy("questions"); setErr(""); setDone(""); setQuestions(null); setSummary("");
    try {
      const m = masked(draft);
      const j = await call({ action: "polish", docKind: draft.type, fields: m.fields, documentText: m.text, today: today() });
      const ps: Patch[] = (j.patches || []).map((p: Patch) => ({ ...p, newText: m.swapBack(p.newText) }));
      setPatches(ps); setAdds([]);
      const init: Record<string, boolean> = {};
      ps.forEach((_, i) => (init[`p${i}`] = true));
      setPick(init);
      if (!ps.length) { setPatches(null); setDone("다듬을 문장이 없어요. 지금 문장으로 충분해요."); }
    } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  };

  const apply = async () => {
    if (!questions) return;
    const qa = questions.filter((q) => !skipped[q.id] && (answers[q.id] || "").trim()).map((q) => ({ question: q.question, answer: answers[q.id] }));
    if (!qa.length) { setErr(ERR.no_answers); return; }
    setBusy("apply"); setErr("");
    try {
      const m = masked(draft);
      const j = await call({ action: "apply", docKind: draft.type, fields: m.fields, documentText: m.text, qa, today: today() });
      const ps: Patch[] = (j.patches || []).map((p: Patch) => ({ ...p, newText: m.swapBack(p.newText) }));
      const as: ProgressAdd[] = (j.progressAdd || []).map((p: ProgressAdd) => ({ ...p, text: m.swapBack(p.text) }));
      setPatches(ps); setAdds(as);
      const init: Record<string, boolean> = {};
      ps.forEach((_, i) => (init[`p${i}`] = true)); as.forEach((_, i) => (init[`a${i}`] = true));
      setPick(init);
      if (!ps.length && !as.length) setErr("답변에서 문서에 넣을 내용을 찾지 못했어요. 답을 조금 더 구체적으로 적어 주세요.");
    } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  };

  const confirmApply = () => {
    if (!patches) return;
    const ps = patches.filter((_, i) => pick[`p${i}`]);
    const as = adds.filter((_, i) => pick[`a${i}`]);
    if (!ps.length && !as.length) { setErr("넣을 항목을 하나 이상 골라 주세요."); return; }
    onApply(ps, as);
    setDone(`${ps.length + as.length}건을 문서에 넣었어요. 아래 초안에서 확인하고, 필요하면 '다시 검토'를 눌러 주세요.`);
    setPatches(null); setAdds([]); setQuestions(null); setSummary("");
  };

  const current = (f: Patch["field"]) => (f === "request" ? draft.request.text : draft[f]);

  return (
    <section className="ai-review" aria-labelledby="air">
      <div className="ai-review-head">
        <span className="ai-cta-icon"><Icon name="check" size={22} /></span>
        <div>
          <h3 id="air" className="form-group-title" style={{ margin: 0 }}>AI로 완성도 높이기</h3>
          <p className="hint" style={{ margin: "2px 0 0" }}>빠진 내용은 질문으로 채우고, 문장은 문서체로 다듬어요. 고른 것만 들어가요.</p>
        </div>
      </div>

      {!questions && !patches && (
        <>
          <div className="ai-actions" style={{ marginTop: 0 }}>
            <button type="button" className="btn btn-primary" onClick={review} disabled={!!busy}>
              {busy === "questions" ? "AI가 읽는 중…" : done ? "다시 검토" : "빠진 내용 검토"}
            </button>
            <button type="button" className="btn btn-outline" onClick={polish} disabled={!!busy}>문장 다듬기</button>
          </div>
          <p className="ai-privacy"><Icon name="shield" size={14} /> 이름·주소·연락처는 빼고 사건 내용만 Google Gemini로 보내요. 법률 판단은 하지 않아요.</p>
        </>
      )}

      {done && <p className="tone-ok" role="status"><Icon name="check" size={16} /> {done}</p>}
      {err && <p className="error-text" role="alert"><Icon name="alert" size={16} /> {err}</p>}

      {questions && !patches && (
        <div className="review-qs" aria-live="polite">
          {summary && <p className="review-summary">{summary}</p>}
          {questions.length === 0 ? (
            <p className="tone-ok"><Icon name="check" size={16} /> 지금 초안에서 더 물어볼 내용이 없어요.</p>
          ) : (
            <>
              <p className="hint" style={{ marginBottom: 8 }}>아는 것만 답해 주세요. 모르거나 해당 없으면 &lsquo;건너뛰기&rsquo;를 눌러요.</p>
              <ol className="review-list">
                {questions.map((q, i) => (
                  <li key={q.id} className={`review-q${skipped[q.id] ? " is-skipped" : ""}`}>
                    <div className="review-q-top">
                      <span className="fact-no">{i + 1}</span>
                      <span className="chip">{FIELD_KO[q.field] || "내용"}</span>
                      <button type="button" className="link-btn" style={{ marginLeft: "auto" }} onClick={() => setSkipped((s) => ({ ...s, [q.id]: !s[q.id] }))}>
                        {skipped[q.id] ? "다시 답하기" : "건너뛰기"}
                      </button>
                    </div>
                    <label className="review-question" htmlFor={`ans-${q.id}`}>{q.question}</label>
                    {q.why && <p className="hint" style={{ margin: "2px 0 6px" }}>왜 필요해요? {q.why}</p>}
                    {!skipped[q.id] && (
                      <textarea id={`ans-${q.id}`} className="input textarea" rows={2} value={answers[q.id] || ""} placeholder={q.example || "답을 적어 주세요"}
                        onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} />
                    )}
                  </li>
                ))}
              </ol>
              <div className="ai-actions">
                <button type="button" className="btn btn-outline" onClick={() => { setQuestions(null); setSummary(""); }}>닫기</button>
                <button type="button" className="btn btn-primary" onClick={apply} disabled={!!busy}>{busy === "apply" ? "문장 만드는 중…" : "답변 반영하기"}</button>
              </div>
            </>
          )}
          {questions.length === 0 && <button type="button" className="link-btn" onClick={() => setQuestions(null)}>닫기</button>}
        </div>
      )}

      {patches && (
        <div className="review-patches" aria-live="polite">
          <p className="ai-result-title">이렇게 넣으면 어떨까요? 넣을 것만 골라 주세요.</p>
          <ul className="patch-list">
            {patches.map((p, i) => (
              <li key={`p${i}`} className={`patch${pick[`p${i}`] ? " is-on" : ""}`}>
                <label className="patch-label">
                  <input type="checkbox" checked={!!pick[`p${i}`]} onChange={(e) => setPick((s) => ({ ...s, [`p${i}`]: e.target.checked }))} />
                  <span className="chip">{FIELD_KO[p.field]}</span> 칸 바꾸기
                </label>
                {current(p.field) && <p className="patch-old"><span>지금</span>{current(p.field)}</p>}
                <p className="patch-new"><span>바꿀 문장</span>{p.newText}</p>
                {p.reason && <p className="hint" style={{ margin: 0 }}>{p.reason}</p>}
              </li>
            ))}
            {adds.map((a, i) => (
              <li key={`a${i}`} className={`patch${pick[`a${i}`] ? " is-on" : ""}`}>
                <label className="patch-label">
                  <input type="checkbox" checked={!!pick[`a${i}`]} onChange={(e) => setPick((s) => ({ ...s, [`a${i}`]: e.target.checked }))} />
                  <span className="chip">그 뒤 경과</span> 에 추가
                </label>
                <p className="patch-new"><span>{a.date ? koDate(a.date) : "날짜 미상"}</span>{a.text}</p>
                {a.reason && <p className="hint" style={{ margin: 0 }}>{a.reason}</p>}
              </li>
            ))}
          </ul>
          <div className="ai-actions">
            <button type="button" className="btn btn-outline" onClick={() => setPatches(null)}>{questions ? "답변 고치기" : "닫기"}</button>
            <button type="button" className="btn btn-primary" onClick={confirmApply}>고른 내용 넣기</button>
          </div>
          <p className="hint" style={{ margin: "8px 0 0" }}>AI가 만든 문장도 사실과 다르면 사건 적기에서 직접 고쳐 주세요.</p>
        </div>
      )}
    </section>
  );
}
