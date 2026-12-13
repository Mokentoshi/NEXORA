export const metrics = {
  revenue: "Выручка",
  expense: "Расходы",
  profit: "Прибыль",
  conversion: "Конверсия",
} as const;
export type Metric = keyof typeof metrics;
export const keys = Object.keys(metrics) as Metric[];
export const sources = ["Органика", "Реклама", "Прямые", "Партнёры"];
export const all = "Все каналы";
export const periods = [7, 30, 90];
export const roles = {
  owner: "Владелец",
  editor: "Аналитик",
  viewer: "Наблюдатель",
};
export type Role = keyof typeof roles;
export type Member = { id: string; name: string; email: string; role: Role };
export type Daily = {
  day: string;
  channel: string;
  revenue: number;
  expense: number;
  orders: number;
  visits: number;
};
export type Report = {
  id: string;
  title: string;
  period: number;
  channel: string;
  metrics: Metric[];
};
export type Workspace = {
  generative: boolean;
  members: Member[];
  reports: Report[];
  seen: string[];
  rows: Daily[];
  actor: string;
};
export const fmt = (n: number) => Math.round(n).toLocaleString("ru-RU");
export const percent = (n: number) =>
  n.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + "%";
export const value = (n: number, m: Metric) =>
  m === "conversion" ? percent(n) : fmt(n) + " ₽";
export const delta = (a: number, b: number) =>
  b ? ((a - b) / Math.abs(b)) * 100 : 0;
export const change = (x: number) =>
  (x > 0 ? "+" : "") + x.toFixed(1).replace(".", ",") + "%";
export const date = (day: string) =>
  new Date(day + "T00:00:00Z")
    .toLocaleDateString("ru-RU", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    })
    .replace(".", "");
export const after = (d: string, i: number) =>
  new Date(Date.parse(d) + 86400000 * i).toISOString().slice(0, 10);
