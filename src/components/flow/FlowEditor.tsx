"use client";

import Link from "next/link";
import { use, useRef, useState } from "react";
import { browser } from "react-dom";
import Icon from "../Icon";
import { Field, SensitiveNote, TextArea, TextInput } from "./Fields";
import {
  Draft, Errors, PURPOSES, STEPS, draftTitle, emptyDraft, formatAmount, purposeLabel,
  readDoc, reviewDraft, saveDraft, sortedFacts, uid, validateStep,
} from "@/lib/draft";
import { TYPE_LABEL, formatDate } from "@/lib/storage";

const REPLY_METHODS = ["문자", "이메일", "우편", "전화"];

function timeLabel(iso: string) {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="sum-row"><dt>{k}</dt><dd>{v || <span className="muted">입력 안 함</span>}</dd></div>;
}

function Sec({ title, to, onEdit, children }: { title: string; to: number; onEdit: (n: number) => void; children: React.ReactNode }) {
  return (
    <section className="card sum-card">
      <div className="section-head" style={{ marginBottom: 4 }}>
        <h3 className="form-group-title" style={{ margin: 0 }}>{title}</h3>
        <button type="button" className="link-btn" onClick={() => onEdit(to)} aria-label={`${title} 수정`}>수정</button>
      </div>
      {children}
    </section>
  );
}

