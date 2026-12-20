"use client";

// 참고 법령: ① 상황별 추천 조문(확인된 목록) → ② 사용자가 직접 고름 → ③ AI가 관련 사실을 정리(고른 조문만).
import { useState } from "react";
import Icon from "../Icon";
import { Draft } from "@/lib/draft";
import { lawCandidates, lawUrl } from "@/lib/laws";
import { masked } from "@/lib/mask";

const ERR: Record<string, string> = {
  not_configured: "AI 정리를 아직 연결하는 중이에요.",
  rate_limited: "AI 사용량이 많아 잠시 쉬고 있어요. 1~2분 뒤 다시 눌러 주세요.",
  too_short: "초안 내용이 너무 짧아요. 사건 적기를 조금 더 채워 주세요.",
  no_laws: "먼저 넣을 조문을 하나 이상 골라 주세요.",
};

type Item = { id: string; related: string; caution: string };

export default function LawPicker({ draft, onChange }: { draft: Draft; onChange: (laws: string[], notes: Record<string, string>) => void }) {
  const list = lawCandidates(draft.type, draft.purpose);
  const picked = draft.laws || [];
  const notes = draft.lawNotes || {};
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<Item[] | null>(null);
  const [use, setUse] = useState<Record<string, boolean>>({});

  if (!list.length) return null;

  const toggle = (id: string, on: boolean) => {
    const next = on ? [...picked, id] : picked.filter((x) => x !== id);
    const order = list.map((l) => l.id).filter((x) => next.includes(x));
    const nn = { ...notes };
    if (!on) delete nn[id];
    onChange(order, nn);
    setResult(null);
  };

  const finish = async () => {
    setBusy(true); setErr("");
    try {
      const m = masked(draft);
      const r = await fetch("/api/review", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "laws", docKind: draft.type, lawIds: picked, fields: m.fields, documentText: m.text }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(ERR[j.error] || "AI 정리에 실패했어요. 잠시 뒤 다시 시도해 주세요.");
      const items: Item[] = (j.items || []).map((x: Item) => ({ ...x, related: m.swapBack(x.related) }));
      setResult(items);
      const u: Record<string, boolean> = {};
      items.forEach((x) => { u[x.id] = !!x.related; });
      setUse(u);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const confirm = () => {
    const nn = { ...notes };
    (result || []).forEach((x) => { if (use[x.id] && x.related) nn[x.id] = x.related; else delete nn[x.id]; });
    onChange(picked, nn);
    setResult(null);
  };

  const label = (id: string) => list.find((l) => l.id === id);

  return (
    <section className="ai-review law-box" aria-labelledby="lawp">
      <div className="ai-review-head">
        <span className="ai-cta-icon"><Icon name="doc" size={22} /></span>
        <div>
          <h3 id="lawp" className="form-group-title" style={{ margin: 0 }}>참고 법령 넣기 <span className="chip">선택</span></h3>
          <p className="hint" style={{ margin: "2px 0 0" }}>이 상황에서 자주 참고하는 조문이에요. 넣고 싶은 것만 골라 주세요. 안 넣어도 문서는 완성돼요.</p>
        </div>
      </div>

      <ul className="law-list">
        {list.map((l) => {
          const on = picked.includes(l.id);
          return (
            <li key={l.id} className={`patch${on ? " is-on" : ""}`}>
              <label className="patch-label">
                <input type="checkbox" checked={on} onChange={(e) => toggle(l.id, e.target.checked)} />
                <span><b>「{l.law}」 {l.article}</b> <span className="law-title">({l.title})</span></span>
              </label>
              <div className="law-body">
                <p className="law-sum">{l.summary}</p>
                {l.note && <p className="hint" style={{ margin: "4px 0 0" }}><Icon name="info" size={13} /> {l.note}</p>}
                <a className="link-btn law-link" href={lawUrl(l)} target="_blank" rel="noopener noreferrer">원문 보기 <Icon name="external" size={13} /></a>
                {on && notes[l.id] && <p className="patch-new" style={{ marginTop: 6 }}><span>관련 사실</span>{notes[l.id]}</p>}
              </div>
            </li>
          );
        })}
      </ul>

      {picked.length > 0 && !result && (
        <div className="ai-actions">
          <button type="button" className="btn btn-primary" onClick={finish} disabled={busy}>
            {busy ? "AI가 정리하는 중…" : Object.keys(notes).length ? "AI로 다시 정리" : `AI로 마무리 정리 (${picked.length}개)`}
          </button>
        </div>
      )}
      {err && <p className="error-text" role="alert"><Icon name="alert" size={16} /> {err}</p>}

      {result && (
        <div className="review-patches" aria-live="polite">
          <p className="ai-result-title">고른 조문과 내 사건을 이렇게 이어 볼게요. 넣을 것만 골라 주세요.</p>
          <ul className="patch-list">
            {result.map((x) => (
              <li key={x.id} className={`patch${use[x.id] ? " is-on" : ""}`}>
                <label className="patch-label">
                  <input type="checkbox" disabled={!x.related} checked={!!use[x.id]} onChange={(e) => setUse((s) => ({ ...s, [x.id]: e.target.checked }))} />
                  <span><b>「{label(x.id)?.law}」 {label(x.id)?.article}</b></span>
                </label>
                {x.related
                  ? <p className="patch-new"><span>관련 사실</span>{x.related}</p>
                  : <p className="hint" style={{ margin: 0 }}>문서에서 이 조문과 이어지는 사실을 찾지 못했어요. 빼는 것도 생각해 보세요.</p>}
                {x.caution && <p className="law-caution"><Icon name="alert" size={14} /> {x.caution}</p>}
              </li>
            ))}
          </ul>
          <div className="ai-actions">
            <button type="button" className="btn btn-outline" onClick={() => setResult(null)}>닫기</button>
            <button type="button" className="btn btn-primary" onClick={confirm}>고른 내용 넣기</button>
          </div>
        </div>
      )}

      <p className="ai-privacy"><Icon name="shield" size={14} /> 조문은 국가법령정보센터 현행 원문(2026. 12. 20. 확인)을 쉬운 말로 옮긴 것이에요. 내 사건에 실제로 적용되는지는 원문을 보거나 대한법률구조공단(132)에 확인하세요.</p>
    </section>
  );
}
