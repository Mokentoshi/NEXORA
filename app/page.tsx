"use client";
import { useState, useEffect, useRef } from "react";
import { motion, MotionConfig } from "motion/react";
import {
  PanelsTopLeft,
  ChartSpline,
  PanelLeft,
  FileChartColumn,
  Users,
  Sun,
  Moon,
  Bell,
  Download,
  Sparkles,
  Menu,
  X,
  ChevronDown,
  CalendarDays,
  ChevronsUpDown,
  Activity,
  Layers3,
  ChevronRight,
} from "lucide-react";
import {
  calculate,
  all,
  sources,
  roles,
  keys,
  periods,
  signals,
  type Workspace,
  type Metric,
} from "../lib/analytics";
import { Graph, Cards, Insight, Channels } from "../components/charts";
import {
  Assistant,
  Team,
  Reports,
  Alerts,
  initials,
  type Run,
} from "../components/tools";
import Loading from "./loading";
const nav = [
  ["overview", "Обзор", PanelsTopLeft],
  ["forecast", "Прогнозы", ChartSpline],
  ["reports", "Отчёты", FileChartColumn],
  ["assistant", "Ассистент", Sparkles],
  ["alerts", "Сигналы", Activity],
  ["team", "Команда", Users],
] as const;
const titles = [
  "Обзор бизнеса",
  "Прогнозы",
  "Отчёты",
  "AI-ассистент",
  "Сигналы",
  "Команда",
];
export default function App() {
  const [w, set] = useState<Workspace>(),
    [error, fail] = useState(""),
    [toast, notify] = useState(""),
    [loading, busy] = useState(false);
  const [dark, theme] = useState(false),
    [mobile, show] = useState(false),
    [compact, collapse] = useState(false);
  const [view, viewing] = useState(0),
    [metric, pick] = useState<Metric>("revenue"),
    [channel, filter] = useState(all),
    [period, range] = useState(30);
  const [initial, question] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function message(s: string) {
    notify(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => notify(""), 3400);
  }
  async function load() {
    fail("");
    try {
      const r = await fetch("/api/workspace");
      if (!r.ok) throw Error();
      set(await r.json());
    } catch {
      fail("Не удалось загрузить показатели. Проверьте подключение к серверу.");
    }
  }
  const run: Run = async (body, msg) => {
    if (loading) return false;
    busy(true);
    try {
      const r = await fetch("/api/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        message((await r.json()).error);
        return false;
      }
      if (body.action === "export") {
        const url = URL.createObjectURL(await r.blob()),
          link = document.createElement("a");
        link.href = url;
        link.download = "Nexora-" + body.period + "d.csv";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        message("Экспорт CSV готов");
      } else {
        set(await r.json());
        if (msg) message(msg);
      }
      return true;
    } catch {
      message("Не удалось выполнить действие. Повторите попытку.");
      return false;
    } finally {
      busy(false);
    }
  };
  useEffect(() => {
    theme(localStorage.getItem("nexora-theme") === "dark");
    function sync() {
      viewing(
        Math.max(
          0,
          nav.findIndex(([id]) => id === location.hash.slice(1)),
        ),
      );
      show(false);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") show(false);
    }
    sync();
    load();
    window.addEventListener("hashchange", sync);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("keydown", key);
    };
  }, []);
  function go(n: number, q = "") {
    question(q);
    show(false);
    viewing(n);
    location.hash = nav[n][0];
    window.scrollTo(0, 0);
  }
  if (error)
    return (
      <div className="loader">
        <strong>{error}</strong>
        <button className="primary" onClick={load}>
          Повторить
        </button>
      </div>
    );
  if (!w) return <Loading />;
  const a = calculate(w.rows, period, channel);
  const me = w.members.find((m) => m.id === w.actor)!,
    write = me.role !== "viewer";
  const props = { w, a, run, write };
  const count = signals(w.rows).filter((s) => !w.seen.includes(s.id)).length;
  function inspect(s: string, k: Metric) {
    filter(s);
    pick(k);
    go(0);
  }
  return (
    <MotionConfig reducedMotion="user">
      <div
        className={
          "shell " +
          (dark ? "dark " : "") +
          (mobile ? "opened " : "") +
          (compact ? "compact" : "")
        }
      >
        {mobile && (
          <button
            className="shade"
            aria-label="Закрыть навигацию"
            onClick={() => show(false)}
          />
        )}
        <aside>
          <div className="brand">
            <svg viewBox="0 0 34 32" width="32" height="32" aria-hidden>
              <path
                d="M1 28V4L8 1l17 19V4l8-3v26l-7 4L9 12v13Z"
                fill="currentColor"
              />
              <path
                d="M1 28l8-3v-6l-8 3M25 14l8-3V5l-8 3"
                fill="#fff"
                opacity=".26"
              />
            </svg>
            <strong>Nexora</strong>
            <button
              className="mobileOnly"
              onClick={() => show(false)}
              aria-label="Закрыть"
            >
              <X />
            </button>
          </div>
          <button className="workspace" onClick={() => go(5)}>
            <i>
              <Layers3 size={19} />
            </i>
            <div>
              Forma Studio<small>Команда · {w.members.length}</small>
            </div>
            <ChevronsUpDown size={16} />
          </button>
          <nav>
            {nav.map(([id, label, Icon], i) => (
              <div key={id}>
                {(i === 0 || i === 4) && (
                  <small>{i ? "Пространство" : "Аналитика"}</small>
                )}
                <button
                  aria-current={view === i ? "page" : undefined}
                  className={view === i ? "current" : ""}
                  onClick={() => go(i)}
                >
                  <Icon size={18} />
                  {label}
                  {i === 4 && count > 0 && <em>{count}</em>}
                  {i === 3 && <span className="aiBadge">AI</span>}
                </button>
              </div>
            ))}
          </nav>
          <div className="bottom">
            <div className="demo">
              <i />
              Демо-данные<small>Срез на 12 декабря 2026</small>
            </div>
            <button className="user" onClick={() => go(5)}>
              <span className="avatar">{initials(me.name)}</span>
              <div>
                {me.name}
                <small>{roles[me.role]}</small>
              </div>
              <ChevronRight size={15} />
            </button>
          </div>
        </aside>
        <main>
          <header>
            <div className="flex items-center gap-3">
              <button
                className="icon mobileOnly"
                aria-label="Меню"
                onClick={() => show(true)}
              >
                <Menu size={21} />
              </button>
              <button
                className="icon desk"
                aria-label="Боковая панель"
                onClick={() => collapse(!compact)}
              >
                <PanelLeft size={18} />
              </button>
              <span className="desk crumb">
                Forma Studio <ChevronRight size={14} />
              </span>
              <b>{nav[view][1]}</b>
            </div>
            <div className="flex items-center gap-2">
              <button
                className="icon"
                aria-label="Сменить тему"
                onClick={() => {
                  theme(!dark);
                  localStorage.setItem("nexora-theme", dark ? "light" : "dark");
                }}
              >
                {dark ? <Sun size={19} /> : <Moon size={18} />}
              </button>
              <button
                className="icon bell"
                aria-label={"Сигналы " + count}
                onClick={() => go(4)}
              >
                <Bell size={19} />
                {count > 0 && <i />}
              </button>
              <span className="divider" />
              <button
                aria-label="Профиль"
                className="avatar"
                onClick={() => go(5)}
              >
                {initials(me.name)}
              </button>
            </div>
          </header>
          <motion.div
            key={view}
            className="content"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.26 }}
          >
            <div className="heading">
              <div>
                <h1>{titles[view]}</h1>
                {view === 0 && (
                  <small>Демо-данные · Сравнение с предыдущим периодом</small>
                )}
              </div>
              {[0, 1, 3].includes(view) && (
                <div className="actions">
                  <label className="btn pick">
                    <CalendarDays size={16} />
                    {a.start} — {a.end}
                    <ChevronDown size={14} />
                    <select
                      aria-label="Период"
                      value={period}
                      onChange={(e) => range(Number(e.target.value))}
                    >
                      {periods.map((n) => (
                        <option key={n} value={n}>
                          {n} дней
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="btn pick">
                    {channel}
                    <ChevronDown size={14} />
                    <select
                      aria-label="Канал"
                      value={channel}
                      onChange={(e) => filter(e.target.value)}
                    >
                      {[all, ...sources].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  {write && view === 0 && (
                    <button
                      className="primary"
                      aria-label="Экспорт CSV"
                      onClick={() =>
                        run({
                          action: "export",
                          channel,
                          period,
                          metrics: keys,
                        })
                      }
                    >
                      <Download size={16} />
                      Экспорт
                    </button>
                  )}
                </div>
              )}
            </div>
            {view === 0 && (
              <div className="stack">
                <Cards a={a} selected={metric} pick={pick} />
                <div className="middle">
                  <Graph a={a} metric={metric} />
                  <Insight a={a} open={() => go(3, "Прогноз на неделю")} />
                </div>
                <div className="lower">
                  <Channels a={a} pick={(s) => inspect(s, "revenue")} />
                  <Alerts {...props} more={() => go(4)} inspect={inspect} />
                </div>
              </div>
            )}
            {view === 1 && (
              <div className="stack">
                <div className="middle">
                  <Graph metric="revenue" a={a} forecast />
                  <Insight a={a} open={() => go(3, "Прогноз на неделю")} />
                </div>
                <article className="panel preview">
                  <h2>Планирование выручки</h2>
                  <p>
                    Оценка на основе линейного тренда. Диапазон показывает
                    отклонение на одну стандартную ошибку остатков. Это ориентир
                    для планирования, а не гарантия продаж.
                  </p>
                  <div className="scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Дата</th>
                          <th>Нижний ориентир</th>
                          <th>Прогноз</th>
                          <th>Верхний ориентир</th>
                        </tr>
                      </thead>
                      <tbody>
                        {a.future.map((d) => (
                          <tr key={d.label}>
                            <td>{d.label}</td>
                            {[d.band[0], d.predicted, d.band[1]].map((n, i) => (
                              <td key={i}>
                                {Math.round(n).toLocaleString("ru-RU")} ₽
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </article>
              </div>
            )}
            {view === 2 && <Reports {...props} />}
            {view === 3 && (
              <Assistant {...props} initial={initial} key={channel + period} />
            )}
            {view === 4 && <Alerts {...props} inspect={inspect} />}
            {view === 5 && <Team {...props} />}
          </motion.div>
        </main>
        {toast && (
          <div role="status" className="notice">
            {toast}
          </div>
        )}
        {loading && <div className="progress" />}
      </div>
    </MotionConfig>
  );
}
