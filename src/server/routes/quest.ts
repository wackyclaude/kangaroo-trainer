import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Db } from "../db/client.js";
import { THEME_KEYS, type Theme } from "../../shared/themes.js";
import { BOOSTS } from "../../shared/boosts.js";
import { requireUser } from "./guards.js";
import { profileSettings } from "../practice/contest.js";
import { mistakesList, questView, recordBoost, startBoostPractice, startRetry } from "../quest/store.js";

/** The "Today" experience (wizBRAIN): a student's own; the admin may read any student's. */
export async function questRoutes(app: FastifyInstance, deps: { db: Db }): Promise<void> {
  const { db } = deps;
  const brainOn = (id: number) => profileSettings(db, id)?.contests.includes("brain") ?? false;
  const ThemeParam = z.object({ theme: z.enum(THEME_KEYS as [Theme, ...Theme[]]) });

  const who = (req: import("fastify").FastifyRequest, reply: import("fastify").FastifyReply) => {
    const user = requireUser(req, reply);
    if (!user) return null;
    const q = z.object({ profileId: z.coerce.number().int().positive().optional() }).safeParse(req.query);
    const id = user.role === "parent" ? (q.success ? q.data.profileId : undefined) : user.id;
    if (!id) {
      reply.code(400).send({ error: "invalid", message: "Pick a student." });
      return null;
    }
    if (!brainOn(id)) {
      reply.code(403).send({ error: "contest_off", message: "wizBRAIN isn't turned on for this profile." });
      return null;
    }
    return { user, id };
  };
  const studentOnly = (req: import("fastify").FastifyRequest, reply: import("fastify").FastifyReply) => {
    const w = who(req, reply);
    if (!w) return null;
    if (w.user.role !== "student") {
      reply.code(403).send({ error: "student_only", message: "Only students can do this." });
      return null;
    }
    return w;
  };

  app.get("/api/quest", async (req, reply) => {
    const w = who(req, reply);
    if (!w) return;
    const v = questView(db, w.id);
    if (!v) return reply.code(404).send({ error: "not_found", message: "That student doesn't exist." });
    return v;
  });

  app.get("/api/quest/mistakes", async (req, reply) => {
    const w = who(req, reply);
    if (!w) return;
    return mistakesList(db, w.id);
  });

  app.post("/api/quest/retry", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (req, reply) => {
    const w = studentOnly(req, reply);
    if (!w) return;
    const b = z.object({ questionIds: z.array(z.string().max(40)).max(100).optional() }).safeParse(req.body ?? {});
    if (!b.success) return reply.code(400).send({ error: "invalid", message: "Bad request." });
    const r = startRetry(db, w.id, b.data.questionIds ?? null);
    if ("error" in r) return reply.code(404).send({ error: "none", message: r.error });
    return reply.code(201).send(r);
  });

  app.post("/api/quest/boost/:theme/practice", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (req, reply) => {
    const w = studentOnly(req, reply);
    if (!w) return;
    const p = ThemeParam.safeParse(req.params);
    if (!p.success || !BOOSTS[p.data.theme]) return reply.code(404).send({ error: "not_found", message: "No Boost for that theme." });
    const r = startBoostPractice(db, w.id, p.data.theme);
    if ("error" in r) return reply.code(404).send({ error: "none", message: r.error });
    return reply.code(201).send(r);
  });

  app.post("/api/quest/boost/:theme/done", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (req, reply) => {
    const w = studentOnly(req, reply);
    if (!w) return;
    const p = ThemeParam.safeParse(req.params);
    const b = z.object({ right: z.number().int().min(0).max(10), of: z.number().int().min(1).max(10) }).safeParse(req.body);
    if (!p.success || !BOOSTS[p.data.theme] || !b.success || b.data.right > b.data.of) return reply.code(400).send({ error: "invalid", message: "Bad request." });
    recordBoost(db, w.id, p.data.theme, b.data.right, b.data.of);
    return { ok: true };
  });
}
