import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaPGlite } from "pglite-prisma-adapter";
import { PGlite } from "@electric-sql/pglite";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { seed, all, keys } from "./analytics";
const g = globalThis as typeof globalThis & { nexora?: Promise<PrismaClient> };
async function connect() {
  let db: PrismaClient;
  if (process.env.NEXORA_DRIVER === "pg") {
    if (!process.env.DATABASE_URL) throw Error("DATABASE_URL missing");
    db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
    });
  } else {
    const dir = path.join(process.cwd(), ".local");
    await mkdir(dir, { recursive: true });
    const local = new PGlite(
      path.join(dir, process.env.NEXORA_TEST === "1" ? "test" : "demo"),
    );
    await local.exec(
      await readFile(
        path.join(process.cwd(), "prisma/migrations/0001_init/migration.sql"),
        "utf8",
      ),
    );
    const adapter = new PrismaPGlite(local);
    db = new PrismaClient({ adapter: adapter as unknown as PrismaPg });
  }
  if ((await db.member.count()) === 0) {
    await db.$transaction(
      async (tx) => {
        await tx.member.createMany({
          data: [
            {
              id: "owner",
              name: "Алексей Климов",
              email: "owner@example.test",
              role: "owner",
            },
            {
              id: "editor",
              name: "Ева Волкова",
              email: "eva@example.test",
              role: "editor",
            },
            {
              id: "viewer",
              name: "Марк Левин",
              email: "mark@example.test",
              role: "viewer",
            },
          ],
        });
        await tx.daily.createMany({ data: seed() });
        await tx.report.create({
          data: {
            title: "Финансовая сводка",
            channel: all,
            period: 30,
            metrics: keys,
          },
        });
      },
      { timeout: 20000 },
    );
  }
  return db;
}
export function database() {
  return (g.nexora ??= connect().catch((e) => {
    g.nexora = undefined;
    throw e;
  }));
}
