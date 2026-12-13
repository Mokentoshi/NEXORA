import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  CartesianGrid,
  XAxis,
  YAxis,
  Line,
  ComposedChart,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ArrowUpRight as Open,
  ChartNoAxesCombined,
  Wallet,
  MousePointerClick,
  Layers,
  Sparkles,
} from "lucide-react";
import {
  type Analysis,
  type Metric,
  metrics,
  keys,
  change,
  delta,
  value,
  fmt,
  percent,
} from "../lib/analytics";
const icons = [ChartNoAxesCombined, Wallet, Layers, MousePointerClick];
export const hues = [
  "var(--violet)",
  "var(--orange)",
  "var(--teal)",
  "var(--blue)",
];
export function Cards({
  a,
  selected,
  pick,
}: {
  a: Analysis;
  selected: Metric;
  pick: (m: Metric) => void;
}) {
  return (
    <section className="cards">
      {keys.map((k, i) => {
        const Icon = icons[i],
          d = delta(a.now[k], a.before[k]),
          Arrow = d >= 0 ? ArrowUpRight : ArrowDownRight;
        return (
          <button
            key={k}
            className={"panel kpi " + (k === selected ? "selected" : "")}
            style={{ "--hue": hues[i] } as React.CSSProperties}
            aria-pressed={k === selected}
            onClick={() => pick(k)}
          >
            <span className="flex items-center gap-2">
              <i className="symbol">
                <Icon size={16} />
              </i>
              {metrics[k]}
            </span>
            <b>{value(a.now[k], k)}</b>
            <div className="flex items-center justify-between">
              <span
                className={"tag " + (d >= 0 === (k === "expense") ? "bad" : "")}
              >
                <Arrow size={14} />
                {change(Math.abs(d)).replace("+", "")}
              </span>
              <div className="mini" aria-hidden>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={a.data.filter(
                      (_, idx) => a.period !== 90 || idx % 3 === 2,
                    )}
                    margin={{ left: 2, right: 2, top: 4, bottom: 0 }}
                    accessibilityLayer={false}
                  >
                    <defs>
                      <linearGradient id={k} x1="0" y1="0" x2="0" y2="1">
                        <stop stopColor={hues[i]} stopOpacity=".23" />
                        <stop
                          offset="100%"
                          stopColor={hues[i]}
                          stopOpacity="0"
                        />
                      </linearGradient>
                    </defs>
                    <YAxis hide domain={["dataMin", "dataMax"]} />
                    <Area
                      type="monotone"
                      dataKey={k}
                      stroke={hues[i]}
                      strokeWidth={2}
                      fill={"url(#" + k + ")"}
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </button>
        );
      })}
    </section>
  );
}
export function Graph({
  a,
  metric,
  forecast = false,
}: {
  a: Analysis;
  metric: Metric;
  forecast?: boolean;
}) {
  const [compare, setCompare] = useState(true);
  const color = hues[keys.indexOf(metric)];
  const data = forecast
    ? a.future.map((f) => ({ ...f, n: f.predicted, prev: 0 }))
    : a.data.map((r) => ({
        label: r.label,
        n: r[metric],
        prev: r.previous[metric],
      }));
  const ticks = data
    .filter(
      (_, i) =>
        i === data.length - 1 ||
        (i % Math.ceil(data.length / 6) === 0 && i < data.length - 2),
    )
    .map((d) => d.label);
  return (
    <article className="panel graph">
      <div className="flex justify-between gap-2 items-center">
        <h2>
          {forecast ? "Прогноз выручки" : metrics[metric] + " в динамике"}
        </h2>
        {!forecast && (
          <button
            aria-label="Сравнить с предыдущим периодом"
            className={"compare " + (compare ? "on" : "")}
            aria-pressed={compare}
            onClick={() => setCompare(!compare)}
          >
            <span />
            Сравнить
          </button>
        )}
      </div>
      <div className="legend">
        <span>
          <i style={{ background: color }} />
          {forecast ? "Прогноз" : "Текущий период"}
        </span>
        {(forecast || compare) && (
          <span>
            <i className="dashed" />
            {forecast ? "Диапазон ±1 σ" : "Предыдущий период"}
          </span>
        )}
      </div>
      <div
        className="plot"
        role="img"
        aria-label={
          (forecast ? "Прогноз" : metrics[metric]) +
          " с " +
          data[0].label +
          " по " +
          data.at(-1)!.label
        }
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            margin={{ top: 8, bottom: 0, left: 0, right: 10 }}
          >
            <defs>
              <linearGradient id="mainFill" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor={color} stopOpacity=".25" />
                <stop offset="100%" stopColor={color} stopOpacity=".015" />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="var(--line)"
              strokeDasharray="4 4"
            />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              ticks={ticks}
              minTickGap={15}
              tickMargin={12}
              fontSize={11}
              stroke="var(--muted)"
              interval="preserveStartEnd"
            />
            <YAxis
              width={55}
              domain={["auto", "auto"]}
              tickCount={5}
              axisLine={false}
              tickLine={false}
              fontSize={11}
              stroke="var(--muted)"
              tickFormatter={(v) =>
                metric === "conversion"
                  ? percent(v)
                  : Math.round(v / 1000) + " тыс."
              }
            />
            <Tooltip
              cursor={{ stroke: "var(--muted)", strokeDasharray: "4 4" }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload;
                return active && p ? (
                  <div className="tip">
                    <small>{p.label}</small>
                    <b>{value(p.n, metric)}</b>
                    {!forecast && compare && (
                      <small>Ранее {value(p.prev, metric)}</small>
                    )}
                    {forecast && <small>± {fmt(a.residual)} ₽</small>}
                  </div>
                ) : null;
              }}
            />
            {forecast ? (
              <Area
                dataKey="band"
                type="monotone"
                stroke="none"
                fill={color}
                fillOpacity={0.15}
                isAnimationActive={false}
              />
            ) : compare ? (
              <Line
                type="monotone"
                dataKey="prev"
                dot={false}
                activeDot={false}
                strokeWidth={2}
                strokeDasharray="5 5"
                stroke="var(--faint)"
                isAnimationActive={false}
              />
            ) : null}
            <Area
              type="monotone"
              dataKey="n"
              strokeWidth={3}
              stroke={color}
              activeDot={{ r: 5, strokeWidth: 3, stroke: "var(--panel)" }}
              fill={forecast ? "none" : "url(#mainFill)"}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </article>
  );
}
export function Art() {
  return (
    <svg
      className="art"
      viewBox="0 0 400 180"
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id="silk" x1="0" x2="1" y1=".9" y2=".1">
          <stop stopColor="#462aff" />
          <stop offset=".24" stopColor="#9983ff" />
          <stop offset=".46" stopColor="#ebe3ff" />
          <stop offset=".72" stopColor="#8451ff" />
          <stop offset="1" stopColor="#6be1ff" />
        </linearGradient>
      </defs>
      {Array.from({ length: 90 }, (_, i) => {
        const t = i / 89;
        return (
          <path
            key={i}
            d={`M-8 ${55 + t * 98} C 94 ${-80 + 195 * t} 135 ${246 - 245 * t} 248 ${96 - 51 * t} S 364 ${-12 + 188 * t} 425 ${52 + 64 * t}`}
            stroke="url(#silk)"
            strokeWidth={0.85}
            opacity={0.35 + 0.55 * Math.sin(t * Math.PI)}
            fill="none"
          />
        );
      })}
    </svg>
  );
}
export function Insight({ a, open }: { a: Analysis; open: () => void }) {
  const d = delta(a.forecast, a.week);
  return (
    <article className="insight">
      <div className="flex items-center gap-2">
        <Sparkles size={18} /> Nexora AI
        <span className="lightDot" />
      </div>
      <Art />
      <div className="insightText">
        <div className="flex items-center gap-2">Прогноз на 7 дней</div>
        <strong>{fmt(a.forecast)} ₽</strong>
        <p>
          По тренду за {a.period} дн. выручка {d >= 0 ? "вырастет" : "снизится"}{" "}
          на <b>{percent(Math.abs(d))}</b> к прошлой неделе.
        </p>
        <button onClick={open}>
          Разобрать прогноз <Open size={17} />
        </button>
      </div>
    </article>
  );
}
const pieColors = ["#7259f5", "#52b5fa", "#23bea1", "#ffab65"];
export function Channels({
  a,
  pick,
}: {
  a: Analysis;
  pick: (s: string) => void;
}) {
  const [active, set] = useState<number | null>(null);
  const total = a.distribution.reduce((s, d) => s + d.revenue, 0);
  return (
    <article className="panel channels">
      <h2>Выручка по каналам</h2>
      <div className="pieRow">
        <div className="donut">
          <PieChart width={144} height={144}>
            <Pie
              data={a.distribution}
              dataKey="revenue"
              nameKey="channel"
              innerRadius={51}
              outerRadius={70}
              cornerRadius={4}
              paddingAngle={3}
              stroke="none"
              startAngle={90}
              endAngle={-270}
              isAnimationActive={false}
              onMouseEnter={(_, i) => set(i)}
              onMouseLeave={() => set(null)}
              onClick={(_, i) => pick(a.distribution[i].channel)}
            >
              {a.distribution.map((d, i) => (
                <Cell
                  key={d.channel}
                  fill={pieColors[i]}
                  opacity={active == null || active === i ? 1 : 0.4}
                />
              ))}
            </Pie>
          </PieChart>
          <div>
            <b>
              {active == null
                ? "100%"
                : percent((a.distribution[active].revenue / total) * 100)}
            </b>
            <small>
              {active == null ? "Все каналы" : a.distribution[active].channel}
            </small>
          </div>
        </div>
        <div className="grow">
          {a.distribution.map((d, i) => (
            <button
              key={d.channel}
              onMouseEnter={() => set(i)}
              onMouseLeave={() => set(null)}
              onClick={() => pick(d.channel)}
              className="source"
            >
              <i style={{ background: pieColors[i] }} />
              {d.channel}
              <b>{((100 * d.revenue) / total).toFixed(1).replace(".", ",")}%</b>
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}
