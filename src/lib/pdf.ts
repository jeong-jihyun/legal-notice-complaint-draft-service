// 초안을 A4 PDF로 만든다(브라우저에서만 실행). 한글은 Pretendard 글꼴을 넣는다.
// 내용증명은 같은 문서 3부(발신인 보관·수신인 발송·우체국 보관)가 필요하므로 copies로 반복한다.
import { PDFDocument, PDFFont, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { DocBlock } from "./compose";

const A4 = { w: 595.28, h: 841.89 };
const M = { x: 62, top: 64, bottom: 64 }; // 약 22mm 여백
const SIZE = { body: 11, title: 18, small: 9 };
const LH = 1.75;

let fontCache: { regular: ArrayBuffer; bold: ArrayBuffer } | null = null;
async function loadFonts() {
  if (fontCache) return fontCache;
  const [regular, bold] = await Promise.all([
    fetch("/fonts/Pretendard-Regular.ttf").then((r) => r.arrayBuffer()),
    fetch("/fonts/Pretendard-Bold.ttf").then((r) => r.arrayBuffer()),
  ]);
  fontCache = { regular, bold };
  return fontCache;
}

// 한글은 띄어쓰기 없이도 줄바꿈될 수 있어 글자 단위로 자르되, 가능하면 공백에서 끊는다.
function wrap(text: string, font: PDFFont, size: number, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    let lastSpace = -1;
    for (const ch of para) {
      const next = line + ch;
      if (font.widthOfTextAtSize(next, size) > maxW && line) {
        if (lastSpace > 0 && line.length - lastSpace < 12) {
          out.push(line.slice(0, lastSpace));
          line = line.slice(lastSpace + 1) + ch;
        } else {
          out.push(line);
          line = ch === " " ? "" : ch;
        }
        lastSpace = line.lastIndexOf(" ");
      } else {
        line = next;
        if (ch === " ") lastSpace = line.length - 1;
      }
    }
    out.push(line);
  }
  return out;
}

export async function buildPdf(blocks: DocBlock[], copies = 1, title = "또박서류 초안"): Promise<Uint8Array> {
  const fonts = await loadFonts();
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const reg = await pdf.embedFont(fonts.regular, { subset: false });
  const bold = await pdf.embedFont(fonts.bold, { subset: false });
  pdf.setTitle(title);
  pdf.setCreator("또박서류");

  const maxW = A4.w - M.x * 2;
  const ink = rgb(0.07, 0.07, 0.07);

  for (let c = 0; c < copies; c++) {
    let page = pdf.addPage([A4.w, A4.h]);
    let y = A4.h - M.top;
    const pagesThisCopy = [page];
    const ensure = (h: number) => {
      if (y - h < M.bottom) {
        page = pdf.addPage([A4.w, A4.h]);
        pagesThisCopy.push(page);
        y = A4.h - M.top;
      }
    };
    const draw = (text: string, opts: { font?: PDFFont; size?: number; x?: number; indent?: number; align?: "left" | "center" | "right" } = {}) => {
      const font = opts.font || reg;
      const size = opts.size || SIZE.body;
      const x = opts.x ?? M.x;
      const indent = opts.indent || 0;
      const lines = wrap(text, font, size, maxW - (x - M.x) - indent);
      lines.forEach((ln, i) => {
        const lh = size * LH;
        ensure(lh);
        let lx = x + (i > 0 ? indent : 0);
        const w = font.widthOfTextAtSize(ln, size);
        if (opts.align === "center") lx = (A4.w - w) / 2;
        if (opts.align === "right") lx = A4.w - M.x - w;
        page.drawText(ln, { x: lx, y: y - size, size, font, color: ink });
        y -= lh;
      });
    };

    for (const b of blocks) {
      switch (b.kind) {
        case "title":
          draw(b.text, { font: bold, size: SIZE.title, align: "center" });
          y -= 10;
          break;
        case "gap":
          y -= 8;
          break;
        case "meta": {
          const label = b.label || "";
          ensure(SIZE.body * LH);
          page.drawText(label, { x: M.x, y: y - SIZE.body, size: SIZE.body, font: bold, color: ink });
          page.drawText(":", { x: M.x + 66, y: y - SIZE.body, size: SIZE.body, font: reg, color: ink });
          draw(b.text, { x: M.x + 80 });
          break;
        }
        case "rule":
          ensure(14);
          page.drawLine({ start: { x: M.x, y: y - 6 }, end: { x: A4.w - M.x, y: y - 6 }, thickness: 0.8, color: rgb(0.2, 0.2, 0.2) });
          y -= 14;
          break;
        case "attach": {
          ensure(SIZE.body * LH);
          if (b.label) page.drawText(b.label, { x: M.x, y: y - SIZE.body, size: SIZE.body, font: bold, color: ink });
          draw(b.text, { x: M.x + 40 });
          break;
        }
        case "end":
          draw(b.text, { align: "right" });
          break;
        case "heading":
          y -= 6;
          draw(b.text, { font: bold });
          break;
        case "item": {
          ensure(SIZE.body * LH);
          page.drawText(b.label || "", { x: M.x + 12, y: y - SIZE.body, size: SIZE.body, font: reg, color: ink });
          draw(b.text, { x: M.x + 34 });
          break;
        }
        case "sign":
          draw(b.text, { align: "right" });
          break;
        default:
          draw(b.text, { x: b.label === "indent" ? M.x + 18 : M.x });
      }
    }

    // 쪽 번호 (각 부마다 1부터)
    const total = pagesThisCopy.length;
    pagesThisCopy.forEach((p, i) => {
      if (total < 2) return;
      const t = `- ${i + 1} / ${total} -`;
      p.drawText(t, { x: (A4.w - reg.widthOfTextAtSize(t, SIZE.small)) / 2, y: 32, size: SIZE.small, font: reg, color: rgb(0.45, 0.45, 0.45) });
    });
  }
  return pdf.save();
}

export function downloadBytes(bytes: Uint8Array, filename: string) {
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
