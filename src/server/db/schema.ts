import { sqliteTable, text, integer, real, primaryKey, index, uniqueIndex, blob } from "drizzle-orm/sqlite-core";

export const profile = sqliteTable(
  "profile",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    nickname: text("nickname").notNull(),
    avatar: text("avatar").notNull(),
    role: text("role", { enum: ["student", "parent"] }).notNull(),
    grade: text("grade"),
    birthYear: integer("birth_year"),
    pinHash: text("pin_hash").notNull(),
    failedAttempts: integer("failed_attempts").notNull().default(0),
    lockedUntil: integer("locked_until"), // epoch ms
    // The school's contest day (YYYY-MM-DD), set by the parent; null = the first day of the contest window.
    contestDate: text("contest_date"),
    // What "100% ready" means: a projected score out of 120, set by the parent; null = 100.
    targetScore: integer("target_score"),
    // Contests turned on for this student; null = Kangaroo only.
    contests: text("contests", { mode: "json" }).$type<string[] | null>(),
    // Olympiad level range, stretch question, school day and target (see OlympiadSettings); null = defaults.
    olympiad: text("olympiad", { mode: "json" }).$type<Record<string, unknown> | null>(),
    // The look the student picked (classic, space, modern) and light/dark; null = classic, follow the device.
    theme: text("theme"),
    // Quiz buddy: roo | nova | pixel | kit | none (null = the theme decides); mode lively | quiet | off (null = lively).
    buddy: text("buddy"),
    buddyMode: text("buddy_mode"),
    appearance: text("appearance"),
    accent: text("accent"),
    compareGroup: text("compare_group"),
    // When the student last uploaded their own picture (epoch ms); null = they use the emoji avatar.
    photoAt: integer("photo_at"),
    // The admin lets this student open an "Ask AI" link (Gemini) under worked solutions.
    askAi: integer("ask_ai", { mode: "boolean" }).notNull().default(false),
    // The admin switched this student to the new "Today" experience (wizBRAIN).
    quest: integer("quest", { mode: "boolean" }).notNull().default(false),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [uniqueIndex("profile_nickname_uq").on(t.nickname)],
);

// A student's own profile picture: a 256×256 PNG, re-encoded on the server so no camera data (EXIF, GPS) is kept.
export const profilePhoto = sqliteTable("profile_photo", {
  profileId: integer("profile_id")
    .primaryKey()
    .references(() => profile.id, { onDelete: "cascade" }),
  png: blob("png", { mode: "buffer" }).notNull(),
});

// Sign-in sessions. Only a SHA-256 hash of the cookie token is stored.
export const loginSession = sqliteTable(
  "login_session",
  {
    tokenHash: text("token_hash").primaryKey(),
    profileId: integer("profile_id").notNull().references(() => profile.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull(),
    lastSeenAt: integer("last_seen_at").notNull(),
    expiresAt: integer("expires_at").notNull(),
  },
  (t) => [index("login_session_profile_idx").on(t.profileId)],
);

export const question = sqliteTable(
  "question",
  {
    id: text("id").primaryKey(), // e.g. wizSMART-2026-07 or dmo-2026-B2
    contest: text("contest", { enum: ["kangaroo", "olympiad"] }).notNull().default("kangaroo"),
    level: text("level").notNull(),
    year: integer("year").notNull(),
    number: integer("number").notNull(),
    questionsInPaper: integer("questions_in_paper").notNull(),
    tier: text("tier", { enum: ["warm-up", "core", "challenge"] }).notNull(),
    focusPrimary: text("focus_primary").notNull(),
    focusSecondary: text("focus_secondary"),
    answer: text("answer").notNull(),
    imagePath: text("image_path").notNull(),
    text: text("text").notNull(),
    hintEn: text("hint_en"),
    solutionEn: text("solution_en"),
    solutionSteps: text("solution_steps", { mode: "json" }).$type<string[] | null>(),
    voidNote: text("void_note"),
    // Olympiad: part A (choice) or B (exact answer), points, how the answer is checked, class stats, level 1–5.
    part: text("part", { enum: ["A", "B"] }),
    points: integer("points"),
    answerType: text("answer_type").notNull().default("choice"),
    answerSpec: text("answer_spec", { mode: "json" }).$type<import("../../shared/types.js").AnswerSpec | null>(),
    answerUnit: text("answer_unit"),
    stats: text("stats", { mode: "json" }).$type<import("../../shared/types.js").ClassStats | null>(),
    difficulty: integer("difficulty"),
    officialPath: text("official_path"),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [index("question_year_idx").on(t.level, t.year, t.number), index("question_focus_idx").on(t.focusPrimary), index("question_contest_idx").on(t.contest, t.year)],
);

export const practiceSession = sqliteTable(
  "practice_session",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id").notNull().references(() => profile.id, { onDelete: "cascade" }),
    mode: text("mode", { enum: ["paper", "focus", "mistakes", "smart"] }).notNull(),
    contest: text("contest", { enum: ["kangaroo", "brain", "olympiad"] }).notNull().default("kangaroo"),
    settings: text("settings", { mode: "json" }).notNull(),
    paperYear: integer("paper_year"),
    startedAt: integer("started_at").notNull(),
    endedAt: integer("ended_at"),
    score: real("score"),
    maxScore: real("max_score"),
  },
  (t) => [index("practice_session_profile_idx").on(t.profileId, t.startedAt)],
);

export const sessionQuestion = sqliteTable(
  "session_question",
  {
    sessionId: integer("session_id").notNull().references(() => practiceSession.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    questionId: text("question_id").notNull().references(() => question.id),
  },
  (t) => [primaryKey({ columns: [t.sessionId, t.position] })],
);

// One row per submitted answer. Rows are only ever added, never changed.
export const attempt = sqliteTable(
  "attempt",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sessionId: integer("session_id").references(() => practiceSession.id, { onDelete: "cascade" }),
    profileId: integer("profile_id").notNull().references(() => profile.id, { onDelete: "cascade" }),
    questionId: text("question_id").notNull().references(() => question.id),
    choice: text("choice"), // A–E, or null for "don't know"
    correct: integer("correct", { mode: "boolean" }).notNull(),
    timeMs: integer("time_ms"),
    hintUsed: integer("hint_used", { mode: "boolean" }).notNull().default(false),
    flagged: integer("flagged", { mode: "boolean" }).notNull().default(false),
    // Usage stats: drew on the scratch pad for this question; how often the pick changed before Check.
    scratchUsed: integer("scratch_used", { mode: "boolean" }).notNull().default(false),
    pickChanges: integer("pick_changes").notNull().default(0),
    source: text("source", { enum: ["app", "paper"] }).notNull().default("app"),
    answeredAt: integer("answered_at").notNull(),
  },
  (t) => [index("attempt_profile_idx").on(t.profileId, t.answeredAt), index("attempt_question_idx").on(t.questionId)],
);

export const reviewItem = sqliteTable(
  "review_item",
  {
    profileId: integer("profile_id").notNull().references(() => profile.id, { onDelete: "cascade" }),
    questionId: text("question_id").notNull().references(() => question.id),
    box: integer("box").notNull(),
    dueAt: integer("due_at").notNull(),
    streak: integer("streak").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.profileId, t.questionId] })],
);

