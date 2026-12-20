// 색상 샘플 비교용 테마. 고른 테마는 이 기기에만 기억한다.
export const THEME_KEY = "ttobak.theme";

export const THEMES = [
  { id: "", name: "현재 (무채색 네이비)", desc: "1단계 기본 색", colors: ["#17365d", "#2463a6", "#eff6fc", "#f4f7fa"] },
  { id: "mint", name: "1. 네이비 + 민트·살구", desc: "신뢰감은 유지하고 서류 종류를 민트·살구로 구분", colors: ["#17365d", "#0e8f7c", "#d9692a", "#f1f7f8"] },
  { id: "sky", name: "2. 맑은 블루", desc: "밝은 파랑 상단바와 하늘색 첫 화면, 노란 포인트", colors: ["#2563eb", "#0284c7", "#c47a00", "#f3f7ff"] },
  { id: "forest", name: "3. 네이비 + 숲 초록", desc: "초록 첫 화면으로 '완료·안심' 느낌", colors: ["#16324f", "#1a8656", "#2f6fd6", "#f3f8f4"] },
  { id: "apricot", name: "4. 네이비 + 테라코타", desc: "살구빛 첫 화면, 크림 배경, 테라코타·청록 포인트", colors: ["#1e3a5f", "#c4612b", "#22877b", "#fbf7f2"] },
  { id: "indigo", name: "5. 인디고 + 청록", desc: "보라빛 남색과 청록으로 산뜻하게", colors: ["#33378a", "#5b4fc9", "#0f8f83", "#f5f5fb"] },
] as const;

export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}`;

export function applyTheme(id: string) {
  try {
    if (id) {
      localStorage.setItem(THEME_KEY, id);
      document.documentElement.setAttribute("data-theme", id);
    } else {
      localStorage.removeItem(THEME_KEY);
      document.documentElement.removeAttribute("data-theme");
    }
  } catch {
    /* 저장이 막혀도 화면 미리보기만 하지 않음 */
  }
}

export function currentTheme() {
  try {
    return localStorage.getItem(THEME_KEY) || "";
  } catch {
    return "";
  }
}
