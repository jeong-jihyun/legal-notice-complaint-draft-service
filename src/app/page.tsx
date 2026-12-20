import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/Icon";
import RecentDocuments from "@/components/RecentDocuments";

const STEPS = ["상황 고르기", "사건 적기", "초안 확인", "직접 발송"];
const FEATURES = [
  { t: "AI가 빠진 내용을 물어봐요", d: "답하면 문서에 바로 넣어 드려요" },
  { t: "정식 서식과 검토 리포트", d: "등급·표현·맞춤법까지 한 번에 점검" },
  { t: "참고 법령 추천", d: "원문 확인한 조문 + 내 사건 연관율" },
  { t: "PDF 3부와 사건 관리", d: "발송 기록, 회신 기한 D-day" },
];

export default function Home() {
  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-text">
        <p className="eyebrow">내용증명 · 행정민원 초안 작성 도우미</p>
        <h1 id="hero-title">필요한 사실을 차근차근,<br />문서는 또박또박.</h1>
        <p>질문 몇 개에 답하면 육하원칙(누가·언제·어디서·무엇을·어떻게·왜)에 맞춘 초안이 만들어져요.</p>
        <Link href="/write" className="btn btn-light">
          새 서류 작성 <Icon name="arrow" size={18} />
        </Link>
        </div>
        <Image className="hero-illust" src="/illust/hero.webp" alt="" width={900} height={547} priority />
      </section>

      <div className="page-wide-grid">
        <div>
          <section className="section" aria-labelledby="types">
            <div className="section-head">
              <h2 id="types" className="h2">무엇을 작성할까요?</h2>
            </div>
            <div className="choice-grid">
              <Link href="/write#certified" className="choice type-a">
                <Image className="choice-illust" src="/illust/certified.webp" alt="" width={240} height={221} />
                <span className="choice-body">
                  <span className="card-title" style={{ display: "block" }}>내용증명</span>
                  <span className="card-desc">보증금 반환·대금 지급 요청 등 상대방에게 보내는 문서</span>
                </span>
              </Link>
              <Link href="/write#civil" className="choice type-b">
                <Image className="choice-illust" src="/illust/civil.webp" alt="" width={240} height={194} />
                <span className="choice-body">
                  <span className="card-title" style={{ display: "block" }}>일반 행정민원</span>
                  <span className="card-desc">생활 불편·시설 개선 등 기관에 내는 민원 문서</span>
                </span>
              </Link>
            </div>
          </section>

          <section className="section" aria-labelledby="flow">
            <h2 id="flow" className="h2">이렇게 진행돼요</h2>
            <ol className="steps" style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {STEPS.map((s, i) => (
                <li key={s} className="step">
                  <span className="step-num">{i + 1}</span>
                  <span className="step-label">{s}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="section" aria-labelledby="feat">
            <h2 id="feat" className="h2">이런 걸 도와드려요</h2>
            <ul className="feature-grid">
              {FEATURES.map((f) => (
                <li key={f.t} className="feature-item">
                  <Icon name="check" size={18} />
                  <span><b>{f.t}</b><span>{f.d}</span></span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div>
          <section className="section" aria-labelledby="recent">
            <div className="section-head">
              <h2 id="recent" className="h2">최근 문서</h2>
              <Link href="/documents" className="link-more">전체 보기</Link>
            </div>
            <RecentDocuments />
          </section>

          <section className="section" aria-label="이용 전 안내">
            <div className="notice">
              <Icon name="info" />
              <div>
                <strong>민간 문서작성 지원 서비스입니다</strong>
                <p>정부·공공기관의 공식 서비스가 아니며, 법률 자문·대리·접수·발송을 하지 않습니다.</p>
              </div>
            </div>
            <div className="notice notice-warn">
              <Icon name="shield" />
              <div>
                <strong>민감정보는 적지 마세요</strong>
                <p>주민등록번호·계좌 비밀번호·인증번호는 입력하지 않습니다.</p>
              </div>
            </div>
          </section>
        </div>
      </div>

      <p className="footer-note">
        또박서류 · 작성한 문서는 이 기기에만 저장됩니다.<br />
        다툼이 크거나 법적 판단이 필요하면 <Link href="/guide">무료 상담 기관</Link>을 이용하세요.
      </p>
    </>
  );
}