export default function FlowEditor({ id }: { id: string }) {
  use(browser("작성 중인 서류는 이 기기의 브라우저 저장소에만 있습니다."));

  const [initial] = useState(() => {
    const doc = readDoc(id);
    if (!doc) return null;
    return { ...emptyDraft(doc.type), ...(doc.data as Partial<Draft>) } as Draft;
  });
  const [draft, setDraft] = useState<Draft | null>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const ref = useRef<Draft | null>(initial);
  const topRef = useRef<HTMLDivElement>(null);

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
  const steps = STEPS[draft.type];
  const step = Math.min(draft.step, steps.length - 1);
  const last = steps.length - 1;

  const update = (fn: (d: Draft) => Draft) => {
    const next = fn(ref.current as Draft);
    ref.current = next;
    setDraft(next);
    const t = saveDraft(id, next);
    if (t) { setSavedAt(t); setSaveFailed(false); } else setSaveFailed(true);
    if (Object.keys(errors).length) setErrors(validateStep(next, next.step));
  };

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => update((d) => ({ ...d, [key]: value }));

  const goTo = (n: number) => {
    update((d) => ({ ...d, step: n }));
    setErrors({});
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const next = () => {
    const e = validateStep(draft, step);
    if (Object.keys(e).length) {
      setErrors(e);
      requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>(".has-error input, .has-error textarea, .has-error button, .has-error");
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        if (el && "focus" in el) el.focus({ preventScroll: true });
      });
      return;
    }
    goTo(step + 1);
  };

  /* ── 단계별 화면 ───────────────── */
  const body = (() => {
    switch (step) {
      case 0: {
        const list = PURPOSES[draft.type];
        return (
          <>
            <fieldset className={`field${errors.purpose ? " has-error" : ""}`}>
              <legend className="label">{cert ? "어떤 내용의 내용증명인가요?" : "어떤 민원인가요?"}<span className="req">필수</span></legend>
              <div className="radio-cards">
                {list.map((p) => (
                  <label key={p.key} className={`radio-card${draft.purpose === p.key ? " is-checked" : ""}`}>
                    <input type="radio" name="purpose" value={p.key} checked={draft.purpose === p.key} onChange={() => set("purpose", p.key)} />
                    <span>
                      <strong>{p.label}</strong>
                      <small>{p.desc}</small>
                    </span>
                  </label>
                ))}
              </div>
              {errors.purpose && <p className="error-text" role="alert"><Icon name="alert" size={16} /> {errors.purpose}</p>}
            </fieldset>
            {draft.purpose === "other" && (
              <Field id="purposeOther" label="내용을 한 줄로 적어 주세요" required error={errors.purposeOther}>
                <TextInput id="purposeOther" value={draft.purposeOther} onChange={(v) => set("purposeOther", v)} placeholder={cert ? "예: 공사 소음 관련 사실 통지" : "예: 버스정류장 안내판 정보 수정 요청"} error={errors.purposeOther} />
              </Field>
            )}
          </>
        );
      }
      case 1: {
        const items: { key: keyof Draft["ack"]; title: string; desc: string }[] = [
          { key: "scope", title: "서비스의 범위를 확인하고 싶어요", desc: "이 도구는 적어 주신 사실을 문서 초안으로 정리합니다. 권리·위법성·승소 가능성·법적 기한을 판단하지 않으며, 법률 상담이 필요하면 대한법률구조공단(국번 없이 132) 등 전문 상담을 이용할 수 있어요." },
          { key: "privacy", title: "개인정보 입력 주의사항을 확인하고 싶어요", desc: "주민등록번호·계좌 비밀번호·인증번호 등 문서에 필요하지 않은 민감정보는 입력하지 마세요. 작성 내용은 현재 안내된 저장 정책에 따라 이 기기에 저장됩니다." },
          { key: "review", title: "초안 검토 안내를 확인하고 싶어요", desc: "초안은 사실과 다를 수 있으므로 직접 검토·수정해 주세요. 상대방에게 보내거나 기관에 접수하는 일도 이용자가 직접 진행합니다." },
        ];
        return (
          <fieldset className="field">
            <legend className="label">작성 전 안내사항</legend>
            <p className="hint">각 안내를 확인할지는 직접 선택할 수 있습니다. 체크하지 않은 항목이 있어도 다음 단계로 이동할 수 있으며, 체크는 동의나 법적 책임의 수락을 의미하지 않습니다.</p>
            <div className="ack-list">
              {items.map((it) => (
                <label key={it.key} className={`ack-item${draft.ack[it.key] ? " is-checked" : ""}`}>
                  <input type="checkbox" checked={draft.ack[it.key]} onChange={(e) => set("ack", { ...draft.ack, [it.key]: e.target.checked })} />
                  <span><strong>{it.title}</strong><small>{it.desc}</small></span>
                </label>
              ))}
            </div>
            <p className="hint">선택한 항목은 표시용으로 저장됩니다. 선택 여부와 관계없이 다음 단계로 진행할 수 있습니다.</p>
          </fieldset>
        );
      }
      case 2:
        return (
          <>
            <section className="form-group">
              <h3 className="form-group-title">{cert ? "보내는 사람 (본인)" : "신청인 (본인)"}</h3>
              <Field id="sender.name" label="이름" required error={errors["sender.name"]}>
                <TextInput id="sender.name" value={draft.sender.name} onChange={(v) => set("sender", { ...draft.sender, name: v })} autoComplete="name" placeholder="홍길동" error={errors["sender.name"]} />
              </Field>
              <Field id="sender.address" label="주소" required={cert} hint={cert ? "내용증명에는 보내는 사람 주소가 들어가요." : undefined} error={errors["sender.address"]}>
                <TextInput id="sender.address" value={draft.sender.address} onChange={(v) => set("sender", { ...draft.sender, address: v })} autoComplete="street-address" placeholder="예: 서울시 ○○구 ○○로 12, 101동 1001호" error={errors["sender.address"]} />
              </Field>
              <Field id="sender.phone" label="연락처" required={!cert} hint={cert ? "상대방이 연락할 수 있도록 넣고 싶을 때만 적어 주세요." : "기관이 처리 결과를 알려 줄 연락처예요."} error={errors["sender.phone"]}>
                <TextInput id="sender.phone" type="tel" inputMode="tel" value={draft.sender.phone} onChange={(v) => set("sender", { ...draft.sender, phone: v })} autoComplete="tel" placeholder="010-0000-0000" error={errors["sender.phone"]} />
              </Field>
            </section>
            {cert ? (
              <section className="form-group">
                <h3 className="form-group-title">받는 사람 (상대방)</h3>
                <Field id="receiver.name" label="이름 또는 상호" required error={errors["receiver.name"]}>
                  <TextInput id="receiver.name" value={draft.receiver.name} onChange={(v) => set("receiver", { ...draft.receiver, name: v })} placeholder="예: 김○○ / ○○부동산" error={errors["receiver.name"]} />
                </Field>
                <Field id="receiver.address" label="주소" required error={errors["receiver.address"]}>
                  <TextInput id="receiver.address" value={draft.receiver.address} onChange={(v) => set("receiver", { ...draft.receiver, address: v })} placeholder="상대방이 실제로 받을 수 있는 주소" error={errors["receiver.address"]} />
                </Field>
              </section>
            ) : (
              <section className="form-group">
                <h3 className="form-group-title">대상 기관</h3>
                <Field id="agency.name" label="기관 이름" hint="모르면 비워 두세요. 접수할 곳은 기관 누리집·국민신문고에서 직접 확인해요.">
                  <TextInput id="agency.name" value={draft.agency.name} onChange={(v) => set("agency", { ...draft.agency, name: v })} placeholder="예: ○○구청" hint="x" />
                </Field>
                <Field id="agency.dept" label="담당 부서">
                  <TextInput id="agency.dept" value={draft.agency.dept} onChange={(v) => set("agency", { ...draft.agency, dept: v })} placeholder="예: 교통행정과" />
                </Field>
              </section>
            )}
            <SensitiveNote value={`${draft.sender.name} ${draft.sender.address} ${draft.receiver.name} ${draft.receiver.address}`} />
          </>
        );
      case 3: {
        const timeline = sortedFacts(draft.facts);
        const setFact = (fid: string, patch: Partial<Draft["facts"][number]>) =>
          set("facts", draft.facts.map((f) => (f.id === fid ? { ...f, ...patch } : f)));
        return (
          <>
            {!cert && (
              <Field id="place" label="일이 생긴 장소" required hint="주소나 눈에 띄는 건물 이름처럼, 기관이 찾을 수 있게 적어 주세요." error={errors.place}>
                <TextInput id="place" value={draft.place} onChange={(v) => set("place", v)} placeholder="예: ○○동 ○○초등학교 정문 앞 횡단보도" error={errors.place} hint="x" />
              </Field>
            )}
            <div className={`field${errors.facts ? " has-error" : ""}`}>
              <p className="label" style={{ marginBottom: 4 }}>일어난 일<span className="req">필수</span></p>
              <p className="hint">한 칸에 한 가지 일만, 있었던 그대로 적어 주세요. 추측이나 감정 표현은 빼는 게 좋아요.</p>
              <ol className="fact-list">
                {draft.facts.map((f, i) => (
                  <li key={f.id} className={`fact-item${errors[`fact.${f.id}`] ? " has-error" : ""}`}>
                    <div className="fact-head">
                      <span className="fact-no">{i + 1}</span>
                      <label className="sr-only" htmlFor={`fd-${f.id}`}>{i + 1}번 날짜</label>
                      <input id={`fd-${f.id}`} type="date" className="input input-date" value={f.dateUnknown ? "" : f.date} disabled={f.dateUnknown} onChange={(e) => setFact(f.id, { date: e.target.value })} />
                      <label className="mini-check">
                        <input type="checkbox" checked={f.dateUnknown} onChange={(e) => setFact(f.id, { dateUnknown: e.target.checked, date: e.target.checked ? "" : f.date })} />
                        날짜 모름
                      </label>
                      {draft.facts.length > 1 && (
                        <button type="button" className="icon-btn icon-btn-muted" aria-label={`${i + 1}번 일 지우기`} onClick={() => set("facts", draft.facts.filter((x) => x.id !== f.id))}>
                          <Icon name="x" size={18} />
                        </button>
                      )}
                    </div>
                    <label className="sr-only" htmlFor={`ft-${f.id}`}>{i + 1}번 내용</label>
                    <textarea id={`ft-${f.id}`} className="input textarea" rows={3} value={f.text} onChange={(e) => setFact(f.id, { text: e.target.value })}
                      placeholder={i === 0 ? (cert ? "예: 임대차 계약이 끝나 집을 비우고 열쇠를 돌려드렸습니다." : "예: 밤 11시 이후 공사 장비 소리가 계속 났습니다.") : "다음에 일어난 일"} />
                    {errors[`fact.${f.id}`] && <p className="error-text" role="alert"><Icon name="alert" size={16} /> {errors[`fact.${f.id}`]}</p>}
                    <SensitiveNote value={f.text} />
                  </li>
                ))}
              </ol>
              {errors.facts && <p className="error-text" role="alert"><Icon name="alert" size={16} /> {errors.facts}</p>}
              <button type="button" className="btn btn-outline btn-block" onClick={() => set("facts", [...draft.facts, { id: uid(), date: "", dateUnknown: false, text: "" }])}>
                <Icon name="plus" size={18} /> 일어난 일 추가
              </button>
            </div>
            {timeline.length > 0 && (
              <section className="card timeline-card" aria-labelledby="tl">
                <h3 id="tl" className="form-group-title">날짜순으로 보기</h3>
                <ol className="timeline">
                  {timeline.map((f) => (
                    <li key={f.id}>
                      <span className={`tl-date${!f.date || f.dateUnknown ? " unknown" : ""}`}>{f.date && !f.dateUnknown ? formatDate(f.date) : "날짜 미상"}</span>
                      <span className="tl-text">{f.text}</span>
                    </li>
                  ))}
                </ol>
                <p className="hint" style={{ margin: 0 }}>날짜를 모르는 일은 추측해서 채우지 않고 &lsquo;날짜 미상&rsquo;으로 둬요.</p>
              </section>
            )}
          </>
        );
      }
      case 4:
        return (
          <>
            <Field id="request.text" label={cert ? "상대방에게 요청할 내용" : "기관에 바라는 조치"} required
              hint={cert ? "무엇을 해 주길 바라는지 구체적으로 적어 주세요." : "어떻게 처리되길 바라는지 적어 주세요."} error={errors["request.text"]}>
              <TextArea id="request.text" value={draft.request.text} onChange={(v) => set("request", { ...draft.request, text: v })} rows={5}
                placeholder={cert ? "예: 임대차보증금을 아래 계좌로 돌려주시기 바랍니다. (계좌번호는 초안 편집 때 직접 넣는 것을 권해요)" : "예: 야간 공사 시간을 지켜 줄 것을 시공사에 안내해 주시기 바랍니다."} error={errors["request.text"]} hint="x" />
              <SensitiveNote value={draft.request.text} />
            </Field>
            {cert && (
              <Field id="request.amount" label="요청 금액" hint="계약서·영수증 등에 적힌 금액을 그대로 적어 주세요. 이자·손해액은 계산하지 않아요." error={errors["request.amount"]}>
                <div className="input-suffix">
                  <TextInput id="request.amount" inputMode="numeric" value={draft.request.amount} onChange={(v) => set("request", { ...draft.request, amount: v.replace(/[,\s원]/g, "") })} placeholder="예: 10000000" error={errors["request.amount"]} hint="x" />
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
            <Field id="request.replyBy" label="회신 희망일" hint="법적 기한이 아니라 내가 바라는 날짜예요. 정한 날짜가 없으면 비워 두세요.">
              <input id="request.replyBy" type="date" className="input input-date" value={draft.request.replyBy} onChange={(e) => set("request", { ...draft.request, replyBy: e.target.value })} />
            </Field>
          </>
        );
      case 5:
        return (
          <>
            <div className="notice">
              <Icon name="info" />
              <div>
                <strong>자료 목록만 적어요</strong>
                <p>원본 파일은 올리지 않아요. 문서 끝에 &lsquo;첨부 자료&rsquo; 목록으로 들어가고, 실제 자료는 보낼 때 직접 챙겨 주세요.</p>
              </div>
            </div>
            <ul className="att-list">
              {draft.attachments.map((a, i) => (
                <li key={a.id} className={`att-item${errors[`att.${a.id}`] ? " has-error" : ""}`}>
                  <div className="att-row">
                    <label className="sr-only" htmlFor={`an-${a.id}`}>{i + 1}번 자료 이름</label>
                    <input id={`an-${a.id}`} className="input" value={a.name} placeholder="예: 임대차계약서 사본" onChange={(e) => set("attachments", draft.attachments.map((x) => (x.id === a.id ? { ...x, name: e.target.value } : x)))} />
                    <button type="button" className="icon-btn icon-btn-muted" aria-label={`${i + 1}번 자료 지우기`} onClick={() => set("attachments", draft.attachments.filter((x) => x.id !== a.id))}>
                      <Icon name="x" size={18} />
                    </button>
                  </div>
                  <div className="att-row">
                    <label className="sr-only" htmlFor={`ad-${a.id}`}>{i + 1}번 자료 날짜</label>
                    <input id={`ad-${a.id}`} type="date" className="input input-date" value={a.date} onChange={(e) => set("attachments", draft.attachments.map((x) => (x.id === a.id ? { ...x, date: e.target.value } : x)))} />
                    <div className="seg seg-sm" role="radiogroup" aria-label={`${i + 1}번 자료 보유 여부`}>
                      {[true, false].map((v) => (
                        <label key={String(v)} className={`seg-item${a.have === v ? " is-checked" : ""}`}>
                          <input type="radio" name={`have-${a.id}`} checked={a.have === v} onChange={() => set("attachments", draft.attachments.map((x) => (x.id === a.id ? { ...x, have: v } : x)))} />
                          {v ? "가지고 있음" : "아직 없음"}
                        </label>
                      ))}
                    </div>
                  </div>
                  {errors[`att.${a.id}`] && <p className="error-text" role="alert"><Icon name="alert" size={16} /> {errors[`att.${a.id}`]}</p>}
                </li>
              ))}
            </ul>
            {draft.attachments.length === 0 && <p className="hint">첨부할 자료가 없으면 그냥 다음으로 넘어가도 돼요.</p>}
            <button type="button" className="btn btn-outline btn-block" onClick={() => set("attachments", [...draft.attachments, { id: uid(), name: "", date: "", have: true }])}>
              <Icon name="plus" size={18} /> 자료 추가
            </button>
          </>
        );
      default: {
        const timeline = sortedFacts(draft.facts);
        const findings = reviewDraft(draft);
        return (
          <>
            <section className="card" aria-labelledby="precheck-title">
              <div className="section-head" style={{ marginBottom: 8 }}>
                <h2 id="precheck-title" className="form-group-title" style={{ margin: 0 }}>작성 내용 사전 확인</h2>
                <span className={`badge ${findings.length ? "badge-review" : "badge-done"}`}>{findings.length ? `${findings.length}건 확인 항목` : "기본 확인 완료"}</span>
              </div>
              <p className="hint">입력한 내용에서 누락이나 날짜·자료 관련 확인 사항을 찾습니다. 자동 점검은 법률 판단이나 사실 진위 확인이 아니며, 아래 항목은 직접 검토할 수 있습니다.</p>
              {findings.length ? (
                <ul className="list">
                  {findings.map((finding) => (
                    <li key={finding.key} className="list-item" style={{ alignItems: "flex-start" }}>
                      <span className={`badge ${finding.level === "required" ? "badge-review" : "badge-type-b"}`}>{finding.level === "required" ? "누락" : "확인"}</span>
                      <div className="list-item-body">
                        <div className="list-item-title">{finding.title}</div>
                        <p className="list-item-meta">{finding.message}</p>
                        <button type="button" className="link-btn" onClick={() => goTo(finding.step)}>해당 항목 수정</button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="card-desc">현재 입력에서 기본 누락이나 날짜·자료 확인 항목을 찾지 못했습니다. 내용의 정확성은 직접 확인해 주세요.</p>
              )}
              <p className="hint" style={{ marginTop: 10 }}>확인 항목이 있어도 이 화면에서 입력 내용을 살펴보고 다음 단계로 이동할 수 있습니다. 자동으로 내용을 수정하지 않습니다.</p>
            </section>
            <Sec onEdit={goTo} title={steps[0]} to={0}><dl className="sum"><Row k={cert ? "목적" : "유형"} v={purposeLabel(draft)} /></dl></Sec>
            <Sec onEdit={goTo} title={steps[2]} to={2}>
              <dl className="sum">
                <Row k={cert ? "보내는 사람" : "신청인"} v={draft.sender.name} />
                <Row k="주소" v={draft.sender.address} />
                <Row k="연락처" v={draft.sender.phone} />
                {cert ? (<><Row k="받는 사람" v={draft.receiver.name} /><Row k="받는 주소" v={draft.receiver.address} /></>)
                  : (<><Row k="대상 기관" v={draft.agency.name} /><Row k="담당 부서" v={draft.agency.dept} /></>)}
              </dl>
            </Sec>
            <Sec onEdit={goTo} title={steps[3]} to={3}>
              {!cert && <dl className="sum"><Row k="장소" v={draft.place} /></dl>}
              <ol className="timeline">
                {timeline.map((f) => (
                  <li key={f.id}>
                    <span className={`tl-date${!f.date || f.dateUnknown ? " unknown" : ""}`}>{f.date && !f.dateUnknown ? formatDate(f.date) : "날짜 미상"}</span>
                    <span className="tl-text">{f.text}</span>
                  </li>
                ))}
              </ol>
            </Sec>
            <Sec onEdit={goTo} title={steps[4]} to={4}>
              <dl className="sum">
                <Row k="요청" v={draft.request.text} />
                {cert && <Row k="금액" v={formatAmount(draft.request.amount)} />}
                {!cert && <Row k="회신 방법" v={draft.request.replyMethod} />}
                <Row k="회신 희망일" v={draft.request.replyBy ? formatDate(draft.request.replyBy) : ""} />
              </dl>
            </Sec>
            <Sec onEdit={goTo} title={steps[5]} to={5}>
              {draft.attachments.length ? (
                <ul className="list">
                  {draft.attachments.map((a) => (
                    <li key={a.id} className="list-item" style={{ minHeight: 44 }}>
                      <div className="list-item-body">
                        <div className="list-item-title">{a.name}</div>
                        <div className="list-item-meta">{a.date ? formatDate(a.date) : "날짜 없음"}</div>
                      </div>
                      <span className={`badge ${a.have ? "badge-done" : "badge-review"}`}>{a.have ? "가지고 있음" : "아직 없음"}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="card-desc">첨부 자료 없음</p>}
            </Sec>
            <div className="notice notice-warn" style={{ marginTop: 16 }}>
              <Icon name="alert" />
              <div>
                <strong>다음 개발 단계에서 이어져요</strong>
                <p>빠진 칸·날짜/금액 확인·거친 표현 점검(3단계)과 초안 만들기(4단계)가 여기에 연결됩니다. 지금까지 입력한 내용은 저장돼 있어요.</p>
              </div>
            </div>
          </>
        );
      }
    }
  })();

  return (
    <div className="flow" ref={topRef}>
      <div className="flow-head">
        <span className={`badge ${cert ? "badge-type-a" : "badge-type-b"}`}>{TYPE_LABEL[draft.type]}</span>
        {draft.purpose && <span className="flow-title">{draftTitle(draft)}</span>}
      </div>

      <div className="progress" aria-label={`전체 ${steps.length}단계 중 ${step + 1}단계`}>
        <div className="progress-bar"><span style={{ width: `${((step + 1) / steps.length) * 100}%` }} /></div>
        <ol className="progress-steps">
          {steps.map((s, i) => (
            <li key={s} className={i < step ? "done" : i === step ? "current" : ""} aria-current={i === step ? "step" : undefined}>
              <span className="sr-only">{i < step ? "완료: " : i === step ? "현재: " : ""}</span>{s}
            </li>
          ))}
        </ol>
      </div>

      <p className="step-count">{step + 1} / {steps.length}</p>
      <h1 className="h1">{steps[step]}</h1>

      <form className="flow-body" onSubmit={(e) => { e.preventDefault(); if (step < last) next(); }} noValidate>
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
              <Link href="/write" className="btn btn-outline">유형 다시 고르기</Link>
            )}
            {step < last ? (
              <button type="submit" className="btn btn-primary">{step === last - 1 ? "입력 확인" : "다음"}</button>
            ) : (
              <Link href="/documents" className="btn btn-primary">내 문서로</Link>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
