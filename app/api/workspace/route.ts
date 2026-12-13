import { NextRequest, NextResponse } from "next/server";
import { infer } from "../../../lib/inference";
import { database } from "../../../lib/database";
import {
  sources,
  all,
  keys,
  periods,
  signals,
  calculate,
  csv,
  Metric,
} from "../../../lib/analytics";
export const dynamic = "force-dynamic";
class Invalid extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
function clean(v: unknown, max: number) {
  if (
    typeof v !== "string" ||
    !v.trim() ||
    v.trim().length > max ||
    /[\u0000-\u001f]/.test(v)
  )
    throw new Invalid("Проверьте длину и формат полей.");
  return v.trim();
}
async function handle(req: NextRequest) {
  try {
    const post = req.method === "POST";
    if (
      post &&
      ((req.headers.get("origin") &&
        new URL(req.headers.get("origin")!).host !== req.headers.get("host")) ||
        !req.headers.get("content-type")?.startsWith("application/json"))
    )
      throw new Invalid("Недопустимый запрос", 403);
    if (Number(req.headers.get("content-length")) > 8192)
      throw new Invalid("Слишком большой запрос", 413);
    const body = post ? await req.json().catch(() => null) : {};
    if (!body || typeof body !== "object")
      throw new Invalid("Проверьте формат запроса.");
    const db = await database();
    const actor =
      post && body.action === "switch"
        ? clean(body.id, 80)
        : req.cookies.get("nexora-demo")?.value || "owner";
    const me = await db.member.findUnique({ where: { id: actor } });
    if (!me) throw new Invalid("Участник не найден.", 404);
    const rows = await db.daily.findMany({
      orderBy: [{ day: "asc" }, { channel: "asc" }],
    });
    if (post && body.action !== "switch") {
      const { action } = body;
      if (action === "ask") {
        if (
          !periods.includes(body.period) ||
          ![all, ...sources].includes(body.channel)
        )
          throw new Invalid("Неверные фильтры.");
        return NextResponse.json(
          await infer(
            clean(body.q, 300),
            calculate(rows, body.period, body.channel),
            rows,
          ),
        );
      }
      if (
        (["member", "role"].includes(action) && me.role !== "owner") ||
        me.role === "viewer"
      )
        throw new Invalid("Недостаточно прав для этого действия.", 403);
      if (action === "member") {
        const name = clean(body.name, 52),
          email = clean(body.email, 120).toLowerCase();
        if (
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          !["viewer", "editor"].includes(body.role)
        )
          throw new Invalid("Проверьте e-mail и роль.");
        await db.member.create({ data: { name, email, role: body.role } });
      } else if (action === "role") {
        if (!["viewer", "editor"].includes(body.role))
          throw new Invalid("Недоступная роль.");
        const result = await db.member.updateMany({
          where: { id: clean(body.id, 80), role: { not: "owner" } },
          data: { role: body.role },
        });
        if (!result.count) throw new Invalid("Роль владельца изменить нельзя.");
      } else if (action === "seen") {
        const ids = signals(rows).map((s) => s.id);
        if (
          !Array.isArray(body.ids) ||
          !body.ids.length ||
          body.ids.length > 100 ||
          body.ids.some((id: string) => !ids.includes(id))
        )
          throw new Invalid("Нет такого события.");
        await db.seen.createMany({
          data: body.ids.map((event: string) => ({ event })),
          skipDuplicates: true,
        });
      } else if (action === "delete") {
        await db.report.delete({ where: { id: clean(body.id, 80) } });
      } else if (action === "report" || action === "export") {
        const { period, metrics, channel } = body;
        if (
          !periods.includes(period) ||
          ![all, ...sources].includes(channel) ||
          !Array.isArray(metrics) ||
          !metrics.length ||
          metrics.length > keys.length ||
          new Set(metrics).size !== metrics.length ||
          metrics.some((k) => !keys.includes(k))
        )
          throw new Invalid("Выберите период, канал и показатели.");
        if (action === "export")
          return new Response(
            csv(calculate(rows, period, channel), metrics as Metric[]),
            {
              headers: {
                "Content-Type": "text/csv; charset=utf-8",
                "Content-Disposition": "attachment; filename=nexora.csv",
                "Cache-Control": "no-store",
              },
            },
          );
        await db.report.create({
          data: { title: clean(body.title, 60), period, channel, metrics },
        });
      } else throw new Invalid("Действие не поддерживается.");
    }
    const members = await db.member.findMany({ orderBy: { created: "asc" } });
    const reports = await db.report.findMany({ orderBy: { created: "desc" } });
    const seen = (await db.seen.findMany()).map((r) => r.event);
    const res = NextResponse.json(
      {
        members,
        reports,
        seen,
        rows,
        actor,
        generative: Boolean(process.env.NEXORA_LOCAL_MODEL),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
    if (body.action === "switch")
      res.cookies.set("nexora-demo", actor, {
        httpOnly: true,
        sameSite: "strict",
        path: "/",
      });
    return res;
  } catch (e) {
    if (e instanceof Invalid)
      return NextResponse.json({ error: e.message }, { status: e.status });
    if (
      (e as { code?: string }).code === "P2002" ||
      (e as { cause?: { code?: string } }).cause?.code === "23505"
    )
      return NextResponse.json(
        { error: "Такой адрес уже есть в команде." },
        { status: 409 },
      );
    console.error(
      "Workspace error",
      (e as { code?: string }).code || "unknown",
    );
    return NextResponse.json(
      { error: "Не удалось получить данные. Повторите попытку." },
      { status: 500 },
    );
  }
}
export { handle as GET, handle as POST };
