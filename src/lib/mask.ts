import { Draft } from "./draft";
import { composeDocument, documentToText } from "./compose";

// AI에는 보내는 사람·받는 사람의 이름·주소·연락처를 보내지 않는다.
export function masked(d: Draft) {
  const swap = (t: string) => {
    let s = t;
    if (d.receiver.name.trim().length >= 2) s = s.split(d.receiver.name.trim()).join("수신인");
    if (d.sender.name.trim().length >= 2) s = s.split(d.sender.name.trim()).join("발신인");
    return s;
  };
  const m: Draft = {
    ...d,
    who: swap(d.who), where: swap(d.where), what: swap(d.what), why: swap(d.why), damage: swap(d.damage),
    progress: d.progress.map((p) => ({ ...p, text: swap(p.text) })),
    request: { ...d.request, text: swap(d.request.text) },
    sender: { name: "발신인", address: "", phone: "" },
    receiver: { name: "수신인", address: "" },
    agency: { name: d.agency.name ? "대상 기관" : "", dept: "" },
  };
  const fields = {
    who: m.who, when: m.whenUnknown ? "날짜 모름" : m.whenDate, where: m.where, what: m.what,
    progress: m.progress.filter((p) => p.text.trim()).map((p) => ({ date: p.dateUnknown ? "날짜 모름" : p.date, text: p.text })),
    why: m.why, damage: m.damage, request: m.request.text, amount: m.request.amount, replyBy: m.request.replyBy, evidence: m.evidence,
  };
  return { fields, text: documentToText(composeDocument(m)), swapBack: (t: string) => t.split("수신인").join(d.receiver.name.trim() || "수신인").split("발신인").join(d.sender.name.trim() || "발신인") };
}

