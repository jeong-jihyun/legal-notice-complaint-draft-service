import type { Metadata } from "next";
import DocList from "@/components/DocList";
import Icon from "@/components/Icon";

export const metadata: Metadata = { title: "내 문서 — 또박서류" };

export default function DocumentsPage() {
  return (
    <>
      <h1 className="h1">내 문서</h1>
      <p className="lead">임시저장·검토중·완료 문서를 다시 열거나 삭제할 수 있어요.</p>
      <DocList allowDelete />
      <div className="section">
        <div className="notice">
          <Icon name="shield" />
          <div>
            <strong>이 기기에만 저장돼요</strong>
            <p>서버로 보내지 않습니다. 브라우저 기록을 지우면 문서도 함께 지워지니, 완성한 문서는 내려받아 보관하세요.</p>
          </div>
        </div>
      </div>
    </>
  );
}
