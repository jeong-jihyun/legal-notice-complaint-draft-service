"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import FlowEditor from "./FlowEditor";

export default function FlowRoute() {
  const id = useSearchParams().get("id") || "";
  if (!id) {
    return (
      <div className="card empty">
        <p className="card-title" style={{ whiteSpace: "normal" }}>작성할 문서를 먼저 골라 주세요</p>
        <Link href="/write" className="btn btn-primary">서류 종류 고르기</Link>
      </div>
    );
  }
  return <FlowEditor key={id} id={id} />;
}
