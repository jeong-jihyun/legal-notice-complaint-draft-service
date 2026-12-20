"use client";

import { useState } from "react";
import Icon from "../Icon";
import { Draft, purposeLabel, reviewHints, validateStep, wCheck } from "@/lib/draft";
import { checkTone } from "@/lib/compose";
import { masked } from "@/lib/mask";

type Note = { field: string; issue: string; fix: string };
type Area = { score: number; notes: Note[] };
type Spell = { field: string; index: number; from: string; to: string; why: string };
type Report = { grade: "A" | "B" | "C"; verdict: string; strengths: string[]; areas: { facts: Area; tone: Area; clarity: Area }; spelling: Spell[] };

const FIELD_KO: Record<string, string> = { who: "누가", where: "어디서", what: "무엇을", why: "왜", damage: "피해", request: "요청", progress: "경과", document: "문서 전체" };
const GRADE: Record<string, { label: string; desc: string }> = {
  A: { label: "발송 준비 완료", desc: "문서 형식과 내용이 갖춰졌어요." },
  B: { label: "보완 권장", desc: "작은 부분을 다듬으면 더 좋아져요." },
  C: { label: "보완 필요", desc: "보내기 전에 꼭 고칠 부분이 있어요." },
};
const ERR: Record<string, string> = {
  not_configured: "AI 검토를 아직 연결하는 중이에요.",
  rate_limited: "AI 사용량이 많아 잠시 쉬고 있어요. 1~2분 뒤 다시 눌러 주세요.",
  too_short: "초안 내용이 너무 짧아요.",
};

// 규칙으로 바로 확인할 수 있는 형식 점검 (AI와 별개)
function formatCheck(d: Draft) {
  const cert = d.type === "certified";
  const items: { ok: boolean; label: string }[] = [
    { ok: true, label: "문서 제목(○○의 건)" },
    { ok: !!d.sender.name.trim(), label: cert ? "발신인 성명" : "신청인 성명" },
    ...(cert ? [{ ok: !!d.sender.address.trim(), label: "발신인 주소" }, { ok: !!d.receiver.name.trim(), label: "수신인 성명" }, { ok: !!d.receiver.address.trim(), label: "수신인 주소" }]
      : [{ ok: !!d.sender.phone.trim(), label: "회신 연락처" }]),
    { ok: !!d.whenDate || d.whenUnknown, label: "사건 발생 일자" },
    { ok: !!d.what.trim(), label: "사실관계" },
    { ok: !!d.request.text.trim(), label: "요청 사항" },
    { ok: !!d.request.replyBy, label: "회신 기한(희망일)" },
    { ok: true, label: "작성일·서명란" },
  ];
  const missingRequired = Object.keys({ ...validateStep(d, 1), ...validateStep(d, 2) }).length > 0;
  const okCount = items.filter((i) => i.ok).length;
  return { items, score: Math.round((okCount / items.length) * 10), missingRequired };
}

function Row({ title, score, children }: { title: string; score: string; children?: React.ReactNode }) {
  return (
    <details className="rep-row">
      <summary><span className="rep-row-title">{title}</span><span className="rep-score">{score}</span></summary>
      <div className="rep-body">{children}</div>
    </details>
  );
}

