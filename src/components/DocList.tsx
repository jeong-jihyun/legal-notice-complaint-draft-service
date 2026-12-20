"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import { StoredDoc, TYPE_LABEL, dday, deleteDoc, formatDate, loadDocs, progressLabel } from "@/lib/storage";

const BADGE = { draft: "badge-draft", review: "badge-review", done: "badge-done", sent: "badge-sent", replied: "badge-done" } as const;

export default function DocList({ limit, allowDelete = false }: { limit?: number; allowDelete?: boolean }) {
  const [docs, setDocs] = useState<StoredDoc[] | null>(null);

  useEffect(() => {
    // 기기 저장소는 브라우저에서만 읽을 수 있어 화면이 뜬 뒤 불러온다.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDocs(loadDocs());
  }, []);

  if (docs === null) return <div className="card" aria-busy="true"><p className="card-desc">불러오는 중…</p></div>;

  if (docs.length === 0) {
    return (
      <div className="card empty">
        <Image className="empty-illust" src="/illust/empty.webp" alt="" width={320} height={331} />
        <p className="card-title" style={{ whiteSpace: "normal" }}>아직 작성한 문서가 없어요</p>
        <p className="card-desc">작성한 문서는 이 기기에만 저장되고, 여기에서 다시 열 수 있어요.</p>
        <Link href="/write" className="btn btn-primary">새 서류 작성</Link>
      </div>
    );
  }

  const shown = limit ? docs.slice(0, limit) : docs;
  return (
    <div className="card">
      <ul className="list">
        {shown.map((d) => (
          <li key={d.id} className="list-item">
            <span className={`choice-icon ${d.type === "certified" ? "icon-type-a" : "icon-type-b"}`} style={{ width: 40, height: 40 }}>
              <Icon name={d.type === "certified" ? "letter" : "building"} />
            </span>
            <Link href={d.status === "draft" ? `/write/flow?id=${d.id}` : `/documents/case?id=${d.id}`} className="list-item-body list-item-link">
              <div className="list-item-title">{d.title || "제목 없음"}</div>
              <div className="list-item-meta">{TYPE_LABEL[d.type]} · {formatDate(d.updatedAt)}{(() => {
                const rb = (d.data as { request?: { replyBy?: string } } | undefined)?.request?.replyBy || "";
                const n = d.caseInfo?.sentAt && d.caseInfo.reply !== "replied" ? dday(rb) : null;
                return n === null ? "" : n >= 0 ? ` · 회신 D-${n}` : ` · 회신 기한 지남`;
              })()}</div>
            </Link>
            <span className={`badge ${BADGE[progressLabel(d).tone]}`}>{progressLabel(d).label}</span>
            {allowDelete && (
              <button
                className="icon-btn" style={{ color: "var(--muted)" }}
                aria-label={`${d.title || "제목 없음"} 삭제`}
                onClick={() => {
                  if (window.confirm("이 문서를 이 기기에서 삭제할까요? 삭제하면 되돌릴 수 없어요.")) {
                    deleteDoc(d.id);
                    setDocs(loadDocs());
                  }
                }}
              >
                <Icon name="x" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
