import type { Metadata } from "next";
import { Suspense } from "react";
import FlowRoute from "@/components/flow/FlowRoute";

export const metadata: Metadata = { title: "서류 작성 중 — 또박서류" };

export default function FlowPage() {
  return (
    <Suspense fallback={<div className="card" aria-busy="true"><p className="card-desc">작성 화면을 여는 중…</p></div>}>
      <FlowRoute />
    </Suspense>
  );
}