export default function ReportPanel({ draft, onSpellFix, onGoEdit }: { draft: Draft; onSpellFix: (fixes: Spell[]) => void; onGoEdit: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [rep, setRep] = useState<Report | null>(null);
  const [pick, setPick] = useState<Record<number, boolean>>({});
  const [applied, setApplied] = useState("");

  const fmt = formatCheck(draft);
  const tone = checkTone(draft);
  const hints = reviewHints(draft);
  const w = wCheck(draft);

  const run = async () => {
    setBusy(true); setErr(""); setApplied("");
    try {
      const m = masked(draft);
      const r = await fetch("/api/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "report", docKind: draft.type, purpose: draft.purpose, situation: purposeLabel(draft), fields: m.fields, documentText: m.text }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(ERR[j.error] || "검토에 실패했어요. 잠시 뒤 다시 시도해 주세요.");
      const rp = j as Report;
      // 실제 문장에 있는 교정만 남기고, 이름은 원래대로 되돌린다.
      const textOf = (s: Spell) => (s.field === "progress" ? draft.progress.filter((p) => p.text.trim())[s.index]?.text || "" : s.field === "request" ? draft.request.text : (draft as unknown as Record<string, string>)[s.field] || "");
      rp.spelling = rp.spelling.map((s) => ({ ...s, from: m.swapBack(s.from), to: m.swapBack(s.to) })).filter((s) => textOf(s).includes(s.from));
      setRep(rp);
      const init: Record<number, boolean> = {};
      rp.spelling.forEach((_, i) => (init[i] = true));
      setPick(init);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  // 최종 등급: 규칙 점검과 AI 판단 중 더 엄격한 쪽
  const ruleGrade = fmt.missingRequired || tone.some((t) => t.level === "danger") ? "C" : hints.length || tone.length ? "B" : "A";
  const grade = rep ? (["A", "B", "C"].indexOf(rep.grade) > ["A", "B", "C"].indexOf(ruleGrade) ? rep.grade : ruleGrade) : null;
  const filledW = w.filter((x) => x.ok).length;

  return (
    <section className="report" aria-labelledby="rep">
      <div className="report-head">
        <div>
          <p className="report-kicker">DOCUMENT REVIEW</p>
          <h3 id="rep" className="report-title">문서 검토 리포트</h3>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={run} disabled={busy}>{busy ? "검토 중…" : rep ? "다시 검토" : "전문 검토 받기"}</button>
      </div>

      {!rep && !busy && (
        <p className="hint" style={{ margin: 0 }}>서식·사실 일치·표현·명확성·맞춤법을 한 번에 점검하고, 보내도 될 상태인지 판단해 드려요.</p>
      )}
      {err && <p className="error-text" role="alert"><Icon name="alert" size={16} /> {err}</p>}

      {rep && grade && (
        <div aria-live="polite">
          <div className={`grade grade-${grade}`}>
            <span className="grade-mark">{grade}</span>
            <div>
              <p className="grade-label">{GRADE[grade].label}</p>
              <p className="grade-desc">{rep.verdict || GRADE[grade].desc}</p>
            </div>
          </div>
          {rep.strengths.length > 0 && (
            <ul className="rep-strengths">{rep.strengths.map((s) => <li key={s}><Icon name="check" size={14} /> {s}</li>)}</ul>
          )}

          <div className="rep-rows">
            <Row title="서식" score={`${fmt.score}/10`}>
              <ul className="check-list">
                {fmt.items.map((i) => <li key={i.label} className={i.ok ? "yes" : "no"}><Icon name={i.ok ? "check" : "x"} size={16} />{i.label}</li>)}
              </ul>
            </Row>
            <Row title="사실 일치" score={`${rep.areas.facts.score}/10 · 육하원칙 ${filledW}/8`}>
              {[...hints.map((h) => ({ field: "document", issue: h.message, fix: "" })), ...rep.areas.facts.notes].map((n, i) => (
                <p key={i} className="rep-note"><b>{FIELD_KO[n.field] || "문서"}</b> {n.issue}{n.fix && <span className="rep-fix"> → {n.fix}</span>}</p>
              ))}
              {!hints.length && !rep.areas.facts.notes.length && <p className="tone-ok"><Icon name="check" size={14} /> 날짜·금액·이름이 서로 맞아요.</p>}
            </Row>
            <Row title="표현" score={`${rep.areas.tone.score}/10`}>
              {[...tone.map((t) => ({ field: t.field.startsWith("p.") ? "progress" : t.field, issue: `'${t.match}' ${t.message}`, fix: "" })), ...rep.areas.tone.notes].map((n, i) => (
                <p key={i} className="rep-note"><b>{FIELD_KO[n.field] || "문서"}</b> {n.issue}{n.fix && <span className="rep-fix"> → {n.fix}</span>}</p>
              ))}
              {!tone.length && !rep.areas.tone.notes.length && <p className="tone-ok"><Icon name="check" size={14} /> 차분한 문서 표현이에요.</p>}
            </Row>
            <Row title="명확성" score={`${rep.areas.clarity.score}/10`}>
              {rep.areas.clarity.notes.map((n, i) => <p key={i} className="rep-note"><b>{FIELD_KO[n.field] || "문서"}</b> {n.issue}{n.fix && <span className="rep-fix"> → {n.fix}</span>}</p>)}
              {!rep.areas.clarity.notes.length && <p className="tone-ok"><Icon name="check" size={14} /> 요청이 구체적이에요.</p>}
            </Row>
            <Row title="맞춤법·띄어쓰기" score={rep.spelling.length ? `${rep.spelling.length}건` : "이상 없음"}>
              {rep.spelling.length ? (
                <>
                  <ul className="spell-list">
                    {rep.spelling.map((sp, i) => (
                      <li key={i}>
                        <label>
                          <input type="checkbox" checked={!!pick[i]} onChange={(e) => setPick((p) => ({ ...p, [i]: e.target.checked }))} />
                          <span className="spell-from">{sp.from}</span> → <span className="spell-to">{sp.to}</span>
                        </label>
                        <small>{FIELD_KO[sp.field]}{sp.why ? ` · ${sp.why}` : ""}</small>
                      </li>
                    ))}
                  </ul>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => {
                    const fixes = rep.spelling.filter((_, i) => pick[i]);
                    if (!fixes.length) return;
                    onSpellFix(fixes);
                    setApplied(`${fixes.length}건을 고쳤어요.`);
                    setRep({ ...rep, spelling: rep.spelling.filter((_, i) => !pick[i]) });
                  }}>선택한 교정 적용</button>
                </>
              ) : <p className="tone-ok"><Icon name="check" size={14} /> 고칠 맞춤법이 없어요.</p>}
            </Row>
          </div>
          {applied && <p className="tone-ok" role="status"><Icon name="check" size={16} /> {applied}</p>}
          {grade !== "A" && <button type="button" className="link-btn" onClick={onGoEdit}>사건 적기에서 고치기</button>}
          <p className="rep-caveat">이 리포트는 문서의 형식과 표현을 점검한 결과예요. 법적 효력이나 결과는 판단하지 않으며, 다툼이 크면 대한법률구조공단(132) 등 전문가 상담을 함께 받아 보세요.</p>
        </div>
      )}
    </section>
  );
}