export const masterySnapshot = sqliteTable(
  "mastery_snapshot",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id").notNull().references(() => profile.id, { onDelete: "cascade" }),
    focusArea: text("focus_area").notNull(),
    contest: text("contest", { enum: ["kangaroo", "brain", "olympiad"] }).notNull().default("kangaroo"),
    level: text("level", { enum: ["starter", "developing", "solid", "competition-ready"] }).notNull(),
    weightedAccuracy: real("weighted_accuracy").notNull(),
    attempts: integer("attempts").notNull(),
    computedAt: integer("computed_at").notNull(),
  },
  (t) => [index("mastery_profile_idx").on(t.profileId, t.computedAt)],
);

// One row per contest paper: cutoffs and how many klas 1–3 students got each score (Olympiad reports).
export const contestPaper = sqliteTable(
  "contest_paper",
  {
    contest: text("contest", { enum: ["kangaroo", "brain", "olympiad"] }).notNull(),
    year: integer("year").notNull(),
    maxScore: integer("max_score").notNull(),
    minutes: integer("minutes").notNull(),
    cutoff: text("cutoff", { mode: "json" }).$type<Record<string, number> | null>(),
    scores: text("scores", { mode: "json" }).$type<Record<string, number> | null>(),
  },
  (t) => [primaryKey({ columns: [t.contest, t.year] })],
);

// Feedback a student sends to the parent, about one question or the app in general, and the parent's reply.
export const feedback = sqliteTable(
  "feedback",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id").notNull().references(() => profile.id, { onDelete: "cascade" }),
    questionId: text("question_id").references(() => question.id),
    sessionId: integer("session_id").references(() => practiceSession.id, { onDelete: "set null" }),
    kind: text("kind").notNull(),
    message: text("message").notNull().default(""),
    createdAt: integer("created_at").notNull(),
    reply: text("reply"),
    repliedAt: integer("replied_at"),
    // When the student opened the reply; null = not seen yet.
    replySeenAt: integer("reply_seen_at"),
    doneAt: integer("done_at"),
  },
  (t) => [index("feedback_profile_idx").on(t.profileId, t.createdAt), index("feedback_open_idx").on(t.doneAt, t.createdAt)],
);

export const appMeta = sqliteTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// Usage stats, counts only: how often a student used each feature on a day. No content, no times of day.
export const usageCount = sqliteTable(
  "usage_count",
  {
    profileId: integer("profile_id").notNull().references(() => profile.id, { onDelete: "cascade" }),
    day: text("day").notNull(), // YYYY-MM-DD (Amsterdam)
    key: text("key").notNull(),
    n: integer("n").notNull(),
  },
  (t) => [primaryKey({ columns: [t.profileId, t.day, t.key] })],
);

// Which kind of device and browser a student used on a day: families only, never the full browser string or IP.
export const usageDevice = sqliteTable(
  "usage_device",
  {
    profileId: integer("profile_id").notNull().references(() => profile.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    browser: text("browser").notNull(),
    os: text("os").notNull(),
    device: text("device").notNull(),
    visits: integer("visits").notNull(),
  },
  (t) => [primaryKey({ columns: [t.profileId, t.day, t.browser, t.os, t.device] })],
);

// The wizBRAIN plan: a theme map per day (for "since yesterday") and one per finished check-in (for the weekly trend).
export const planSnapshot = sqliteTable(
  "plan_snapshot",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id").notNull().references(() => profile.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["day", "checkin"] }).notNull(),
    day: text("day").notNull(), // YYYY-MM-DD (home time zone)
    sessionId: integer("session_id"), // the check-in session
    data: text("data", { mode: "json" }).notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("plan_snapshot_profile_idx").on(t.profileId, t.kind, t.day)],
);

// Finished Boosts (interactive tutorials), one row per try.
export const boostDone = sqliteTable(
  "boost_done",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    profileId: integer("profile_id").notNull().references(() => profile.id, { onDelete: "cascade" }),
    theme: text("theme").notNull(),
    right: integer("right").notNull(),
    of: integer("of").notNull(),
    doneAt: integer("done_at").notNull(),
  },
  (t) => [index("boost_done_profile_idx").on(t.profileId, t.theme)],
);
