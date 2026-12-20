import type { Metadata } from "next";
import PalettePicker from "@/components/PalettePicker";

export const metadata: Metadata = { title: "색상 샘플 — 또박서류" };

export default function PalettePage() {
  return (
    <>
      <h1 className="h1">색상 샘플 5종</h1>
      <p className="lead">마음에 드는 색을 눌러 앱 전체에 입혀 보고, 하나를 골라 알려 주세요.</p>
      <PalettePicker />
    </>
  );
}
