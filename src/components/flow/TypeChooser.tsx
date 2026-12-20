"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createDoc } from "@/lib/draft";
import { DocType } from "@/lib/storage";

const TYPES: { key: DocType; img: string; h: number; title: string; desc: string; tags: string[]; send: string }[] = [
  {
    key: "certified", img: "/illust/certified.webp", h: 221, title: "내용증명",
    desc: "상대방에게 어떤 사실과 요청을 전했는지 남기는 문서",
    tags: ["보증금 반환 요청", "대금 지급 요청", "계약 관련 사실 통지"],
    send: "작성 후 인터넷우체국 등에서 직접 발송",
  },
  {
    key: "civil", img: "/illust/civil.webp", h: 194, title: "일반 행정민원",
    desc: "기관에 불편 사항이나 개선 요청을 전하는 문서",
    tags: ["생활 불편", "시설 개선", "안전 위험 신고"],
    send: "작성 후 기관 누리집·국민신문고 등에 직접 접수",
  },
];

export default function TypeChooser() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const start = (type: DocType) => {
    setBusy(true);
    const id = createDoc(type);
    router.push(`/write/flow?id=${id}`);
  };

  // 홈의 서류 종류 카드에서 바로 들어온 경우 (/write?start=certified)
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("start");
    if (t === "certified" || t === "civil") {
      const id = createDoc(t);
      router.replace(`/write/flow?id=${id}`);
    }
  }, [router]);

  return (
    <div className="choice-grid">
      {TYPES.map((t) => (
        <button key={t.key} type="button" disabled={busy} onClick={() => start(t.key)}
          className={`choice ${t.key === "certified" ? "type-a" : "type-b"}`}>
          <Image className="choice-illust" src={t.img} alt="" width={240} height={t.h} />
          <span className="choice-body">
            <span className="card-title" style={{ display: "block" }}>{t.title}</span>
            <span className="card-desc" style={{ display: "block" }}>{t.desc}</span>
            <span className="choice-tags">
              {t.tags.map((tag) => <span key={tag} className="chip">{tag}</span>)}
            </span>
            <span className="card-desc" style={{ display: "block", marginTop: 8, fontSize: 13 }}>{t.send}</span>
            <span className="choice-cta">이 서류로 시작하기</span>
          </span>
        </button>
      ))}
    </div>
  );
}
