// Google Gemini 공용 호출 (서버 전용). JSON으로만 답을 받는다.
const MODELS = () => [process.env.GEMINI_MODEL, "gemini-3.5-flash-lite", "gemini-3.8-flash"].filter(Boolean) as string[];

export type GeminiResult = { ok: true; data: unknown; model: string } | { ok: false; error: "not_configured" | "rate_limited" | "ai_failed"; detail?: string };

export async function askGeminiJson(prompt: string, temperature = 0.2): Promise<GeminiResult> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { ok: false, error: "not_configured" };
  let lastErr = "";
  for (const model of MODELS()) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature, responseMimeType: "application/json" },
        }),
      });
      if (r.status === 404) { lastErr = `model_not_found:${model}`; continue; }
      if (r.status === 429) return { ok: false, error: "rate_limited" };
      if (!r.ok) { lastErr = `upstream_${r.status}`; continue; }
      const j = await r.json();
      const raw: string = j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
      return { ok: true, data: JSON.parse(raw.replace(/^```json\s*|```$/g, "")), model };
    } catch (e) {
      lastErr = e instanceof Error ? e.message : "unknown";
    }
  }
  return { ok: false, error: "ai_failed", detail: lastErr };
}

export const str = (v: unknown, max = 1000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const isoOrEmpty = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");
export const statusOf = (e: string) => (e === "not_configured" ? 503 : e === "rate_limited" ? 429 : 502);
