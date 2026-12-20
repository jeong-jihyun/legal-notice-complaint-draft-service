import type { Metadata } from "next";
import Icon from "@/components/Icon";
import TypeChooser from "@/components/flow/TypeChooser";

export const metadata: Metadata = { title: "서류 작성 — 또박서류" };

export default function WritePage() {
  return (
    <>
      <h1 className="h1">어떤 일로 서류가 필요하세요?</h1>
      <p className="lead">가장 가까운 상황을 누르면 바로 시작해요. 질문에 답하면 육하원칙에 맞춘 초안이 만들어져요.</p>

      <TypeChooser />

      <div className="section">
        <div className="notice">
          <Icon name="info" />
          <div>
            <strong>작성 중인 내용은 자동으로 저장돼요</strong>
            <p>이 기기에만 저장되고, 중간에 나가도 내 문서에서 이어서 쓸 수 있어요.</p>
          </div>
        </div>
      </div>
    </>
  );
}
