import type { Metadata } from "next";
import Icon from "@/components/Icon";
import TypeChooser from "@/components/flow/TypeChooser";

export const metadata: Metadata = { title: "서류 작성 — 또박서류" };

export default function WritePage() {
  return (
    <>
      <h1 className="h1">어떤 서류를 작성할까요?</h1>
      <p className="lead">두 서류는 입력 항목과 서식이 달라요. 상황에 맞는 것을 골라 주세요.</p>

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
