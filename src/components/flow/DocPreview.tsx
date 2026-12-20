"use client";

import { useState } from "react";
import Icon from "../Icon";
import { Draft } from "@/lib/draft";
import { composeDocument, documentToText } from "@/lib/compose";
import PaperView from "./PaperView";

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
      <PaperView blocks={blocks} />
      <p className="hint" style={{ marginTop: 8 }}>
        적어 주신 문장을 그대로 서식에 맞춰 넣었어요. 고칠 곳은 ‘사건 적기’나 위의 ‘AI로 완성도 높이기’에서 바꿀 수 있어요.
      </p>
    </section>
  );
}
