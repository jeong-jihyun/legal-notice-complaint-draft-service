"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import CaseView from "./CaseView";

export default function CaseRoute() {
  const id = useSearchParams().get("id") || "";
  if (!id) return <div className="card empty"><p className="card-desc">문서를 먼저 골라 주세요.</p><Link href="/documents" className="btn btn-primary">내 문서로</Link></div>;
  return <CaseView key={id} id={id} />;
}
