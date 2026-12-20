"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import { THEMES, applyTheme, currentTheme } from "@/lib/theme";

export default function PalettePicker() {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActive(currentTheme());
  }, []);

  return (
    <>
      <div className="swatch-grid">
        {THEMES.map((t) => (
          <article key={t.id || "base"} className={`swatch${active === t.id ? " is-active" : ""}`}>
            <div className="swatch-mock" data-theme={t.id || undefined} aria-hidden>
              <div className="swatch-bar"><span className="brand-mark">또</span>또박서류</div>
              <div className="swatch-hero">
                필요한 사실을 차근차근,<br />문서는 또박또박.
                <br /><span>새 서류 작성</span>
              </div>
              <div className="swatch-types">
                <div className="swatch-type"><i style={{ background: "var(--accent-a-bg)", color: "var(--accent-a)" }}><Icon name="letter" size={14} /></i>내용증명</div>
                <div className="swatch-type"><i style={{ background: "var(--accent-b-bg)", color: "var(--accent-b)" }}><Icon name="building" size={14} /></i>행정민원</div>
              </div>
              <div className="swatch-steps">
                {[1, 2, 3, 4].map((n) => (
                  <b key={n} style={{ background: `var(--step-${n})` }}>{n}</b>
                ))}
              </div>
            </div>
            <div className="swatch-info">
              <p className="swatch-name">{t.name}</p>
              <p className="card-desc">{t.desc}</p>
              <div className="swatch-chips">
                {t.colors.map((c) => <span key={c} style={{ background: c }} title={c} />)}
              </div>
              <button
                className={`btn btn-block ${active === t.id ? "btn-outline" : "btn-primary"}`}
                onClick={() => { applyTheme(t.id); setActive(t.id); }}
              >
                {active === t.id ? "지금 이 색으로 보는 중" : "이 색으로 앱 전체 보기"}
              </button>
            </div>
          </article>
        ))}
      </div>
      <p className="card-desc" style={{ marginTop: 16 }}>
        색을 고른 뒤 <Link href="/">홈</Link>·<Link href="/write">서류작성</Link>·<Link href="/guide">이용안내</Link>를 열어 보면 앱 전체가 그 색으로 보입니다. 고른 색은 이 기기에만 기억됩니다.
      </p>
    </>
  );
}
