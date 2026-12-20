"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Icon from "../Icon";
import { PURPOSES, createDoc } from "@/lib/draft";
import { DocType } from "@/lib/storage";

const GROUPS: { key: DocType; img: string; h: number; title: string; desc: string }[] = [
  { key: "certified", img: "/illust/certified.webp", h: 221, title: "내용증명", desc: "상대방(사람·업체)에게 보내는 문서 · 작성 후 우체국에서 직접 발송" },
  { key: "civil", img: "/illust/civil.webp", h: 194, title: "일반 행정민원", desc: "구청·시청 등 기관에 내는 문서 · 작성 후 국민신문고 등에 직접 접수" },
];

export default function TypeChooser() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const start = (type: DocType, purpose: string) => {
    if (busy) return;
    setBusy(true);
    const id = createDoc(type, purpose);
    router.push(`/write/flow?id=${id}`);
  };

  return (
    <div className="situation-groups">
      {GROUPS.map((g) => (
        <section key={g.key} id={g.key} className={`situation-group ${g.key === "certified" ? "type-a" : "type-b"}`} aria-labelledby={`g-${g.key}`}>
          <header className="situation-head">
            <Image className="choice-illust" src={g.img} alt="" width={240} height={g.h} />
            <div>
              <h2 id={`g-${g.key}`} className="h2" style={{ margin: 0 }}>{g.title}</h2>
              <p className="card-desc">{g.desc}</p>
            </div>
          </header>
          <div className="situation-list">
            {PURPOSES[g.key].map((p) => (
              <button key={p.key} type="button" className="situation" disabled={busy} onClick={() => start(g.key, p.key)}>
                <span className="situation-body">
                  <strong>{p.label}</strong>
                  <small>{p.desc}</small>
                </span>
                <Icon name="arrow" size={18} />
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
