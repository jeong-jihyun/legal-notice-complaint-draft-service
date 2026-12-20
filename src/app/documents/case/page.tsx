import type { Metadata } from "next";
import { Suspense } from "react";
import CaseRoute from "@/components/case/CaseRoute";

export const metadata: Metadata = { title: "사건 관리 — 또박서류" };

export default function CasePage() {
  return (
    <Suspense fallback={<div className="card" aria-busy="true"><p className="card-desc">사건 기록을 여는 중…</p></div>}>
      <CaseRoute />
    </Suspense>
  );
}