export function seed() {
  let s = 391;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const rows: Daily[] = [];
  for (let i = 0; i < 180; i++) {
    const t = i - 150;
    const factor =
      1 +
      Math.sin(t * 0.49) * 0.107 +
      Math.sin(t * 1.35) * 0.053 +
      (random() - 0.5) * 0.12;
    const last = [
      0.91, 0.99, 1.02, 0.92, 0.89, 0.98, 1.1, 1.06, 1.09, 1, 0.96, 1.01, 1.2,
      1.15, 1.08, 1.12, 1, 1.06, 1.15, 1.25, 1.19, 1.12, 1.09, 1.14, 1.27, 1.33,
      1.21, 1.18, 1.32, 1.4,
    ];
    sources.forEach((channel, k) => {
      const share = [0.418, 0.288, 0.192, 0.102][k];
      const visits = Math.round(
        (11900 + i * 23) * share * (0.95 + random() * 0.1),
      );
      const orders = Math.round(
        visits *
          (0.029 + i * 0.000026) *
          (0.94 + random() * 0.12) *
          (t === 26 && k === 1 ? 0.49 : 1),
      );
      const revenue = Math.round(
        share *
          (81500 + 392 * i) *
          (last[t] ?? factor) *
          (0.94 + random() * 0.12),
      );
      const expense = Math.round(
        (39000 + i * 155) *
          [0.26, 0.5, 0.13, 0.11][k] *
          (0.84 + random() * 0.32) *
          (t === 28 && k === 1 ? 2.1 : 1),
      );
      rows.push({
        day: after("2026-12-12", i - 179),
        channel,
        revenue,
        expense,
        visits,
        orders,
      });
    });
  }
  return rows;
}
export function sum(rows: Daily[]) {
  let revenue = 0,
    expense = 0,
    visits = 0,
    orders = 0;
  for (const r of rows) {
    revenue += r.revenue;
    expense += r.expense;
    visits += r.visits;
    orders += r.orders;
  }
  return {
    revenue,
    expense,
    visits,
    orders,
    profit: revenue - expense,
    conversion: visits ? (100 * orders) / visits : 0,
  };
}
export function calculate(rows: Daily[], period: number, channel: string) {
  const grouped = new Map<string, Daily[]>();
  for (const r of rows)
    if (channel === all || r.channel === channel) {
      const day = grouped.get(r.day) ?? [];
      day.push(r);
      grouped.set(r.day, day);
    }
  const days = Array.from(grouped.keys()).sort();
  const daily = days.map((day) => ({ day, ...sum(grouped.get(day)!) }));
  const recent = daily.slice(-period);
  const prior = daily.slice(-2 * period, -period);
  const data = recent.map((d, i) => ({
    ...d,
    label: date(d.day),
    previous: prior[i],
  }));
  const now = sum(recent.map((d) => ({ ...d, channel })));
  const before = sum(prior.map((d) => ({ ...d, channel })));
  const distribution = sources
    .map((channel) => ({
      channel,
      ...sum(
        rows.filter((d) => d.day >= recent[0].day && d.channel === channel),
      ),
    }))
    .sort((a, b) => b.revenue - a.revenue);
  // Linear least squares fit over the selected daily window.
  const mean = now.revenue / period,
    center = (period - 1) / 2;
  const slope =
    recent.reduce((a, d, i) => a + (i - center) * (d.revenue - mean), 0) /
    ((period * (period ** 2 - 1)) / 12);
  const residual = Math.sqrt(
    recent.reduce(
      (s, d, i) => s + (d.revenue - mean - slope * (i - center)) ** 2,
      0,
    ) /
      (period - 2),
  );
  const future = Array.from({ length: 7 }, (_, i) => {
    const predicted = Math.max(0, Math.round(mean + slope * (center + i + 1)));
    return {
      label: date(after(recent.at(-1)!.day, i + 1)),
      predicted,
      band: [Math.max(0, predicted - residual), predicted + residual],
    };
  });
  const forecast = future.reduce((a, b) => a + b.predicted, 0);
  const week = recent.slice(-7).reduce((a, b) => a + b.revenue, 0);
  const start = date(recent[0].day),
    end = date(recent.at(-1)!.day);
  return {
    now,
    before,
    data,
    distribution,
    future,
    forecast,
    week,
    start,
    end,
    period,
    channel,
    residual,
  };
}
export type Analysis = ReturnType<typeof calculate>;
export function signals(rows: Daily[]) {
  return sources
    .flatMap((channel) => {
      const list = rows
        .filter((r) => r.channel === channel)
        .sort((a, b) => a.day.localeCompare(b.day));
      return list.slice(-7).flatMap((d, i) => {
        const base = list.slice(-21 + i, -7 + i);
        const prev = sum(base),
          cur = sum([d]);
        return (["expense", "conversion", "revenue"] as Metric[]).flatMap(
          (key) => {
            const avg = key === "conversion" ? prev[key] : prev[key] / 14;
            const diff = delta(cur[key], avg);
            return (
              key === "expense"
                ? diff > 35
                : key === "conversion"
                  ? diff < -25
                  : Math.abs(diff) > 30
            )
              ? [
                  {
                    id: d.day + channel + key,
                    day: d.day,
                    channel,
                    key,
                    diff,
                    current: cur[key],
                    avg,
                    title:
                      (diff > 0 ? "Рост " : "Падение ") +
                      {
                        expense: "расходов",
                        conversion: "конверсии",
                        revenue: "выручки",
                        profit: "прибыли",
                      }[key],
                  },
                ]
              : [];
          },
        );
      });
    })
    .sort((a, b) => b.day.localeCompare(a.day));
}
export function csv(a: Analysis, fields: Metric[]) {
  return (
    "\ufeff" +
    [
      [
        "Дата",
        "Канал",
        ...fields.map(
          (k) => metrics[k] + (k === "conversion" ? " (%)" : " (₽)"),
        ),
      ],
      ...a.data.map((r) => [
        r.day,
        a.channel,
        ...fields.map((k) =>
          k === "conversion" ? r[k].toFixed(3).replace(".", ",") : String(r[k]),
        ),
      ]),
    ]
      .map((r) => r.join(";"))
      .join("\r\n")
  );
}
