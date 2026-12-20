"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useRef, useState } from "react";
import { browser } from "react-dom";
import Icon from "../Icon";
import { Field, SensitiveNote, TextArea, TextInput } from "./Fields";
import AiOrganizer, { AiResult } from "./AiOrganizer";
import DocPreview from "./DocPreview";
import AiReview, { Patch, ProgressAdd } from "./AiReview";
import ExportPanel from "./ExportPanel";
import ReportPanel from "./ReportPanel";
import LawPicker from "./LawPicker";
import {
  Draft, EVIDENCE_PRESETS, EXAMPLES, Errors, PURPOSES, STEPS, draftTitle, emptyDraft, formatAmount,
  readDoc, reviewHints, saveDraft, uid, validateStep, wCheck,
} from "@/lib/draft";
import { checkTone, ToneIssue } from "@/lib/compose";
import { TYPE_LABEL, loadDocs, saveDocs } from "@/lib/storage";

const REPLY_METHODS = ["문자", "이메일", "우편", "전화"];

function timeLabel(iso: string) {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function ToneNotes({ issues, field }: { issues: ToneIssue[]; field: string }) {
  const list = issues.filter((i) => i.field === field);
  if (!list.length) return null;
  return (
    <>
      {list.map((i, k) => (
        <p key={k} className={`tone-text tone-${i.level}`} role="status">
          <Icon name="alert" size={16} /> <span><b>&lsquo;{i.match}&rsquo;</b> {i.message}</span>
        </p>
      ))}
    </>
  );
}

function ErrorText({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="error-text" role="alert"><Icon name="alert" size={16} /> {msg}</p>;
}

export default function FlowEditor({ id }: { id: string }) {
  use(browser("작성 중인 서류는 이 기기의 브라우저 저장소에만 있습니다."));

  const [initial] = useState(() => {
    const doc = readDoc(id);
    if (!doc) return null;
    const merged = { ...emptyDraft(doc.type), ...((doc.data || {}) as Partial<Draft>) } as Draft;
    if (!Array.isArray(merged.progress)) merged.progress = [];
    if (!Array.isArray(merged.evidence)) merged.evidence = [];
    merged.step = Math.min(Math.max(merged.step || 0, 0), 2);
    return merged;
  });
  const [draft, setDraft] = useState<Draft | null>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [customEvidence, setCustomEvidence] = useState("");
  const ref = useRef<Draft | null>(initial);
  const topRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  if (!draft) {
    return (
      <div className="card empty">
        <p className="card-title" style={{ whiteSpace: "normal" }}>이 기기에서 문서를 찾을 수 없어요</p>
        <p className="card-desc">삭제되었거나 다른 기기·브라우저에서 만든 문서일 수 있어요.</p>
        <Link href="/write" className="btn btn-primary">새 서류 작성</Link>
      </div>
    );
  }

  const cert = draft.type === "certified";
  const step = draft.step;
  const ex = EXAMPLES[draft.purpose] || {};
  const eg = (k: keyof typeof ex, fallback = "") => (ex[k] ? `예: ${ex[k]}` : fallback);
  const tone = checkTone(draft);
  const checks = wCheck(draft);

  const update = (fn: (d: Draft) => Draft) => {
    const next = fn(ref.current as Draft);
    ref.current = next;
    setDraft(next);
    const t = saveDraft(id, next);
    if (t) { setSavedAt(t); setSaveFailed(false); } else setSaveFailed(true);
    if (Object.keys(errors).length) setErrors(validateStep(next, next.step));
  };
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => update((d) => ({ ...d, [key]: value }));

  const scrollTop = () => requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  const goTo = (n: number) => { update((d) => ({ ...d, step: n })); setErrors({}); scrollTop(); };

  const focusFirstError = () =>
    requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(".flow .has-error input, .flow .has-error textarea, .flow .has-error");
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus?.({ preventScroll: true });
    });

  const next = () => {
    const e = validateStep(draft, step);
    if (Object.keys(e).length) { setErrors(e); focusFirstError(); return; }
    goTo(step + 1);
  };

  const finish = () => {
    const e1 = validateStep(draft, 1);
    if (Object.keys(e1).length) {
      update((d) => ({ ...d, step: 1 }));
      setErrors(e1);
      setTimeout(focusFirstError, 60);
      return;
    }
    const e2 = validateStep(draft, 2);
    if (Object.keys(e2).length) { setErrors(e2); focusFirstError(); return; }
    const list = loadDocs();
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) { list[i] = { ...list[i], status: "review", updatedAt: new Date().toISOString() }; saveDocs(list); }
    router.push("/documents");
  };

  const applyAi = (r: AiResult, mode: "empty" | "all", source: string) =>
    update((d) => {
      const pick = (cur: string, nv: string) => (nv && (mode === "all" || !cur.trim()) ? nv : cur);
      const useDate = !!r.whenDate && (mode === "all" || (!d.whenDate && !d.whenUnknown));
      const progress = r.progress.length && (mode === "all" || !d.progress.some((p) => p.text.trim()))
        ? r.progress.map((p) => ({ id: uid(), date: p.date, dateUnknown: !p.date, text: p.text }))
        : d.progress;
      return {
        ...d,
        who: pick(d.who, r.who), where: pick(d.where, r.where), what: pick(d.what, r.what),
        why: pick(d.why, r.why), damage: pick(d.damage, r.damage),
        whenDate: useDate ? r.whenDate : d.whenDate,
        whenUnknown: useDate ? false : d.whenUnknown,
        progress,
        request: { ...d.request, text: pick(d.request.text, r.request), amount: cert ? pick(d.request.amount, r.amount) : d.request.amount },
        aiSource: source,
      };
    });

  const applyReview = (ps: Patch[], as: ProgressAdd[]) =>
    update((d) => {
      const n: Draft = { ...d, request: { ...d.request } };
      ps.forEach((p) => {
        if (p.field === "request") n.request.text = p.newText;
        else n[p.field] = p.newText;
      });
      if (as.length) n.progress = [...d.progress, ...as.map((a) => ({ id: uid(), date: a.date, dateUnknown: !a.date, text: a.text }))];
      return n;
    });

  const applySpell = (fixes: { field: string; index: number; from: string; to: string }[]) =>
    update((d) => {
      const n: Draft = { ...d, request: { ...d.request }, progress: d.progress.map((p) => ({ ...p })) };
      const filled = n.progress.filter((p) => p.text.trim());
      fixes.forEach((f) => {
        if (f.field === "progress") { const p = filled[f.index]; if (p) p.text = p.text.replace(f.from, f.to); }
        else if (f.field === "request") n.request.text = n.request.text.replace(f.from, f.to);
        else if (["who", "where", "what", "why", "damage"].includes(f.field)) {
          const k = f.field as "who" | "where" | "what" | "why" | "damage";
          n[k] = n[k].replace(f.from, f.to);
        }
      });
      return n;
    });

  /* ── 화면 ─────────────────────── */
  let body: React.ReactNode = null;

  if (step === 0) {
    body = (
      <>
        <fieldset className={`field${errors.purpose ? " has-error" : ""}`}>
          <legend className="label">어떤 상황인가요?<span className="req">필수</span></legend>
          <div className="radio-cards">
            {PURPOSES[draft.type].map((p) => (
              <label key={p.key} className={`radio-card${draft.purpose === p.key ? " is-checked" : ""}`}>
                <input type="radio" name="purpose" checked={draft.purpose === p.key} onChange={() => set("purpose", p.key)} />
                <span><strong>{p.label}</strong><small>{p.desc}</small></span>
              </label>
            ))}
          </div>
          <ErrorText msg={errors.purpose} />
        </fieldset>
        {draft.purpose === "other" && (
          <Field id="purposeOther" label="문서 제목으로 쓸 한 줄" required error={errors.purposeOther}>
            <TextInput id="purposeOther" value={draft.purposeOther} onChange={(v) => set("purposeOther", v)} placeholder={cert ? "예: 공사 소음 관련 사실 통지" : "예: 버스정류장 안내판 정보 수정 요청"} error={errors.purposeOther} />
          </Field>
        )}
      </>
    );
  }

  if (step === 1) {
    const setP = (pid: string, patch: Partial<Draft["progress"][number]>) => set("progress", draft.progress.map((f) => (f.id === pid ? { ...f, ...patch } : f)));
    const presets = EVIDENCE_PRESETS[draft.type];
    const toggleEv = (v: string) => set("evidence", draft.evidence.includes(v) ? draft.evidence.filter((x) => x !== v) : [...draft.evidence, v]);
    const addCustom = () => { const v = customEvidence.trim(); if (v && !draft.evidence.includes(v)) set("evidence", [...draft.evidence, v]); setCustomEvidence(""); };
    body = (
      <>
        <AiOrganizer type={draft.type} purpose={draft.purpose} initialText={draft.aiSource} onApply={applyAi} />

        <div className="w-meter" aria-label="육하원칙 채움 현황">
          {checks.map((c) => (
            <span key={c.key} className={`w-chip${c.ok ? " ok" : ""}`}>
              {c.ok ? <Icon name="check" size={14} /> : <span className="w-dot" aria-hidden />}
              {c.label}<span className="sr-only">{c.ok ? " 채움" : " 비어 있음"}</span>
            </span>
          ))}
        </div>

        <section className="form-group">
          <h3 className="form-group-title"><span className="step-pill">1</span>처음에 무슨 일이 있었나요? <small>발단</small></h3>
          <Field id="who" label="누가 · 상대방" required={cert} hint={cert ? "이 문서를 받을 사람이나 업체예요." : "원인을 제공한 쪽을 알면 적어 주세요. 모르면 비워 두세요."} error={errors.who}>
            <TextInput id="who" value={draft.who} onChange={(v) => set("who", v)} placeholder={eg("who", cert ? "예: 집주인 김○○" : "예: 인근 공사 현장")} error={errors.who} hint="x" />
          </Field>
          <div className={`field${errors.when ? " has-error" : ""}`}>
            <label className="label" htmlFor="whenDate">언제 · 일이 시작된 날<span className="req">필수</span></label>
            <p className="hint">계약한 날이나 처음 문제가 생긴 날이에요. 그 뒤의 날짜는 아래 &lsquo;그 뒤 어떻게 됐나요&rsquo;에 적어 주세요.</p>
            <div className="date-row">
              <input id="whenDate" type="date" className="input input-date" value={draft.whenUnknown ? "" : draft.whenDate} disabled={draft.whenUnknown} onChange={(e) => set("whenDate", e.target.value)} />
              <label className="mini-check">
                <input type="checkbox" checked={draft.whenUnknown} onChange={(e) => update((d) => ({ ...d, whenUnknown: e.target.checked, whenDate: e.target.checked ? "" : d.whenDate }))} />
                날짜 모름
              </label>
            </div>
            <ErrorText msg={errors.when} />
          </div>
          <Field id="where" label="어디서 · 장소" required={!cert} hint={cert ? "계약한 집, 거래한 가게처럼 일이 생긴 곳" : "기관이 찾아갈 수 있게 주소나 눈에 띄는 건물로"} error={errors.where}>
            <TextInput id="where" value={draft.where} onChange={(v) => set("where", v)} placeholder={eg("where")} error={errors.where} hint="x" />
          </Field>
          <Field id="what" label="무엇을 · 무슨 일이 있었나요" required hint="있었던 그대로 한두 문장. 금액·물건이 있으면 함께 적어 주세요." error={errors.what}>
            <TextArea id="what" value={draft.what} onChange={(v) => set("what", v)} placeholder={eg("what")} rows={3} error={errors.what} hint="x" />
            <ToneNotes issues={tone} field="what" />
            <SensitiveNote value={draft.what} />
          </Field>
        </section>

        <section className="form-group">
          <h3 className="form-group-title"><span className="step-pill">2</span>그 뒤 어떻게 됐나요? <small>경과 · 선택</small></h3>
          <p className="hint">요청한 날, 상대방 답변, 다시 생긴 일처럼 시간 순서로 하나씩 적어 주세요.{ex.how ? ` 예: ${ex.how}` : ""}</p>
          {draft.progress.length > 0 && (
            <ol className="fact-list">
              {draft.progress.map((f, i) => (
                <li key={f.id} className={`fact-item${errors[`p.${f.id}`] ? " has-error" : ""}`}>
                  <div className="fact-head">
                    <span className="fact-no">{i + 1}</span>
                    <label className="sr-only" htmlFor={`pd-${f.id}`}>경과 {i + 1} 날짜</label>
                    <input id={`pd-${f.id}`} type="date" className="input input-date" value={f.dateUnknown ? "" : f.date} disabled={f.dateUnknown} onChange={(e) => setP(f.id, { date: e.target.value })} />
                    <label className="mini-check">
                      <input type="checkbox" checked={f.dateUnknown} onChange={(e) => setP(f.id, { dateUnknown: e.target.checked, date: e.target.checked ? "" : f.date })} />
                      날짜 모름
                    </label>
                    <button type="button" className="icon-btn icon-btn-muted" aria-label={`경과 ${i + 1} 지우기`} onClick={() => set("progress", draft.progress.filter((x) => x.id !== f.id))}>
                      <Icon name="x" size={18} />
                    </button>
                  </div>
                  <label className="sr-only" htmlFor={`pt-${f.id}`}>경과 {i + 1} 내용</label>
                  <textarea id={`pt-${f.id}`} className="input textarea" rows={2} value={f.text} onChange={(e) => setP(f.id, { text: e.target.value })} placeholder="그다음 있었던 일" />
                  <ErrorText msg={errors[`p.${f.id}`]} />
                  <ToneNotes issues={tone} field={`p.${f.id}`} />
                </li>
              ))}
            </ol>
          )}
          <button type="button" className="btn btn-outline btn-block" onClick={() => set("progress", [...draft.progress, { id: uid(), date: "", dateUnknown: false, text: "" }])}>
            <Icon name="plus" size={18} /> 있었던 일 추가
          </button>
        </section>

        <section className="form-group">
          <h3 className="form-group-title"><span className="step-pill">3</span>이유와 피해 <small>선택</small></h3>
          <Field id="why" label="왜 · 상대가 댄 이유나 원인" hint="상대가 한 말이나 확인된 원인만 적어 주세요. 짐작은 빼는 게 좋아요.">
            <TextArea id="why" value={draft.why} onChange={(v) => set("why", v)} placeholder={eg("why", "예: 아직 돈이 없다는 답을 들었습니다.")} rows={2} hint="x" />
            <ToneNotes issues={tone} field="why" />
          </Field>
          <Field id="damage" label={cert ? "피해 상황" : "불편·피해 내용"} hint="돈·시간·건강·생활에 생긴 불편을 사실대로 적어 주세요.">
            <TextArea id="damage" value={draft.damage} onChange={(v) => set("damage", v)} placeholder={eg("damage")} rows={2} hint="x" />
            <ToneNotes issues={tone} field="damage" />
          </Field>
        </section>

        <section className="form-group">
          <h3 className="form-group-title"><span className="step-pill">4</span>무엇을 바라나요? <small>요청</small></h3>
          <Field id="request" label={cert ? "상대방에게 바라는 것" : "기관에 바라는 조치"} required error={errors.request}>
            <TextArea id="request" value={draft.request.text} onChange={(v) => set("request", { ...draft.request, text: v })} placeholder={eg("request")} rows={3} error={errors.request} />
            <ToneNotes issues={tone} field="request" />
            <SensitiveNote value={draft.request.text} />
          </Field>
          {cert && (
            <Field id="amount" label="요청 금액" hint="계약서·영수증에 적힌 금액 그대로. 이자·손해액은 계산하지 않아요." error={errors.amount}>
              <div className="input-suffix">
                <TextInput id="amount" inputMode="numeric" value={draft.request.amount} onChange={(v) => set("request", { ...draft.request, amount: v.replace(/[,\s원]/g, "") })} placeholder="예: 10000000" error={errors.amount} hint="x" />
                <span>원</span>
              </div>
              {formatAmount(draft.request.amount) && <p className="hint" style={{ marginTop: 6 }}>{formatAmount(draft.request.amount)}</p>}
            </Field>
          )}
          {!cert && (
            <fieldset className="field">
              <legend className="label">회신 받을 방법<span className="opt">선택</span></legend>
              <div className="seg">
                {REPLY_METHODS.map((m) => (
                  <label key={m} className={`seg-item${draft.request.replyMethod === m ? " is-checked" : ""}`}>
                    <input type="radio" name="replyMethod" checked={draft.request.replyMethod === m} onChange={() => set("request", { ...draft.request, replyMethod: m })} />
                    {m}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <Field id="replyBy" label="회신 희망일" hint="법적 기한이 아니라 내가 바라는 날짜예요.">
            <input id="replyBy" type="date" className="input input-date" value={draft.request.replyBy} onChange={(e) => set("request", { ...draft.request, replyBy: e.target.value })} />
          </Field>
        </section>

        <section className="form-group">
          <h3 className="form-group-title"><span className="step-pill">5</span>가지고 있는 자료 <small>선택</small></h3>
          <p className="hint">문서 끝 &lsquo;첨부 자료&rsquo; 목록에 들어가요. 파일은 올리지 않고, 보낼 때 직접 챙겨 주세요.</p>
          <div className="seg">
            {[...presets, ...draft.evidence.filter((e) => !presets.includes(e))].map((v) => (
              <label key={v} className={`seg-item${draft.evidence.includes(v) ? " is-checked" : ""}`}>
                <input type="checkbox" checked={draft.evidence.includes(v)} onChange={() => toggleEv(v)} />
                {draft.evidence.includes(v) && <Icon name="check" size={14} />} {v}
              </label>
            ))}
          </div>
          <div className="att-row" style={{ marginTop: 12 }}>
            <label className="sr-only" htmlFor="customEv">다른 자료 이름</label>
            <input id="customEv" className="input" value={customEvidence} placeholder="다른 자료 직접 적기" onChange={(e) => setCustomEvidence(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addCustom(); } }} />
            <button type="button" className="btn btn-outline" onClick={addCustom}>추가</button>
          </div>
        </section>
      </>
    );
  }

  if (step === 2) {
    const required = [
      { ok: !!draft.sender.name.trim(), label: cert ? "보내는 사람 이름" : "신청인 이름" },
      ...(cert
        ? [{ ok: !!draft.sender.address.trim(), label: "보내는 사람 주소" }, { ok: !!draft.receiver.name.trim(), label: "받는 사람 이름" }, { ok: !!draft.receiver.address.trim(), label: "받는 사람 주소" }]
        : [{ ok: !!draft.sender.phone.trim(), label: "회신 받을 연락처" }]),
      { ok: !!draft.whenDate || draft.whenUnknown, label: "일이 시작된 날" },
      { ok: !!draft.what.trim(), label: "무슨 일이 있었는지" },
      { ok: !!draft.request.text.trim(), label: "바라는 것" },
    ];
    const missingW = checks.filter((c) => !c.ok && !c.optional);
    body = (
      <>
        <section className="form-group">
          <h3 className="form-group-title">{cert ? "보내는 사람 (본인)" : "신청인 (본인)"}</h3>
          <Field id="sender.name" label="이름" required error={errors["sender.name"]}>
            <TextInput id="sender.name" value={draft.sender.name} onChange={(v) => set("sender", { ...draft.sender, name: v })} autoComplete="name" placeholder="홍길동" error={errors["sender.name"]} />
          </Field>
          <Field id="sender.address" label="주소" required={cert} hint={cert ? "내용증명에는 보내는 사람 주소가 꼭 들어가요." : undefined} error={errors["sender.address"]}>
            <TextInput id="sender.address" value={draft.sender.address} onChange={(v) => set("sender", { ...draft.sender, address: v })} autoComplete="street-address" placeholder="예: 서울시 ○○구 ○○로 12, 101동 1001호" error={errors["sender.address"]} />
          </Field>
          <Field id="sender.phone" label="연락처" required={!cert} hint={cert ? "넣고 싶을 때만 적어 주세요." : "기관이 처리 결과를 알려 줄 연락처예요."} error={errors["sender.phone"]}>
            <TextInput id="sender.phone" type="tel" inputMode="tel" value={draft.sender.phone} onChange={(v) => set("sender", { ...draft.sender, phone: v })} autoComplete="tel" placeholder="010-0000-0000" error={errors["sender.phone"]} />
          </Field>
        </section>
        {cert ? (
          <section className="form-group">
            <div className="section-head" style={{ marginBottom: 4 }}>
              <h3 className="form-group-title" style={{ margin: 0 }}>받는 사람 (상대방)</h3>
              {draft.who && !draft.receiver.name && (
                <button type="button" className="link-btn" onClick={() => set("receiver", { ...draft.receiver, name: draft.who })}>&lsquo;{draft.who}&rsquo; 가져오기</button>
              )}
            </div>
            <Field id="receiver.name" label="이름 또는 상호" required error={errors["receiver.name"]}>
              <TextInput id="receiver.name" value={draft.receiver.name} onChange={(v) => set("receiver", { ...draft.receiver, name: v })} placeholder="예: 김○○ / ○○부동산" error={errors["receiver.name"]} />
            </Field>
            <Field id="receiver.address" label="주소" required hint="상대방이 실제로 받을 수 있는 주소여야 해요." error={errors["receiver.address"]}>
              <TextInput id="receiver.address" value={draft.receiver.address} onChange={(v) => set("receiver", { ...draft.receiver, address: v })} placeholder="예: 서울시 ○○구 ○○로 45" error={errors["receiver.address"]} hint="x" />
            </Field>
          </section>
        ) : (
          <section className="form-group">
            <h3 className="form-group-title">대상 기관 <small>선택</small></h3>
            <Field id="agency.name" label="기관 이름" hint="모르면 비워 두세요. 국민신문고는 내용을 보고 담당 기관에 넘겨 줘요.">
              <TextInput id="agency.name" value={draft.agency.name} onChange={(v) => set("agency", { ...draft.agency, name: v })} placeholder="예: ○○구청" hint="x" />
            </Field>
            <Field id="agency.dept" label="담당 부서">
              <TextInput id="agency.dept" value={draft.agency.dept} onChange={(v) => set("agency", { ...draft.agency, dept: v })} placeholder="예: 교통행정과" />
            </Field>
          </section>
        )}
        <SensitiveNote value={`${draft.sender.name} ${draft.sender.address} ${draft.receiver.name} ${draft.receiver.address}`} />

        <section className="card check-card" aria-labelledby="chk">
          <h3 id="chk" className="form-group-title">보내기 전 점검</h3>
          <ul className="check-list">
            {required.map((r) => (
              <li key={r.label} className={r.ok ? "yes" : "no"}><Icon name={r.ok ? "check" : "x"} size={18} />{r.label}{r.ok ? "" : " — 비어 있어요"}</li>
            ))}
          </ul>
          {missingW.length > 0 && (
            <p className="hint" style={{ marginTop: 8 }}>
              육하원칙 중 <b>{missingW.map((m) => m.label).join("·")}</b> 칸이 비어 있어요. 꼭 필요하진 않지만 채우면 사건이 더 분명해져요.{" "}
              <button type="button" className="link-btn" onClick={() => goTo(1)}>채우러 가기</button>
            </p>
          )}
          {reviewHints(draft).length > 0 && (
            <div className="hint-box">
              <p className="tone-title" style={{ color: "#12306e" }}><Icon name="info" size={16} /> 확인해 주세요 (진행은 막지 않아요)</p>
              <ul className="tone-list">
                {reviewHints(draft).map((h) => <li key={h.key}>{h.message}</li>)}
              </ul>
              <button type="button" className="link-btn" onClick={() => goTo(1)}>사건 적기로 가기</button>
            </div>
          )}
          {tone.length > 0 ? (
            <div className="tone-box">
              <p className="tone-title"><Icon name="alert" size={16} /> 표현 점검 {tone.length}건</p>
              <ul className="tone-list">
                {tone.map((t, i) => (
                  <li key={i} className={`tone-${t.level}`}><b>{t.fieldLabel}</b> &lsquo;{t.match}&rsquo; — {t.message}</li>
                ))}
              </ul>
              <button type="button" className="link-btn" onClick={() => goTo(1)}>고치러 가기</button>
            </div>
          ) : (
            <p className="tone-ok"><Icon name="check" size={16} /> 욕설·위협·비방 표현이 없어요.</p>
          )}
        </section>

        <LawPicker draft={draft} onChange={(laws, lawNotes) => update((d) => ({ ...d, laws, lawNotes }))} />

        <ReportPanel draft={draft} onSpellFix={applySpell} onGoEdit={() => goTo(1)} />

        <AiReview draft={draft} onApply={applyReview} />

        <DocPreview draft={draft} />

        <ExportPanel
          draft={draft}
          docId={id}
          ready={!Object.keys({ ...validateStep(draft, 1), ...validateStep(draft, 2) }).length}
          onExported={() => {
            const list = loadDocs();
            const i = list.findIndex((x) => x.id === id);
            if (i >= 0 && list[i].status !== "done") { list[i] = { ...list[i], status: "done", updatedAt: new Date().toISOString() }; saveDocs(list); }
          }}
        />
      </>
    );
  }

  return (
    <div className="flow" ref={topRef}>
      <div className="flow-head">
        <span className={`badge ${cert ? "badge-type-a" : "badge-type-b"}`}>{TYPE_LABEL[draft.type]}</span>
        {draft.purpose && <span className="flow-title">{draftTitle(draft)}</span>}
      </div>

      <ol className="stepper" aria-label={`전체 3화면 중 ${step + 1}번째`}>
        {STEPS.map((s, i) => (
          <li key={s} className={i < step ? "done" : i === step ? "current" : ""} aria-current={i === step ? "step" : undefined}>
            <button type="button" onClick={() => (i < step ? goTo(i) : undefined)} disabled={i >= step}>
              <span className="stepper-no">{i < step ? <Icon name="check" size={14} /> : i + 1}</span>
              <span className="stepper-label">{s}</span>
            </button>
          </li>
        ))}
      </ol>

      <h1 className="h1">{step === 0 ? "어떤 상황인가요?" : step === 1 ? "사건을 차근차근 적어 주세요" : "받는 사람을 적고 초안을 확인해요"}</h1>
      {step === 1 && <p className="lead" style={{ marginBottom: 16 }}>칸마다 예시를 참고해 아는 만큼만 적어 주세요. 법률 용어는 몰라도 괜찮아요.</p>}

      <form className="flow-body" onSubmit={(e) => { e.preventDefault(); if (step < 2) next(); else finish(); }} noValidate>
        {body}

        <div className="flow-actions">
          <div className="save-state" aria-live="polite">
            {saveFailed ? <span className="save-fail">저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.</span>
              : savedAt ? <>이 기기에 저장됨 · {timeLabel(savedAt)}</> : <>입력하면 이 기기에 자동 저장돼요</>}
          </div>
          <div className="flow-buttons">
            {step > 0 ? (
              <button type="button" className="btn btn-outline" onClick={() => goTo(step - 1)}>이전</button>
            ) : (
              <Link href="/write" className="btn btn-outline">처음으로</Link>
            )}
            <button type="submit" className="btn btn-primary">{step === 0 ? "다음" : step === 1 ? "다음: 받는 사람" : "작성 완료"}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
