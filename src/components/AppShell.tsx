"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

const NAV = [
  { href: "/", label: "홈", icon: "home" as const },
  { href: "/write", label: "서류작성", icon: "pen" as const },
  { href: "/documents", label: "내 문서", icon: "folder" as const },
  { href: "/guide", label: "이용안내", icon: "info" as const },
];

const TITLES: Record<string, string> = {
  "/write": "서류 작성",
  "/documents/case": "사건 관리",
  "/documents": "내 문서",
  "/guide": "이용안내",
};

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() || "/";
  const title = Object.entries(TITLES).find(([k]) => isActive(path, k))?.[1];

  return (
    <>
      <a href="#main" className="skip-link">본문 바로가기</a>
      <header className="topbar">
        {title && (
          <>
            <Link href="/" className="icon-btn topbar-back" aria-label="홈으로">
              <Icon name="back" />
            </Link>
            <span className="topbar-title">{title}</span>
          </>
        )}
        <Link href="/" className={`topbar-brand${title ? " brand-sub-page" : ""}`} aria-label="또박서류 홈">
          <span className="brand-mark" aria-hidden>또</span>
          <span className="brand-name">또박서류</span>
        </Link>
        <span className={`spacer${title ? " brand-sub-page" : ""}`} />
        <Link href="/guide" className="topbar-badge" aria-label="민간 문서작성 도구 — 이용안내 보기">민간 문서작성 도구</Link>
      </header>

      <div className="shell">
        <nav className="sidenav" aria-label="주 메뉴">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="side-link" aria-current={isActive(path, n.href) ? "page" : undefined}>
              <Icon name={n.icon} />
              {n.label}
            </Link>
          ))}
          <div className="side-cta">
            <Link href="/write" className="btn btn-primary btn-block">
              <Icon name="plus" size={18} /> 새 서류 작성
            </Link>
          </div>
          <p className="side-foot">
            또박서류는 민간 문서작성 지원 서비스이며 정부·공공기관의 공식 서비스가 아닙니다.
          </p>
        </nav>

        <main id="main" className="main">
          <div className="page">{children}</div>
        </main>
      </div>

      <nav className="tabbar" aria-label="하단 메뉴">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="tab" aria-current={isActive(path, n.href) ? "page" : undefined}>
            <span className="tab-icon"><Icon name={n.icon} size={22} /></span>
            {n.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
