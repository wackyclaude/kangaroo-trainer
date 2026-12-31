import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { and, count, eq } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { profile, profilePhoto } from "../db/schema.js";
import { hashPin, isValidPin } from "../auth/pin.js";
import { endAllSessionsFor, photoUrl } from "../auth/session.js";
import { cleanPhoto, PHOTO_MAX_BYTES, PhotoError } from "../auth/photo.js";
import { AVATARS, MAX_STUDENTS } from "../../shared/types.js";
import { requireParent, requireUser } from "./guards.js";
import { contestsOf, olympiadOf } from "../practice/contest.js";

const Nickname = z.string().trim().min(1).max(20).regex(/^[\p{L}\p{N} _'-]+$/u);
const thisYear = new Date().getFullYear();
const Details = z.object({
  nickname: Nickname,
  avatar: z.enum(AVATARS),
  grade: z.string().trim().max(20).nullable(),
  birthYear: z.number().int().min(thisYear - 25).max(thisYear - 3).nullable(),
});

const isUniqueViolation = (e: unknown) => String((e as { code?: string })?.code ?? e).includes("SQLITE_CONSTRAINT");

export async function profileRoutes(app: FastifyInstance, deps: { db: Db }): Promise<void> {
  const { db } = deps;
  const idParam = z.object({ id: z.coerce.number().int().positive() });

  // Parent creates a student profile.
  app.post("/api/profiles", async (req, reply) => {
    if (!requireParent(req, reply)) return;
    const body = Details.extend({ pin: z.string() }).safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "invalid", message: "Please check the nickname, avatar and details." });
    if (!isValidPin("student", body.data.pin)) {
      return reply.code(400).send({ error: "weak_pin", message: "A student PIN is exactly 4 digits." });
    }
    const students = db.select({ n: count() }).from(profile).where(eq(profile.role, "student")).get()?.n ?? 0;
    if (students >= MAX_STUDENTS) {
      return reply.code(409).send({ error: "limit", message: `There can be at most ${MAX_STUDENTS} student profiles.` });
    }
    try {
      const row = db
        .insert(profile)
        .values({
          nickname: body.data.nickname,
          avatar: body.data.avatar,
          grade: body.data.grade,
          birthYear: body.data.birthYear,
          role: "student",
          pinHash: await hashPin(body.data.pin),
          createdAt: Date.now(),
        })
        .returning({ id: profile.id })
        .get();
      return reply.code(201).send({ id: row.id });
    } catch (e) {
      if (isUniqueViolation(e)) return reply.code(409).send({ error: "taken", message: "That nickname is already used." });
      throw e;
    }
  });

  // Parent edits a profile's details (including their own).
  app.patch("/api/profiles/:id", async (req, reply) => {
    if (!requireParent(req, reply)) return;
    const params = idParam.safeParse(req.params);
    const body = Details.partial().extend({ askAi: z.boolean().optional(), quest: z.boolean().optional() }).safeParse(req.body);
    if (!params.success || !body.success) return reply.code(400).send({ error: "invalid", message: "Please check the details." });
    try {
      const res = db.update(profile).set(body.data).where(eq(profile.id, params.data.id)).run();
      if (res.changes === 0) return reply.code(404).send({ error: "no_profile", message: "That profile doesn't exist." });
      return { ok: true };
    } catch (e) {
      if (isUniqueViolation(e)) return reply.code(409).send({ error: "taken", message: "That nickname is already used." });
      throw e;
    }
  });

  // Parent sets a new PIN for a profile. Also unlocks it and signs it out everywhere.
  app.post("/api/profiles/:id/pin", { config: { rateLimit: { max: 20, timeWindow: "1 minute" } } }, async (req, reply) => {
    if (!requireParent(req, reply)) return;
    const params = idParam.safeParse(req.params);
    const body = z.object({ pin: z.string() }).safeParse(req.body);
    if (!params.success || !body.success) return reply.code(400).send({ error: "invalid", message: "Please type a PIN." });
    const p = db.select().from(profile).where(eq(profile.id, params.data.id)).get();
    if (!p) return reply.code(404).send({ error: "no_profile", message: "That profile doesn't exist." });
    if (!isValidPin(p.role, body.data.pin)) {
      const rule = p.role === "parent" ? "6 to 12 digits" : "exactly 4 digits";
      return reply.code(400).send({ error: "weak_pin", message: `This PIN needs ${rule}.` });
    }
    db.update(profile)
      .set({ pinHash: await hashPin(body.data.pin), failedAttempts: 0, lockedUntil: null })
      .where(eq(profile.id, p.id))
      .run();
    if (p.id !== req.user?.id) endAllSessionsFor(db, p.id);
    return { ok: true };
  });

  // Parent deletes a student profile and all its practice data.
  app.delete("/api/profiles/:id", async (req, reply) => {
    if (!requireParent(req, reply)) return;
    const params = idParam.safeParse(req.params);
    if (!params.success) return reply.code(400).send({ error: "invalid", message: "Unknown profile." });
    const res = db
      .delete(profile)
      .where(and(eq(profile.id, params.data.id), eq(profile.role, "student")))
      .run();
    if (res.changes === 0) return reply.code(404).send({ error: "no_profile", message: "No student profile with that id." });
    return { ok: true };
  });

  // Parent view: full details for every profile.
  app.get("/api/admin/profiles", async (req, reply) => {
    if (!requireParent(req, reply)) return;
    const now = Date.now();
    return db
      .select()
      .from(profile)
      .orderBy(profile.role, profile.id)
      .all()
      .map((p) => ({
        id: p.id,
        nickname: p.nickname,
        avatar: p.avatar,
        photo: photoUrl(p),
        role: p.role,
        grade: p.grade,
        birthYear: p.birthYear,
        locked: (p.lockedUntil ?? 0) > now,
        contests: contestsOf(p),
        olympiad: olympiadOf(p),
        askAi: p.askAi,
        quest: p.quest,
      }));
  });

  // ---- Profile pictures ----

  // Anyone signed in picks their own emoji avatar. Picking one also removes an uploaded picture.
  const AvatarBody = z.object({ avatar: z.enum(AVATARS) }).strict();
  app.put("/api/me/avatar", async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const body = AvatarBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: "invalid", message: "Pick one of the avatars." });
    db.transaction((tx) => {
      tx.delete(profilePhoto).where(eq(profilePhoto.profileId, u.id)).run();
      tx.update(profile).set({ avatar: body.data.avatar, photoAt: null }).where(eq(profile.id, u.id)).run();
    });
    return { avatar: body.data.avatar, photo: null };
  });

  // Anyone signed in uploads their own picture: a 256×256 PNG, cleaned and re-encoded here.
  const PhotoBody = z.object({ image: z.string().max(Math.ceil((PHOTO_MAX_BYTES * 4) / 3) + 64) }).strict();
  app.put(
    "/api/me/photo",
    { bodyLimit: 1024 * 1024, config: { rateLimit: { max: 10, timeWindow: "1 minute" } } },
    async (req, reply) => {
      const u = requireUser(req, reply);
      if (!u) return;
      const body = PhotoBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ error: "invalid", message: "That picture couldn't be read." });
      let png: Buffer;
      try {
        png = cleanPhoto(body.data.image);
      } catch (e) {
        if (e instanceof PhotoError) return reply.code(400).send({ error: "bad_picture", message: e.message });
        throw e;
      }
      const at = Date.now();
      db.transaction((tx) => {
        tx.insert(profilePhoto).values({ profileId: u.id, png }).onConflictDoUpdate({ target: profilePhoto.profileId, set: { png } }).run();
        tx.update(profile).set({ photoAt: at }).where(eq(profile.id, u.id)).run();
      });
      return { photo: photoUrl({ id: u.id, photoAt: at }) };
    },
  );

  // Removes a picture: your own, or (admin) a student's.
  const removePhoto = (id: number) =>
    db.transaction((tx) => {
      tx.delete(profilePhoto).where(eq(profilePhoto.profileId, id)).run();
      tx.update(profile).set({ photoAt: null }).where(eq(profile.id, id)).run();
    });
  app.delete("/api/me/photo", async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    removePhoto(u.id);
    return { photo: null };
  });
  app.delete("/api/profiles/:id/photo", async (req, reply) => {
    if (!requireParent(req, reply)) return;
    const params = idParam.safeParse(req.params);
    if (!params.success) return reply.code(400).send({ error: "invalid", message: "Unknown profile." });
    removePhoto(params.data.id);
    return { photo: null };
  });

  // The picture itself: only for that student and the parent, never before signing in.
  app.get("/api/profiles/:id/photo", async (req, reply) => {
    const u = requireUser(req, reply);
    if (!u) return;
    const params = idParam.safeParse(req.params);
    if (!params.success) return reply.code(400).send({ error: "invalid", message: "Unknown profile." });
    if (u.role !== "parent" && u.id !== params.data.id) return reply.code(403).send({ error: "not_yours", message: "That picture is private." });
    const row = db.select().from(profilePhoto).where(eq(profilePhoto.profileId, params.data.id)).get();
    if (!row) return reply.code(404).send({ error: "no_picture", message: "No picture." });
    return reply
      .header("Cache-Control", "private, max-age=31536000, immutable")
      .header("X-Content-Type-Options", "nosniff")
      .header("Content-Security-Policy", "default-src 'none'")
      .type("image/png")
      .send(row.png);
  });
}
