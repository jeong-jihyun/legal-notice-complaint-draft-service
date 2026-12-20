"use client";

import { useState } from "react";
import Icon from "../Icon";
import { DocType } from "@/lib/storage";
import { formatAmount } from "@/lib/draft";
import { koDate } from "@/lib/compose";

export interface AiResult {
  who: string; whenDate: string; where: string; what: string;
  progress: { date: string; text: string }[];
  why: string; damage: string; request: string; amount: string; questions: string[];
}

const ERR: Record<string, string> = {
  not_configured: "AI 정리를 아직 연결하는 중이에요. 아래 칸에 직접 적어 주세요.",
  too_short: "조금만 더 자세히 적어 주세요. (10자 이상)",
  too_long: "4,000자 안으로 줄여 주세요.",
  rate_limited: "AI 사용량이 많아 잠시 쉬고 있어요. 1~2분 뒤 다시 눌러 주세요.",
};

export default function AiOrganizer({
  type, purpose, initialText, onApply,
}: { type: DocType; purpose: string; initialText: string; onApply: (r: AiResult, mode: "empty" | "all", source: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<AiResult | null>(null);
  const [applied, setApplied] = useState("");

  const run = async () => {
    setBusy(true); setErr(""); setResult(null); setApplied("");
    try {
      const t = new Date();
      const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
      const r = await fetch("/api/organize", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, type, purpose, today }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) setErr(ERR[j.error] || "AI 정리에 실패했어요. 잠시 뒤 다시 시도하거나 아래 칸에 직접 적어 주세요.");
      else setResult(j.result as AiResult);
    } catch {
      setErr("인터넷 연결을 확인해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  const rows: [string, string][] = result
    ? ([
        ["누가", result.who], ["언제", result.whenDate ? koDate(result.whenDate) : ""], ["어디서", result.where], ["무엇을", result.what],
        ["어떻게", result.progress.map((p) => `${p.date ? koDate(p.date) + " " : ""}${p.text}`).join("\n")],
        ["왜", result.why], ["피해", result.damage], ["요청", result.request],
        ...(type === "certified" && result.amount ? ([["금액", formatAmount(result.amount)]] as [string, string][]) : []),
      ] as [string, string][])
    : [];

  if (!open) {
    return (
      <button type="button" className="ai-cta" onClick={() => setOpen(true)}>
        <span className="ai-cta-icon"><Icon name="pen" size={22} /></span>
        <span className="ai-cta-body">
          <strong>칸 나누기가 어렵다면, 편하게 한 번에 적기</strong>
          <small>이야기하듯 적으면 AI가 누가·언제·어디서·무엇을·어떻게·왜로 나눠 드려요</small>
        </span>
        <Icon name="arrow" size={18} />
      </button>
    );
  }

  return (
    <section className="ai-panel" aria-labelledby="ai-title">
      <div className="section-head" style={{ marginBottom: 4 }}>
        <h3 id="ai-title" className="form-group-title" style={{ margin: 0 }}>편하게 한 번에 적기</h3>
        <button type="button" className="link-btn" onClick={() => setOpen(false)}>닫기</button>
      </div>
      <p className="hint">있었던 일을 처음부터 순서대로 편하게 적어 주세요. 날짜·금액·상대방·원하는 것을 넣으면 더 정확해요.</p>
      <label className="sr-only" htmlFor="aiText">있었던 일</label>
      <textarea id="aiText" className="input textarea" rows={6} value={text} onChange={(e) => setText(e.target.value)}
        placeholder="예: 작년 12월 1일에 전세 계약을 하고 보증금 1000만원을 보냈어요. 올해 11월 30일에 계약이 끝나서 이사했는데 집주인이 새 세입자가 없다며 아직 안 돌려줘요. 문자로 세 번 달라고 했는데 답이 없어요. 이사 갈 집 때문에 대출을 받아서 이자를 내고 있어요. 12월 31일까지 돌려받고 싶어요." />
      <p className="ai-privacy"><Icon name="shield" size={14} /> 정리를 위해 이 글만 Google Gemini로 보내고 저장하지 않아요. 이름 대신 김○○처럼 적어도 돼요.</p>
      <button type="button" className="btn btn-primary btn-block" onClick={run} disabled={busy || text.trim().length < 10}>
        {busy ? "AI가 정리하는 중…" : "AI로 칸 나누기"}
      </button>
      {err && <p className="error-text" role="alert"><Icon name="alert" size={16} /> {err}</p>}

      {result && (
        <div className="ai-result" aria-live="polite">
          <p className="ai-result-title">이렇게 나눠 봤어요. 확인하고 넣어 주세요.</p>
          <dl className="sum">
            {rows.map(([k, v]) => (
              <div key={k} className="sum-row"><dt>{k}</dt><dd>{v || <span className="muted">글에 없음</span>}</dd></div>
            ))}
          </dl>
          {result.questions.length > 0 && (
            <div className="ai-questions">
              <p><b>더 알려 주시면 좋아요</b></p>
              <ul>{result.questions.map((q) => <li key={q}>{q}</li>)}</ul>
            </div>
          )}
          <div className="ai-actions">
            <button type="button" className="btn btn-primary" onClick={() => { onApply(result, "empty", text); setApplied("빈칸에 넣었어요. 아래에서 고칠 수 있어요."); }}>빈칸에만 넣기</button>
            <button type="button" className="btn btn-outline" onClick={() => { if (window.confirm("이미 적은 내용도 AI 정리로 바꿀까요?")) { onApply(result, "all", text); setApplied("모두 바꿨어요. 아래에서 고칠 수 있어요."); } }}>모두 바꾸기</button>
          </div>
          {applied && <p className="tone-ok" role="status"><Icon name="check" size={16} /> {applied}</p>}
          <p className="hint" style={{ margin: "8px 0 0" }}>AI는 적은 글에 없는 날짜·금액을 채우지 않아요. 사실과 다르면 꼭 고쳐 주세요.</p>
        </div>
      )}
    </section>
  );
}
