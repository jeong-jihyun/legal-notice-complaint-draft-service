"use client";

// 참고 법령: ① 상황별 추천 조문(확인된 목록) + AI 내용 연관율 → ② 사용자가 직접 고름 → ③ AI가 관련 사실을 정리(고른 조문만).
import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "../Icon";
import { Draft } from "@/lib/draft";
import { lawCandidates, lawUrl } from "@/lib/laws";
import { masked } from "@/lib/mask";

const ERR: Record<string, string> = {
  not_configured: "AI를 아직 연결하는 중이에요.",
  rate_limited: "AI 사용량이 많아 잠시 쉬고 있어요. 1~2분 뒤 다시 눌러 주세요.",
  too_short: "사건 내용이 너무 짧아요. 사건 적기를 조금 더 채워 주세요.",
  no_laws: "먼저 넣을 조문을 하나 이상 골라 주세요.",
};

type Item = { id: string; related: string; caution: string };
type Patch = Pick<Draft, "laws" | "lawNotes" | "lawScores">;

const SHOW = 6; // 처음에 보여 줄 개수

// 사건 내용이 바뀌었는지 알기 위한 짧은 지문
function sigOf(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return `${s.length}-${(h >>> 0).toString(36)}`;
}

const tier = (n: number) => (n >= 70 ? "hi" : n >= 40 ? "mid" : "lo");

