"use client";

import { useState } from "react";
import Icon from "../Icon";
import { Draft } from "@/lib/draft";
import { composeDocument, documentToText } from "@/lib/compose";

export default function DocPreview({ draft }: { draft: Draft }) {
  const blocks = composeDocument(draft);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(documentToText(blocks));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="preview" aria-labelledby="pv">
      <div className="section-head">
        <h3 id="pv" className="form-group-title" style={{ margin: 0 }}>초안 미리보기</h3>
        <button type="button" className="btn btn-outline btn-sm" onClick={copy}>
          <Icon name={copied ? "check" : "doc"} size={16} /> {copied ? "복사했어요" : "글 복사"}
        </button>
      </div>
      <article className="paper">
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
      <p className="hint" style={{ marginTop: 8 }}>
        적어 주신 문장을 그대로 서식에 맞춰 넣었어요. 문장 다듬기·PDF 3부 내려받기는 다음 단계에서 열려요.
      </p>
    </section>
  );
}
