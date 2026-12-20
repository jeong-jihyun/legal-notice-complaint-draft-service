"use client";

import Link from "next/link";
import { use, useState } from "react";
import { browser } from "react-dom";
import Icon from "../Icon";
import { CaseInfo, StoredDoc, TYPE_LABEL, dday, emptyCase, loadDocs, progressLabel, updateDoc } from "@/lib/storage";
import { Draft, uid } from "@/lib/draft";
import { dotDate } from "@/lib/compose";

const METHODS: Record<string, string[]> = {
  certified: ["우체국 창구", "인터넷우체국", "기타"],
  civil: ["국민신문고", "기관 누리집", "방문 접수", "우편", "기타"],
};

function todayIso() {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

export default function CaseView({ id }: { id: string }) {
  use(browser("사건 기록은 이 기기의 브라우저 저장소에만 있습니다."));
  const [doc, setDoc] = useState<StoredDoc | null>(() => loadDocs().find((d) => d.id === id) || null);
  const [c, setC] = useState<CaseInfo>(() => ({ ...emptyCase(), ...(loadDocs().find((d) => d.id === id)?.caseInfo || {}) }));
  const [logText, setLogText] = useState("");
  const [logDate, setLogDate] = useState(todayIso());
  const [saved, setSaved] = useState("");

  if (!doc) {
    return (
      <div className="card empty">
        <p className="card-title" style={{ whiteSpace: "normal" }}>이 기기에서 문서를 찾을 수 없어요</p>
        <Link href="/documents" className="btn btn-primary">내 문서로</Link>
      </div>
    );
  }

  const cert = doc.type === "certified";
  const draft = (doc.data || {}) as Partial<Draft>;
  const replyBy = draft.request?.replyBy || "";
  const n = dday(replyBy);
  const p = progressLabel({ ...doc, caseInfo: c });

  const save = (next: CaseInfo, note = "저장했어요") => {
    setC(next);
    updateDoc(id, { caseInfo: next });
    setDoc((d) => (d ? { ...d, caseInfo: next } : d));
    setSaved(note);
    setTimeout(() => setSaved(""), 1800);
  };
  const set = <K extends keyof CaseInfo>(k: K, v: CaseInfo[K]) => save({ ...c, [k]: v });

  const steps = [
    { label: "작성 완료", date: doc.status !== "draft" ? "완료" : "", done: doc.status !== "draft" },
    { label: cert ? "발송" : "접수", date: c.sentAt ? dotDate(c.sentAt) : "", done: !!c.sentAt },
    { label: cert ? "도달" : "처리 중", date: c.deliveredAt ? dotDate(c.deliveredAt) : "", done: !!c.deliveredAt },
    { label: "회신", date: c.reply === "replied" ? dotDate(c.replyAt) || "받음" : c.reply === "none" ? "없음" : "", done: c.reply === "replied" },
  ];

  return (
    <div className="case">
      <div className="flow-head">
        <span className={`badge ${cert ? "badge-type-a" : "badge-type-b"}`}>{TYPE_LABEL[doc.type]}</span>
        <span className={`badge badge-${p.tone === "replied" ? "done" : p.tone}`}>{p.label}</span>
      </div>
      <h1 className="h1">{doc.title}</h1>
      <p className="lead" style={{ marginBottom: 16 }}>보낸 뒤의 진행 상황을 한곳에 기록해 두세요. 기록은 이 기기에만 저장돼요.</p>

      <section className="case-dday" aria-label="회신 기한">
        {replyBy ? (
          <>
            <div>
              <p className="case-dday-label">회신 희망일</p>
              <p className="case-dday-date">{dotDate(replyBy)}</p>
            </div>
            <p className={`case-dday-n${n !== null && n < 0 ? " over" : ""}`}>
              {c.reply === "replied" ? "회신 완료" : n === null ? "" : n > 0 ? `D-${n}` : n === 0 ? "D-day" : `D+${-n}`}
            </p>
          </>
        ) : (
          <p className="hint" style={{ margin: 0 }}>문서에 회신 희망일을 적지 않았어요. 필요하면 <Link href={`/write/flow?id=${id}`}>문서에서</Link> 넣을 수 있어요.</p>
        )}
      </section>
      {n !== null && n < 0 && c.reply !== "replied" && (
        <div className="notice notice-warn" style={{ marginTop: 8 }}>
          <Icon name="alert" />
          <div>
            <strong>회신 희망일이 지났어요</strong>
            <p>다음에 무엇을 할지는 상황마다 달라요. 무료 법률상담(대한법률구조공단 132)에서 먼저 확인해 보세요. 또박서류는 법적 절차를 판단하지 않아요.</p>
          </div>
        </div>
      )}

      <ol className="case-steps" aria-label="진행 단계">
        {steps.map((s, i) => (
          <li key={s.label} className={s.done ? "done" : ""}>
            <span className="case-step-dot">{s.done ? <Icon name="check" size={14} /> : i + 1}</span>
            <span className="case-step-label">{s.label}</span>
            <span className="case-step-date">{s.date || "—"}</span>
          </li>
        ))}
      </ol>

      <section className="form-group">
        <h3 className="form-group-title">{cert ? "발송 기록" : "접수 기록"}</h3>
        <div className="field">
          <label className="label" htmlFor="sentAt">{cert ? "발송일" : "접수일"}<span className="opt">선택</span></label>
          <div className="date-row">
            <input id="sentAt" type="date" className="input input-date" value={c.sentAt} onChange={(e) => set("sentAt", e.target.value)} />
            {!c.sentAt && <button type="button" className="btn btn-outline btn-sm" onClick={() => set("sentAt", todayIso())}>오늘 보냈어요</button>}
          </div>
        </div>
        <fieldset className="field">
          <legend className="label">{cert ? "보낸 방법" : "접수한 곳"}<span className="opt">선택</span></legend>
          <div className="seg">
            {METHODS[doc.type].map((m) => (
              <label key={m} className={`seg-item${c.method === m ? " is-checked" : ""}`}>
                <input type="radio" name="method" checked={c.method === m} onChange={() => set("method", m)} />{m}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">
          <label className="label" htmlFor="trackingNo">{cert ? "등기번호" : "접수번호"}<span className="opt">선택</span></label>
          <p className="hint">{cert ? "우체국 영수증에 있는 13자리 번호예요. 인터넷우체국 '배달 조회'에서 도달 여부를 확인할 수 있어요." : "기관에서 받은 접수(신청) 번호예요."}</p>
          <input id="trackingNo" className="input" inputMode={cert ? "numeric" : "text"} value={c.trackingNo} placeholder={cert ? "예: 1234567890123" : "예: 2AA-2612-0000000"}
            onChange={(e) => setC({ ...c, trackingNo: e.target.value })} onBlur={() => save(c)} />
          {cert && c.trackingNo && (
            <p className="hint" style={{ marginTop: 6 }}><a href="https://www.epost.go.kr/" target="_blank" rel="noopener noreferrer">인터넷우체국 열기</a>에서 배달 조회를 이용해 주세요.</p>
          )}
        </div>
        <div className="field" style={{ marginBottom: 0 }}>
          <label className="label" htmlFor="deliveredAt">{cert ? "도달일" : "처리 시작일"}<span className="opt">선택</span></label>
          <input id="deliveredAt" type="date" className="input input-date" value={c.deliveredAt} onChange={(e) => set("deliveredAt", e.target.value)} />
        </div>
      </section>

      <section className="form-group">
        <h3 className="form-group-title">회신</h3>
        <div className="seg" style={{ marginBottom: 12 }}>
          {([["waiting", "기다리는 중"], ["replied", "회신 받음"], ["none", "회신 없음"]] as const).map(([k, l]) => (
            <label key={k} className={`seg-item${c.reply === k ? " is-checked" : ""}`}>
              <input type="radio" name="reply" checked={c.reply === k} onChange={() => save({ ...c, reply: k, replyAt: k === "replied" && !c.replyAt ? todayIso() : c.replyAt })} />{l}
            </label>
          ))}
        </div>
        {c.reply === "replied" && (
          <>
            <div className="field">
              <label className="label" htmlFor="replyAt">회신 받은 날<span className="opt">선택</span></label>
              <input id="replyAt" type="date" className="input input-date" value={c.replyAt} onChange={(e) => set("replyAt", e.target.value)} />
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label className="label" htmlFor="replyNote">회신 내용 메모<span className="opt">선택</span></label>
              <textarea id="replyNote" className="input textarea" rows={3} value={c.replyNote} placeholder="예: 12월 28일까지 보증금을 보내겠다는 답을 받았습니다."
                onChange={(e) => setC({ ...c, replyNote: e.target.value })} onBlur={() => save(c)} />
            </div>
          </>
        )}
      </section>

      <section className="form-group">
        <h3 className="form-group-title">사건 메모</h3>
        <p className="hint">통화·만남·추가 요청처럼 있었던 일을 날짜별로 남겨 두면 나중에 경위를 정리하기 쉬워요.</p>
        <div className="att-row">
          <label className="sr-only" htmlFor="logDate">메모 날짜</label>
          <input id="logDate" type="date" className="input input-date" value={logDate} onChange={(e) => setLogDate(e.target.value)} />
        </div>
        <div className="att-row" style={{ marginTop: 8 }}>
          <label className="sr-only" htmlFor="logText">메모 내용</label>
          <input id="logText" className="input" value={logText} placeholder="예: 집주인과 통화, 다음 주 반환 약속" onChange={(e) => setLogText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && logText.trim()) { e.preventDefault(); save({ ...c, logs: [{ id: uid(), date: logDate, text: logText.trim() }, ...c.logs] }, "메모를 남겼어요"); setLogText(""); } }} />
          <button type="button" className="btn btn-primary" disabled={!logText.trim()} onClick={() => { save({ ...c, logs: [{ id: uid(), date: logDate, text: logText.trim() }, ...c.logs] }, "메모를 남겼어요"); setLogText(""); }}>남기기</button>
        </div>
        {c.logs.length > 0 && (
          <ol className="timeline" style={{ marginTop: 12 }}>
            {[...c.logs].sort((a, b) => b.date.localeCompare(a.date)).map((l) => (
              <li key={l.id}>
                <span className="tl-date">{dotDate(l.date)}</span>
                <span className="tl-text">{l.text}
                  <button type="button" className="link-btn" style={{ minHeight: 0, fontSize: 12, marginLeft: 6 }} aria-label="메모 지우기"
                    onClick={() => { if (window.confirm("이 메모를 지울까요?")) save({ ...c, logs: c.logs.filter((x) => x.id !== l.id) }, "지웠어요"); }}>지우기</button>
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {saved && <p className="tone-ok case-saved" role="status"><Icon name="check" size={16} /> {saved}</p>}

      <div className="case-actions">
        <Link href={`/write/flow?id=${id}`} className="btn btn-outline">문서 열기·고치기</Link>
        <Link href="/documents" className="btn btn-primary">내 문서로</Link>
      </div>
    </div>
  );
}
