import type { Metadata } from "next";
import Image from "next/image";
import Icon from "@/components/Icon";

export const metadata: Metadata = { title: "서류 작성 — 또박서류" };

const TYPES = [
  {
    key: "certified",
    img: "/illust/certified.webp", h: 221,
    title: "내용증명",
    desc: "상대방에게 어떤 사실과 요청을 전했는지 남기는 문서",
    tags: ["보증금 반환 요청", "대금 지급 요청", "계약 관련 사실 통지"],
    send: "작성 후 인터넷우체국 등에서 직접 발송",
  },
  {
    key: "civil",
    img: "/illust/civil.webp", h: 194,
    title: "일반 행정민원",
    desc: "기관에 불편 사항이나 개선 요청을 전하는 문서",
    tags: ["생활 불편", "시설 개선", "안전 위험 신고"],
    send: "작성 후 기관 누리집·국민신문고 등에 직접 접수",
  },
];

export default function WritePage() {
  return (
    <>
      <h1 className="h1">어떤 서류를 작성할까요?</h1>
      <p className="lead">두 서류는 입력 항목과 서식이 달라요. 상황에 맞는 것을 골라 주세요.</p>

      <div className="choice-grid" role="list">
        {TYPES.map((t) => (
          <div key={t.key} role="listitem" className={`choice ${t.key === "certified" ? "type-a" : "type-b"}`} style={{ cursor: "default" }}>
            <Image className="choice-illust" src={t.img} alt="" width={240} height={t.h} />
            <span className="choice-body">
              <span className="card-title" style={{ display: "block" }}>{t.title}</span>
              <span className="card-desc" style={{ display: "block" }}>{t.desc}</span>
              <span className="choice-tags">
                {t.tags.map((tag) => <span key={tag} className="chip">{tag}</span>)}
              </span>
              <span className="card-desc" style={{ display: "block", marginTop: 8, fontSize: 13 }}>{t.send}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="section">
        <div className="notice notice-warn">
          <Icon name="alert" />
          <div>
            <strong>작성 단계는 다음 개발 단계에서 열려요</strong>
            <p>지금은 화면 틀(1단계)만 공개된 상태입니다. 2단계에서 단계형 입력이 연결됩니다.</p>
          </div>
        </div>
      </div>
    </>
  );
}
