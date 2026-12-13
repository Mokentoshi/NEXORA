import { type Analysis, type Daily, signals } from "./analytics";
import { answer } from "./analyst";
// Optional server-side inference. Endpoint intentionally restricted to loopback.
export async function infer(q: string, a: Analysis, rows: Daily[]) {
  const fallback = answer(q, a, rows);
  const model = process.env.NEXORA_LOCAL_MODEL;
  if (!model) return { text: fallback, mode: "local" };
  const { now, before, forecast, week, start, end, channel, distribution } = a;
  try {
    const r = await fetch("http://127.0.0.1:11434/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(18000),
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 380,
        stream: false,
        messages: [
          {
            role: "system",
            content:
              "Ты аналитик Nexora. Отвечай кратко по-русски только по переданному срезу. Валюта — рубли. forecast — оценка выручки за следующие семь дней, week — предыдущие семь. distribution и alerts всегда по всем каналам. Не выдумывай цифр и причин, отделяй гипотезы от фактов. Если данных мало, скажи об этом. Обычный текст без Markdown.",
          },
          {
            role: "user",
            content: JSON.stringify({
              question: q,
              start,
              end,
              channel,
              now,
              before,
              forecast,
              week,
              distribution,
              alerts: signals(rows),
            }),
          },
        ],
      }),
    });
    if (r.ok) {
      const text = (await r.json()).choices?.[0]?.message?.content;
      if (typeof text === "string" && text.trim())
        return { text: text.trim().slice(0, 2000), mode: "llm" };
    }
  } catch {}
  return { text: fallback, mode: "fallback" };
}
