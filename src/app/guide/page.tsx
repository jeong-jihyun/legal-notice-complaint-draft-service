import type { Metadata } from "next";
import Icon from "@/components/Icon";

export const metadata: Metadata = { title: "이용안내 — 또박서류" };

const DO = [
  "직접 입력한 사실을 날짜 순서로 정리",
  "날짜·금액·이름의 빠진 칸과 서로 다른 값 표시",
  "거친 표현을 찾아 차분한 문장으로 바꿔 쓰기 제안",
  "내용증명·행정민원 서식에 맞춘 초안 작성과 편집",
];
const DONT = [
  "권리·위법성·승소 가능성·법적 기한 판단",
  "법률상담, 소송 전략, 문서 대리 작성",
  "상대방 연락, 기관 접수, 우편 발송 대행",
  "입력하지 않은 사실·법령·판례·금액 만들기",
];
const LINKS = [
  { name: "대한법률구조공단", desc: "무료 법률상담 안내", url: "https://www.klac.or.kr/" },
  { name: "인터넷우체국", desc: "내용증명 우편 직접 발송", url: "https://www.epost.go.kr/" },
  { name: "정부24", desc: "민원 신청 안내", url: "https://www.gov.kr/" },
  { name: "국가법령정보센터", desc: "법령 원문 확인", url: "https://www.law.go.kr/" },
  { name: "개인정보보호위원회", desc: "개인정보 보호 안내", url: "https://www.pipc.go.kr/" },
];

export default function GuidePage() {
  return (
    <>
      <h1 className="h1">이용안내</h1>
      <p className="lead">또박서류가 하는 일과 하지 않는 일, 개인정보 처리 방식을 알려 드려요.</p>

      <div className="grid-2">
        <section className="card" aria-labelledby="do">
          <h2 id="do" className="h2">하는 일</h2>
          <ul className="check-list">
            {DO.map((t) => <li key={t} className="yes"><Icon name="check" size={18} />{t}</li>)}
          </ul>
        </section>
        <section className="card" aria-labelledby="dont">
          <h2 id="dont" className="h2">하지 않는 일</h2>
          <ul className="check-list">
            {DONT.map((t) => <li key={t} className="no"><Icon name="x" size={18} />{t}</li>)}
          </ul>
        </section>
      </div>

      <section className="section" aria-labelledby="privacy">
        <h2 id="privacy" className="h2">개인정보 처리</h2>
        <div className="card">
          <ul className="check-list">
            <li className="yes"><Icon name="check" size={18} />로그인 없이 사용하며, 작성한 문서는 이 기기의 브라우저에만 저장됩니다.</li>
            <li className="yes"><Icon name="check" size={18} />문서는 언제든 내 문서에서 하나씩 삭제할 수 있습니다.</li>
            <li className="no"><Icon name="x" size={18} />주민등록번호·계좌 비밀번호·인증번호는 입력하지 마세요.</li>
            <li className="yes"><Icon name="check" size={18} />AI 문장 다듬기를 쓸 때만 해당 문장이 AI 서비스로 전송되며, 이 경우 화면에서 먼저 알려 드립니다.</li>
          </ul>
        </div>
      </section>

      <section className="section" aria-labelledby="links">
        <h2 id="links" className="h2">공식 참고 경로</h2>
        <div className="card">
          {LINKS.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="ext-link">
              <span>
                <strong>{l.name}</strong>
                <small>{l.desc}</small>
              </span>
              <Icon name="external" size={18} label="새 창으로 열기" />
            </a>
          ))}
        </div>
        <p className="card-desc" style={{ marginTop: 8, fontSize: 13 }}>
          외부 기관 누리집으로 이동합니다. 문서의 법적 효력이나 제출 가능 여부는 각 기관의 최신 안내를 직접 확인하세요.
        </p>
      </section>

      <p className="footer-note">
        또박서류는 민간 문서작성 지원 서비스이며 정부·공공기관의 공식 서비스가 아닙니다.<br />
        AI가 작성을 보조한 초안은 사실·법률 검토를 거친 문서가 아닙니다.
      </p>
    </>
  );
}
