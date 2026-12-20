import { DocBlock } from "@/lib/compose";

// 미리보기·인쇄가 같은 모양을 쓰도록 문서 한 장을 그리는 부품
export default function PaperView({ blocks, className = "" }: { blocks: DocBlock[]; className?: string }) {
  return (
    <article className={`paper ${className}`}>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case "title": return <h4 key={i} className="paper-title">{b.text}</h4>;
          case "gap": return <div key={i} className="paper-gap" />;
          case "rule": return <hr key={i} className="paper-rule" />;
          case "meta": return <p key={i} className="paper-meta"><span>{b.label}</span><span className="paper-colon">:</span>{b.text}</p>;
          case "heading": return <p key={i} className="paper-heading">{b.text}</p>;
          case "item": return <p key={i} className="paper-item"><span>{b.label}</span>{b.text}</p>;
          case "attach": return <p key={i} className="paper-attach"><span>{b.label}</span>{b.text}</p>;
          case "end": return <p key={i} className="paper-end">{b.text}</p>;
          case "sign": return <p key={i} className="paper-sign">{b.text}</p>;
          default: return <p key={i} className={`paper-para${b.label === "indent" ? " indent" : ""}`}>{b.text}</p>;
        }
      })}
    </article>
  );
}