async function post(body: Record<string, unknown>) {
  const r = await fetch("/api/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(ERR[j.error] || "AI 응답을 받지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  return j;
}

export default function LawPicker({ draft, onChange }: { draft: Draft; onChange: (p: Partial<Patch>) => void }) {
  const list = useMemo(() => lawCandidates(draft.type, draft.purpose), [draft.type, draft.purpose]);
  const picked = draft.laws || [];
  const notes = draft.lawNotes || {};
  // 고른 조문·정리 결과는 빼고 사건 내용만으로 계산한다(조문을 고를 때마다 다시 계산하지 않도록).
  const m = useMemo(() => masked({ ...draft, laws: [], lawNotes: {}, lawScores: undefined }), [draft]);
  const sig = sigOf(`${draft.purpose}|${m.text}`);
  const scores = draft.lawScores?.sig === sig ? draft.lawScores.items : null;

  const [scoring, setScoring] = useState(false);
  const [scoreErr, setScoreErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<Item[] | null>(null);
  const [use, setUse] = useState<Record<string, boolean>>({});
  const [all, setAll] = useState(false);
  const tried = useRef("");

  const score = async () => {
    setScoring(true); setScoreErr("");
    try {
      const j = await post({ action: "relevance", docKind: draft.type, lawIds: list.map((l) => l.id), fields: m.fields, documentText: m.text });
      const items: Record<string, { score: number; reason: string }> = {};
      (j.items || []).forEach((x: { id: string; score: number; reason: string }) => { items[x.id] = { score: x.score, reason: x.reason }; });
      onChange({ lawScores: { sig, items } });
    } catch (e) { setScoreErr((e as Error).message); } finally { setScoring(false); }
  };

  // 화면에 들어오면(또는 사건 내용이 바뀌면) 한 번 자동으로 연관율을 계산한다.
  useEffect(() => {
    if (!list.length || scores || tried.current === sig || m.text.length < 30) return;
    tried.current = sig;
    void score();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, list.length]);

  if (!list.length) return null;

  const ordered = scores
    ? [...list].sort((a, b) => (scores[b.id]?.score ?? -1) - (scores[a.id]?.score ?? -1))
    : list;
  const visible = all ? ordered : ordered.filter((l, i) => i < SHOW || picked.includes(l.id));
  const hidden = ordered.length - visible.length;

  const toggle = (id: string, on: boolean) => {
    const next = on ? [...picked, id] : picked.filter((x) => x !== id);
    const order = ordered.map((l) => l.id).filter((x) => next.includes(x));
    const nn = { ...notes };
    if (!on) delete nn[id];
    onChange({ laws: order, lawNotes: nn });
    setResult(null);
  };

  const finish = async () => {
    setBusy(true); setErr("");
    try {
      const j = await post({ action: "laws", docKind: draft.type, lawIds: picked, fields: m.fields, documentText: m.text });
      // 문서 서식에 맞게 이름 대신 '발신인·수신인'을 그대로 둔다.
      const items: Item[] = j.items || [];
      setResult(items);
      const u: Record<string, boolean> = {};
      items.forEach((x) => { u[x.id] = !!x.related; });
      setUse(u);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const confirm = () => {
    const nn = { ...notes };
    (result || []).forEach((x) => { if (use[x.id] && x.related) nn[x.id] = x.related; else delete nn[x.id]; });
    onChange({ lawNotes: nn });
    setResult(null);
  };

  const label = (id: string) => list.find((l) => l.id === id);

  return (
    <section className="ai-review law-box" aria-labelledby="lawp">
      <div className="ai-review-head">
        <span className="ai-cta-icon"><Icon name="doc" size={22} /></span>
        <div>
          <h3 id="lawp" className="form-group-title" style={{ margin: 0 }}>참고 법령 넣기 <span className="chip">선택</span></h3>
          <p className="hint" style={{ margin: "2px 0 0" }}>이 상황에서 참고할 만한 조문 {list.length}개예요. 넣고 싶은 것만 골라 주세요. 안 넣어도 문서는 완성돼요.</p>
        </div>
      </div>

      <div className="law-score-bar" role="status">
        {scoring ? (
          <span><Icon name="info" size={14} /> AI가 내 사건과 조문의 연관율을 계산하는 중…</span>
        ) : scores ? (
          <span><Icon name="check" size={14} /> 연관율이 높은 순으로 정렬했어요. <b>내용이 얼마나 관련되는지</b>를 본 것이고, 법이 적용되는지 판단한 것은 아니에요.</span>
        ) : (
          <span>{scoreErr || "사건 내용을 보고 조문별 연관율을 계산할 수 있어요."}</span>
        )}
        {!scoring && <button type="button" className="link-btn" onClick={score}>{scores ? "다시 계산" : "연관율 계산"}</button>}
      </div>

      <ul className="law-list">
        {visible.map((l) => {
          const on = picked.includes(l.id);
          const s = scores?.[l.id];
          return (
            <li key={l.id} className={`patch${on ? " is-on" : ""}`}>
              <div className="law-row">
                <label className="patch-label">
                  <input type="checkbox" checked={on} onChange={(e) => toggle(l.id, e.target.checked)} />
                  <span><b>「{l.law}」 {l.article}</b> <span className="law-title">({l.title})</span></span>
                </label>
                {s && <span className={`law-pct law-pct-${tier(s.score)}`} aria-label={`연관율 ${s.score}퍼센트`}>{s.score}%</span>}
              </div>
              <div className="law-body">
                {s && (
                  <div className="law-meter" aria-hidden="true"><span className={`law-meter-fill law-pct-${tier(s.score)}`} style={{ width: `${s.score}%` }} /></div>
                )}
                {s?.reason && <p className="law-reason">{s.reason}</p>}
                <p className="law-sum">{l.summary}</p>
                {l.note && <p className="hint" style={{ margin: "4px 0 0" }}><Icon name="info" size={13} /> {l.note}</p>}
                <a className="link-btn law-link" href={lawUrl(l)} target="_blank" rel="noopener noreferrer">원문 보기 <Icon name="external" size={13} /></a>
                {on && notes[l.id] && <p className="patch-new" style={{ marginTop: 6 }}><span>관련 사실</span>{notes[l.id]}</p>}
              </div>
            </li>
          );
        })}
      </ul>
      {hidden > 0 && (
        <button type="button" className="btn btn-outline law-more" onClick={() => setAll(true)}>조문 {hidden}개 더 보기</button>
      )}
      {all && ordered.length > SHOW && (
        <button type="button" className="btn btn-outline law-more" onClick={() => setAll(false)}>접기</button>
      )}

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

      <p className="ai-privacy"><Icon name="shield" size={14} /> 조문은 국가법령정보센터 현행 원문(2026. 12. 20. 확인)을 쉬운 말로 옮긴 것이에요. 연관율은 AI 참고값이에요. 내 사건에 실제로 적용되는지는 원문을 보거나 대한법률구조공단(132)에 확인하세요.</p>
    </section>
  );
}
