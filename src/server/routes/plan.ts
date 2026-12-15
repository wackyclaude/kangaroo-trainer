import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { Db } from "../db/client.js";
import { THEME_KEYS, type Theme } from "../../shared/themes.js";
import { requireUser } from "./guards.js";
import { profileSettings } from "../practice/contest.js";
import { planState, startPlanSession, trapQuestion } from "../plan/store.js";

/** "My plan" (wizBRAIN): the student's own plan; the admin may look at any student's. */
export async function planRoutes(app: FastifyInstance, deps: { db: Db }): Promise<void> {
  const { db } = deps;
  const brainOn = (id: number) => profileSettings(db, id)?.contests.includes("brain") ?? false;

  app.get("/api/plan", async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;
    const q = z.object({ profileId: z.coerce.number().int().positive().optional() }).safeParse(req.query);
    if (!q.success) return reply.code(400).send({ error: "invalid", message: "Bad request." });
    const id = user.role === "parent" ? q.data.profileId : user.id;
    if (!id) return reply.code(400).send({ error: "invalid", message: "Pick a student." });
    if (!brainOn(id)) return reply.code(403).send({ error: "contest_off", message: "wizBRAIN isn't turned on for this profile. The admin can switch it on." });
    const st = planState(db, id);
    if (!st) return reply.code(404).send({ error: "not_found", message: "That student doesn't exist." });
    return st.view;
  });

  app.post("/api/plan/start", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;
    if (user.role !== "student") return reply.code(403).send({ error: "student_only", message: "Only students start plan sessions." });
    if (!brainOn(user.id)) return reply.code(403).send({ error: "contest_off", message: "wizBRAIN isn't turned on for this profile." });
    const r = startPlanSession(db, user.id);
    if ("error" in r) return reply.code(r.status).send({ error: "plan", message: r.error });
    return reply.code(201).send(r);
  });

  app.get("/api/plan/trap", async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;
    const q = z.object({ theme: z.enum(THEME_KEYS as [Theme, ...Theme[]]).optional() }).safeParse(req.query);
    if (!q.success) return reply.code(400).send({ error: "invalid", message: "Unknown theme." });
    const t = trapQuestion(db, user.id, q.data.theme ?? null);
    if (!t) return reply.code(404).send({ error: "not_found", message: "No trap question found." });
    return t;
  });
}
