import { useState, useRef, useEffect } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  ArrowDownRight,
  Trash2,
  CheckCheck,
  ChevronRight,
  Download,
  FileText,
  Sparkles,
  Plus,
} from "lucide-react";
import {
  type Workspace,
  type Analysis,
  type Report,
  type Metric,
  metrics,
  calculate,
  signals,
  keys,
  date,
  roles,
  change,
  value,
  all,
  sources,
  periods,
} from "../lib/analytics";
import { answer } from "../lib/analyst";
import { Graph } from "./charts";
export type Run = (
  body: Record<string, unknown>,
  success?: string,
) => Promise<boolean>;
export type Props = { w: Workspace; a: Analysis; run: Run; write: boolean };
export function Assistant({
  a,
  w,
  initial,
}: {
  a: Analysis;
  w: Workspace;
  initial: string;
}) {
  const [messages, set] = useState(() =>
    initial ? [{ q: initial, text: answer(initial, a, w.rows) }] : [],
  );
  const [input, edit] = useState(""),
    [pending, setPending] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [messages]);
  async function ask(q: string) {
    if (!q.trim() || pending) return;
    edit("");
    let text = answer(q, a, w.rows);
    if (w.generative) {
      setPending(true);
      try {
        const r = await fetch("/api/workspace", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "ask",
            period: a.period,
            channel: a.channel,
            q,
          }),
        });
        if (!r.ok) throw Error();
        const res = await r.json();
        text =
          (res.mode === "llm"
            ? "Ответ модели · "
            : "Модель недоступна. Локальный анализ · ") + res.text;
      } catch {
        text = "Модель недоступна. Локальный анализ · " + text;
      } finally {
        setPending(false);
      }
    }
    set([...messages, { q, text }]);
  }
  return (
    <div className="duo">
      <article className="panel chat">
        <div className="flex items-center gap-2">
          <Sparkles size={20} color="var(--violet)" />
          <h2>Nexora AI</h2>
        </div>
        <small>
          {w.generative ? "Локальная языковая модель" : "Локальный анализ"} ·{" "}
          {a.channel} · {a.start} — {a.end}
        </small>
        <div className="thread" ref={log} aria-live="polite">
          <div className="reply">{answer("Сводка", a, w.rows)}</div>
          {messages.map((m, i) => (
            <div key={i}>
              <div className="question">{m.q}</div>
              <div className="reply">{m.text}</div>
            </div>
          ))}
        </div>
        {pending && <small role="status">Анализирую данные…</small>}
        <div className="flex flex-wrap gap-2">
          {[
            "Прогноз на неделю",
            "Какой канал лидирует?",
            "Где аномалии?",
            "Какая маржа?",
          ].map((q) => (
            <button key={q} className="pill" onClick={() => ask(q)}>
              {q}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
          className="ask"
        >
          <input
            placeholder="Спросите о показателях…"
            aria-label="Ваш вопрос"
            maxLength={300}
            value={input}
            onChange={(e) => edit(e.target.value)}
          />
          <button
            className="primary"
            aria-label="Отправить"
            disabled={pending || !input.trim()}
          >
            <ArrowUp size={18} />
          </button>
        </form>
        <small>
          {w.generative
            ? "Сверяйте ответы модели с данными отчёта."
            : "Распознаю темы по ключевым фразам."}{" "}
          При смене фильтра диалог начнётся заново.
        </small>
      </article>
      <div className="stack">
        <Graph metric="revenue" a={a} forecast />
        <article className="panel">
          <h2>Как читать прогноз</h2>
          <p>
            Линия показывает линейный тренд за {a.period} дн. Зона вокруг неё
            отражает типичный разброс дневной выручки относительно тренда.
            Прогноз не учитывает будущие акции.
          </p>
        </article>
      </div>
    </div>
  );
}
export function Reports({ a, w, run, write }: Props) {
  const [draft, set] = useState<Report>({
    id: "",
    title: "",
    period: a.period,
    channel: a.channel,
    metrics: keys,
  });
  const [deleting, confirm] = useState("");
  const preview = calculate(w.rows, draft.period, draft.channel);
  function toggle(k: Metric) {
    set({
      ...draft,
      id: "",
      metrics: draft.metrics.includes(k)
        ? draft.metrics.filter((m) => m !== k)
        : [...draft.metrics, k],
    });
  }
  return (
    <div className="builder">
      <div className="stack">
        <form
          className="panel stack"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run({ ...draft, action: "report" }, "Отчёт сохранён"))
              set({ ...draft, title: "", id: "" });
          }}
        >
          <h2>Конструктор</h2>
          <label>
            Название
            <input
              required
              maxLength={60}
              placeholder="Например, продажи за месяц"
              value={draft.title}
              onChange={(e) => set({ ...draft, title: e.target.value })}
            />
          </label>
          <div className="flex gap-2">
            <label className="grow">
              Период
              <select
                value={draft.period}
                onChange={(e) =>
                  set({ ...draft, period: Number(e.target.value) })
                }
              >
                {periods.map((n) => (
                  <option key={n} value={n}>
                    {n} дней
                  </option>
                ))}
              </select>
            </label>
            <label className="grow">
              Канал
              <select
                value={draft.channel}
                onChange={(e) => set({ ...draft, channel: e.target.value })}
              >
                {[all, ...sources].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          <fieldset>
            <legend>Показатели</legend>
            {keys.map((k) => (
              <label key={k} className="check">
                <input
                  type="checkbox"
                  checked={draft.metrics.includes(k)}
                  onChange={() => toggle(k)}
                />
                {metrics[k]}
              </label>
            ))}
          </fieldset>
          {write ? (
            <button
              className="primary"
              disabled={!draft.metrics.length || !draft.title.trim()}
            >
              <Plus size={16} />
              Сохранить как новый
            </button>
          ) : (
            <small>Только просмотр</small>
          )}
        </form>
        <article className="panel">
          <h2>Сохранённые · {w.reports.length}</h2>
          {w.reports.map((r) => (
            <div key={r.id} className="saved">
              <button
                onClick={() => {
                  set(r);
                  confirm("");
                }}
              >
                <FileText size={16} />
                {r.title}
              </button>
              {write &&
                (deleting === r.id ? (
                  <div className="flex gap-2">
                    <button
                      className="danger"
                      onClick={async () => {
                        if (
                          await run(
                            { action: "delete", id: r.id },
                            "Отчёт удалён",
                          )
                        )
                          confirm("");
                      }}
                    >
                      Удалить
                    </button>
                    <button onClick={() => confirm("")}>Отмена</button>
                  </div>
                ) : (
                  <button
                    aria-label={"Удалить " + r.title}
                    onClick={() => confirm(r.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                ))}
            </div>
          ))}
          {!w.reports.length && <p>Здесь появятся сохранённые отчёты.</p>}
        </article>
      </div>
      <article className="panel preview">
        <div className="flex items-center justify-between gap-2">
          <h2>{draft.title || "Предпросмотр"}</h2>
          {write && (
            <button
              className="btn"
              disabled={!draft.metrics.length}
              onClick={() => run({ ...draft, action: "export" })}
            >
              <Download size={15} />
              CSV
            </button>
          )}
        </div>
        <small>
          {draft.channel} · {preview.start} — {preview.end}
        </small>
        {draft.metrics.length ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Дата</th>
                  {draft.metrics.map((k) => (
                    <th key={k}>{metrics[k]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Итого</td>
                  {draft.metrics.map((k) => (
                    <td key={k}>{value(preview.now[k], k)}</td>
                  ))}
                </tr>
                {[...preview.data].reverse().map((d) => (
                  <tr key={d.day}>
                    <td>{d.label}</td>
                    {draft.metrics.map((k) => (
                      <td key={k}>{value(d[k], k)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>Выберите хотя бы один показатель.</p>
        )}
      </article>
    </div>
  );
}
export function Team({ w, run }: Props) {
  const owner = w.actor === "owner";
  return (
    <div className="stack">
      <article className="panel stack">
        <div className="flex justify-between items-center flex-wrap gap-3">
          <h2>Участники · {w.members.length}</h2>
          <label className="actor">
            Демо-режим
            <select
              value={w.actor}
              onChange={(e) =>
                run({ action: "switch", id: e.target.value }, "Профиль изменён")
              }
            >
              {w.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} · {roles[m.role]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {w.members.map((m) => (
          <div className="person" key={m.id}>
            <span className="avatar">{initials(m.name)}</span>
            <div className="grow">
              <b>
                {m.name}
                {m.id === w.actor ? " · Вы" : ""}
              </b>
              <small>{m.email}</small>
            </div>
            {owner && m.role !== "owner" ? (
              <select
                aria-label={"Роль " + m.name}
                value={m.role}
                onChange={(e) =>
                  run(
                    { action: "role", id: m.id, role: e.target.value },
                    "Права обновлены",
                  )
                }
              >
                <option value="editor">Аналитик</option>
                <option value="viewer">Наблюдатель</option>
              </select>
            ) : (
              <span>{roles[m.role]}</span>
            )}
          </div>
        ))}
        <small>
          Владелец управляет доступом. Аналитик может сохранять отчёты,
          экспортировать данные и отмечать сигналы. Наблюдателю доступен
          просмотр и анализ.
        </small>
      </article>
      {owner && (
        <form
          className="panel stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            if (
              await run(
                { action: "member", ...Object.fromEntries(new FormData(f)) },
                "Участник добавлен",
              )
            )
              f.reset();
          }}
        >
          <h2>Добавить участника</h2>
          <div className="addTeam">
            <label>
              Имя
              <input
                required
                name="name"
                maxLength={52}
                placeholder="Имя и фамилия"
              />
            </label>
            <label>
              Демо-почта
              <input
                required
                name="email"
                type="email"
                maxLength={120}
                placeholder="name@example.test"
              />
            </label>
            <label>
              Права
              <select name="role">
                <option value="viewer">Наблюдатель</option>
                <option value="editor">Аналитик</option>
              </select>
            </label>
            <button className="primary">
              <Plus size={16} />
              Добавить
            </button>
          </div>
          <small>
            Используйте вымышленные данные. Письмо не отправляется. Для проверки
            прав выберите профиль в демо-режиме.
          </small>
        </form>
      )}
    </div>
  );
}
export function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();
}
export function Alerts({
  w,
  run,
  write,
  more,
  inspect,
}: Props & {
  more?: () => void;
  inspect: (channel: string, k: Metric) => void;
}) {
  const list = signals(w.rows),
    unread = list.filter((d) => !w.seen.includes(d.id));
  return (
    <article className="panel signals">
      <div className="flex justify-between gap-2 items-center flex-wrap">
        <h2>{more ? "Последние сигналы" : "Отклонения за 7 дней"}</h2>
        {more ? (
          <button className="link" onClick={more}>
            Все сигналы <ChevronRight size={14} />
          </button>
        ) : write && unread.length > 0 ? (
          <button
            className="btn"
            onClick={() =>
              run(
                { action: "seen", ids: unread.map((d) => d.id) },
                "Все сигналы прочитаны",
              )
            }
          >
            <CheckCheck size={16} />
            Прочитать все
          </button>
        ) : null}
      </div>
      {!more && (
        <p>
          База сравнения — предыдущие 14 дней по каналу. Порог для роста
          расходов составляет 35%, для падения конверсии 25%, для изменения
          выручки 30%.
        </p>
      )}
      {list.slice(0, more ? 3 : undefined).map((s) => {
        const Arrow = s.diff > 0 ? ArrowUpRight : ArrowDownRight,
          read = w.seen.includes(s.id);
        return (
          <div key={s.id} className="event">
            <button onClick={() => inspect(s.channel, s.key)}>
              <span className={"symbol " + s.key}>
                <Arrow size={19} />
              </span>
              <div>
                <b>
                  {s.title} {!read && <i className="unread" />}
                </b>
                <small>
                  {s.channel} · {date(s.day)}
                  {!more &&
                    " · " +
                      value(s.current, s.key) +
                      " вместо " +
                      value(s.avg, s.key)}
                </small>
              </div>
              <strong
                className={
                  s.key === "revenue" && s.diff > 0 ? "good" : "danger"
                }
              >
                {change(s.diff)}
              </strong>
            </button>
            {!more && write && !read && (
              <button
                className="link"
                onClick={() =>
                  run({ action: "seen", ids: [s.id] }, "Сигнал прочитан")
                }
              >
                Прочитано
              </button>
            )}
          </div>
        );
      })}
      {!list.length && <p>Нет отклонений выше порога.</p>}
    </article>
  );
}
