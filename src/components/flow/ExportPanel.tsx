"use client";

import { useState } from "react";
import Icon from "../Icon";
import { Draft, docTitle } from "@/lib/draft";
import { composeDocument, DocBlock } from "@/lib/compose";

function fileBase(d: Draft) {
  const t = new Date();
  const ymd = `${t.getFullYear()}${String(t.getMonth() + 1).padStart(2, "0")}${String(t.getDate()).padStart(2, "0")}`;
  return `${docTitle(d).replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "또박서류"}_${ymd}`;
}

function Paper({ blocks }: { blocks: DocBlock[] }) {
  return (
    <article className="paper print-paper">
      {blocks.map((b, i) => {
        if (b.kind === "title") return <h4 key={i} className="paper-title">{b.text}</h4>;
        if (b.kind === "gap") return <div key={i} className="paper-gap" />;
        if (b.kind === "meta") return <p key={i} className="paper-meta"><span>{b.label}</span>{b.text}</p>;
        if (b.kind === "heading") return <p key={i} className="paper-heading">{b.text}</p>;
        if (b.kind === "item") return <p key={i} className="paper-item"><span>{b.label}</span>{b.text}</p>;
        if (b.kind === "sign") return <p key={i} className="paper-sign">{b.text}</p>;
        return <p key={i} className="paper-para">{b.text}</p>;
      })}
    </article>
  );
}

export default function ExportPanel({ draft, ready, onExported }: { draft: Draft; ready: boolean; onExported?: () => void }) {
  const [busy, setBusy] = useState<"" | "pdf3" | "pdf1">("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const cert = draft.type === "certified";
  const copies = cert ? 3 : 1;

  const pdf = async (n: number) => {
    setBusy(n === 1 ? "pdf1" : "pdf3"); setErr(""); setMsg("");
    try {
      const { buildPdf, downloadBytes } = await import("@/lib/pdf");
      const bytes = await buildPdf(composeDocument(draft), n, docTitle(draft));
      downloadBytes(bytes, `${fileBase(draft)}${n > 1 ? `_${n}부` : ""}.pdf`);
      setMsg(n > 1 ? `PDF ${n}부를 한 파일로 내려받았어요. 같은 내용이 ${n}번 이어져 있어요.` : "PDF 1부를 내려받았어요.");
      onExported?.();
    } catch {
      setErr("PDF를 만들지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.");
    } finally {
      setBusy("");
    }
  };

  const print = () => {
    setErr(""); setMsg("");
    document.body.classList.add("printing");
    const done = () => { document.body.classList.remove("printing"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    setTimeout(() => { window.print(); setTimeout(done, 1500); }, 50);
    onExported?.();
  };

  const blocks = composeDocument(draft);

  return (
    <section className="export" aria-labelledby="exp">
      <h3 id="exp" className="form-group-title">내보내기</h3>
      {!ready && (
        <p className="error-text" role="alert" style={{ marginTop: 0, marginBottom: 8 }}>
          <Icon name="alert" size={16} /> 비어 있는 필수 항목이 있어요. 위 &lsquo;보내기 전 점검&rsquo;을 먼저 채워 주세요.
        </p>
      )}
      <div className="export-grid">
        {cert && (
          <button type="button" className="btn btn-primary" onClick={() => pdf(3)} disabled={!ready || !!busy}>
            <Icon name="doc" size={18} /> {busy === "pdf3" ? "PDF 만드는 중…" : "PDF 3부 내려받기"}
          </button>
        )}
        <button type="button" className={`btn ${cert ? "btn-outline" : "btn-primary"}`} onClick={() => pdf(1)} disabled={!ready || !!busy}>
          <Icon name="doc" size={18} /> {busy === "pdf1" ? "PDF 만드는 중…" : "PDF 1부 내려받기"}
        </button>
        <button type="button" className="btn btn-outline" onClick={print} disabled={!ready}>
          <Icon name="letter" size={18} /> {cert ? "3부 인쇄하기" : "인쇄하기"}
        </button>
      </div>
      {msg && <p className="tone-ok" role="status"><Icon name="check" size={16} /> {msg}</p>}
      {err && <p className="error-text" role="alert"><Icon name="alert" size={16} /> {err}</p>}
      <div className="export-guide">
        {cert ? (
          <>
            <p><b>보내는 방법</b> (직접 진행)</p>
            <ol>
              <li>같은 문서 3부를 준비해요. (본인 보관 · 상대방 발송 · 우체국 보관)</li>
              <li>보내는 사람 이름 옆에 서명하거나 도장을 찍어요.</li>
              <li>우체국 창구에 &ldquo;내용증명으로 보내 주세요&rdquo;라고 하거나, <a href="https://www.epost.go.kr/" target="_blank" rel="noopener noreferrer">인터넷우체국</a>에서 PDF를 올려 접수해요.</li>
            </ol>
            <p className="hint" style={{ margin: 0 }}>수수료·접수 방법은 우체국 최신 안내를 확인해 주세요. 또박서류는 발송을 대신하지 않아요.</p>
          </>
        ) : (
          <>
            <p><b>접수하는 방법</b> (직접 진행)</p>
            <ol>
              <li>기관 누리집이나 <a href="https://www.epeople.go.kr/" target="_blank" rel="noopener noreferrer">국민신문고</a>의 민원 신청 화면을 열어요.</li>
              <li>&lsquo;글 복사&rsquo;로 복사한 내용을 붙여 넣거나, PDF를 첨부해요.</li>
            </ol>
            <p className="hint" style={{ margin: 0 }}>또박서류는 접수를 대신하지 않아요.</p>
          </>
        )}
      </div>

      {/* 인쇄 전용 — 화면에는 보이지 않음 */}
      <div className="print-only" aria-hidden>
        {Array.from({ length: copies }).map((_, i) => <Paper key={i} blocks={blocks} />)}
      </div>
    </section>
  );
}
