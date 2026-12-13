import {
  type Analysis,
  type Daily,
  signals,
  change,
  delta,
  value,
  fmt,
  percent,
  metrics,
  date,
  keys,
} from "./analytics";
// Character n-gram centroid classifier. No remote inference or stored prompts.
const training = {
  revenue:
    "выручка выручки выручку оборот доходы доход продажи продали заработали динамика поступления",
  expense:
    "расходы расходы расходам затраты потратили тратим издержки бюджет траты",
  profit:
    "прибыль прибыли маржа маржинальность рентабельность прибыльность заработок",
  conversion:
    "конверсия конверсии конверсию конверсий заказы заказов визиты посетители покупки покупатели",
  forecast:
    "прогноз прогнозируешь ожидается будет следующая неделя следующую неделю будущее предскажи",
  source:
    "канал каналы источники трафика доля лидер лидирует больше всего лучший лидеры",
  alert:
    "сигнал сигналы аномалии аномалия отклонения всплески необычного риски тревоги падение",
  summary:
    "сводка итог итоги обзор показатели главное изменилось результаты бизнес дела ситуация",
};
function grams(s: string) {
  const v = new Map<string, number>();
  for (const w of s.toLowerCase().match(/[а-яёa-z]{3,}/g) ?? []) {
    for (let i = 0; i < w.length - 2; i++) {
      const g = w.slice(i, i + 3);
      v.set(g, (v.get(g) || 0) + 1);
    }
  }
  const norm = Math.hypot(...v.values()) || 1;
  v.forEach((n, k) => v.set(k, n / norm));
  return v;
}
const model = Object.entries(training).map(([key, t]) => ({
  key,
  v: grams(t),
}));
export function answer(q: string, a: Analysis, rows: Daily[]) {
  const x = grams(q);
  const scores = model
    .map(({ key, v }) => ({
      key,
      score: Array.from(x).reduce((s, [k, n]) => s + n * (v.get(k) || 0), 0),
    }))
    .sort((a, b) => b.score - a.score);
  const { now, before, distribution, future, channel } = a;
  const first = distribution[0];
  const m = keys.find((k) => k === scores[0].key);
  if (scores[0].score < 0.12)
    return "Уточните показатель. Могу сравнить выручку, расходы, прибыль и конверсию, найти ведущий канал, показать аномалии или построить прогноз.";
  if (scores[0].key === "forecast")
    return (
      "С " +
      future[0].label +
      " по " +
      future[6].label +
      " ожидаю около " +
      fmt(a.forecast) +
      " ₽ выручки (" +
      change(delta(a.forecast, a.week)) +
      " к последним 7 дням). Линейный тренд за " +
      a.period +
      " дн. даёт типичный разброс около " +
      fmt(a.residual) +
      " ₽ в день. Сезонность и будущие акции в модель не входят."
    );
  if (scores[0].key === "source")
    return (
      "По всем каналам лидирует «" +
      first.channel +
      "» с выручкой " +
      fmt(first.revenue) +
      " ₽. Это " +
      percent(
        (first.revenue / distribution.reduce((s, d) => s + d.revenue, 0)) * 100,
      ) +
      " общего оборота. На втором месте «" +
      distribution[1].channel +
      "» — " +
      fmt(distribution[1].revenue) +
      " ₽."
    );
  if (scores[0].key === "alert")
    return (
      signals(rows)
        .filter((s) => channel === "Все каналы" || channel === s.channel)
        .map(
          (s) =>
            date(s.day) +
            " · " +
            s.channel +
            " — " +
            s.title.toLowerCase() +
            " (" +
            change(s.diff) +
            " к базе за 14 дней).",
        )
        .join(" ") ||
      "За последние 7 дней в этом канале значимых отклонений нет."
    );
  if (m) {
    const peak = [...a.data].sort((a, b) => b[m] - a[m])[0];
    return (
      metrics[m] +
      " за период — " +
      value(now[m], m) +
      ", изменение " +
      change(delta(now[m], before[m])) +
      " к предыдущему периоду (" +
      value(before[m], m) +
      "). Максимум за день — " +
      value(peak[m], m) +
      " (" +
      date(peak.day) +
      "). " +
      (m === "conversion"
        ? fmt(now.orders) + " заказов на " + fmt(now.visits) + " визитов."
        : m === "profit"
          ? "Маржа составила " + percent((now.profit / now.revenue) * 100) + "."
          : m === "expense"
            ? "На расходы ушло " +
              percent((now.expense / now.revenue) * 100) +
              " выручки."
            : "В среднем за день — " + fmt(now.revenue / a.period) + " ₽.")
    );
  }
  return (
    "Выручка за период составила " +
    fmt(now.revenue) +
    " ₽ (" +
    change(delta(now.revenue, before.revenue)) +
    "), расходы — " +
    fmt(now.expense) +
    " ₽ (" +
    change(delta(now.expense, before.expense)) +
    "). Прибыль — " +
    fmt(now.profit) +
    " ₽. Конверсия из визита в заказ — " +
    percent(now.conversion) +
    "."
  );
}
