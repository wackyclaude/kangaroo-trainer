// Types shared by the server and the web app.

export const FOCUS_AREAS = {
  NUM: "Number & arithmetic",
  ALG: "Patterns & algebra",
  GEO: "Geometry & measurement",
  SPA: "Spatial & visual reasoning",
  LOG: "Logic & deduction",
  CMB: "Counting & combinatorics",
} as const;
export type FocusArea = keyof typeof FOCUS_AREAS;

export const TIERS = ["warm-up", "core", "challenge"] as const;
export type Tier = (typeof TIERS)[number];

/** One line per difficulty: the tiers are the thirds of a Kangaroo paper. */
export const TIER_TEXT: Record<Tier, string> = {
  "warm-up": "The first third of a paper: friendly starters to get going.",
  core: "The middle third: a proper think, but you'll get there.",
  challenge: "The last third: the trickiest puzzles in the paper.",
};

/** Avatars in groups for the picker (the first ten are the originals, so older profiles stay valid). */
export const AVATAR_GROUPS = {
  Animals: ["🦘", "🦊", "🦉", "🐼", "🐸", "🐧", "🐯", "🐙", "🦄", "🐢", "🐱", "🐶", "🐺", "🦁", "🐨", "🦝", "🦦", "🦥", "🐬", "🦈", "🦩", "🦋", "🦖", "🐉", "🐻", "🐰", "🐹", "🦔", "🦜", "🐝", "🐞", "🦓", "🦒", "🐘", "🦚", "🦭", "🐳", "🦀", "🐌", "🦕"],
  Characters: ["👽", "🤖", "👾", "👻", "🥷", "🧙", "🦸", "🧝", "😎", "🤓", "🤠", "🤩", "🧛", "🧜", "🧚", "🦹", "🧞", "🥸", "😺", "🤯", "🫡", "🙃"],
  "Cool stuff": ["🚀", "🪐", "🌙", "⭐", "⚡", "🔥", "🌈", "💎", "👑", "🎮", "🎧", "🎸", "🛹", "🏀", "⚽", "🎨", "📸", "🍕", "🍩", "🧋", "🍓", "🌵", "🍄", "🌸", "🧁"],
  "Sports & hobbies": ["🏐", "🎾", "🏓", "🏸", "⛸️", "🏂", "🚴", "🏊", "🧗", "🥋", "♟️", "🎲", "🧩", "🎹", "🥁", "🎻", "📚", "🔭", "🔬", "🧪"],
  "Nature & space": ["🌍", "☄️", "🌋", "🏔️", "🌊", "🌻", "🍀", "🌴", "❄️", "🌞", "🪸", "🌌", "🍉", "🥑", "🍿", "🧇", "🍦", "🍪"],
} as const;
export const AVATARS = Object.values(AVATAR_GROUPS).flat() as unknown as readonly [string, ...string[]];
export type Avatar = (typeof AVATAR_GROUPS)[keyof typeof AVATAR_GROUPS][number];

export const MAX_STUDENTS = 20;

export type Role = "student" | "parent";

export interface ProfileCard {
  id: number;
  nickname: string;
  avatar: string;
  role: Role;
  locked: boolean;
}

export interface Me {
  id: number;
  nickname: string;
  avatar: string;
  /** Their own uploaded picture (URL), shown instead of the emoji; null = emoji. */
  photo: string | null;
  role: Role;
  grade: string | null;
  birthYear: number | null;
  /** Contests turned on for this profile (the parent always has both). */
  contests: Contest[];
  /** The question levels this student may get in short Olympiad quizzes. */
  olympiad: OlympiadSettings;
  /** The look this profile picked. */
  theme: Skin;
  /** Quiz buddy and how chatty it is (resolved: never null). */
  buddy: Buddy;
  buddyMode: BuddyMode;
  appearance: Appearance;
  accent: Accent;
  /** The admin lets this student use the "Ask AI" link under worked solutions. */
  askAi: boolean;
  /** The admin switched this student to the new "Today" experience (wizBRAIN only). */
  quest: boolean;
}

// ---------- themes (M9) ----------

export const SKINS = ["classic", "space", "modern", "calm", "stickers", "arcade"] as const;
export type Skin = (typeof SKINS)[number];
export const SKIN_NAMES: Record<Skin, string> = { classic: "Exercise book", space: "Space", modern: "Modern", calm: "Calm", stickers: "Stickers", arcade: "Arcade" };
/** Themes that show a cartoon mascot; the others are for students who'd rather not. */
export const MASCOT_SKINS: readonly Skin[] = ["classic", "space"];

// ---- Quiz buddy (mascot) ----
/** Each student picks a buddy (or none) and how chatty it is in quizzes. */
export const BUDDIES = ["roo", "nova", "pixel", "kit", "none"] as const;
export type Buddy = (typeof BUDDIES)[number];
export const BUDDY_NAMES: Record<Buddy, string> = { roo: "Roo", nova: "Nova", pixel: "Pixel", kit: "Kit", none: "No buddy" };
export const BUDDY_LINE: Record<Buddy, string> = { roo: "Kangaroo", nova: "Alien astronaut", pixel: "Little robot", kit: "Fox in a hoodie", none: "Just the questions" };
export const BUDDY_MODES = ["lively", "quiet", "off"] as const;
export type BuddyMode = (typeof BUDDY_MODES)[number];
/** Until a student picks one, the theme decides: Roo in Exercise book, Nova in Space, none in the others. */
export function buddyOf(picked: string | null | undefined, theme: string | null | undefined): Buddy {
  if ((BUDDIES as readonly string[]).includes(picked ?? "")) return picked as Buddy;
  return theme === "space" ? "nova" : theme === "classic" || !theme ? "roo" : "none";
}
export const buddyModeOf = (m: string | null | undefined): BuddyMode => ((BUDDY_MODES as readonly string[]).includes(m ?? "") ? (m as BuddyMode) : "lively");
/** Themes that are always dark (Modern: dark unless set to light). */
export const DARK_ONLY_SKINS: readonly Skin[] = ["arcade"];
export const APPEARANCES = ["auto", "light", "dark"] as const;
/** auto = follow the device (Modern: dark unless set to light). */
export type Appearance = (typeof APPEARANCES)[number];
/** The Modern theme's highlight colour, picked by the student. */
export const ACCENTS = ["violet", "mint", "coral", "lime", "sky", "pink"] as const;
export type Accent = (typeof ACCENTS)[number];
export const ACCENT_NAMES: Record<Accent, string> = { violet: "Violet", mint: "Mint", coral: "Coral", lime: "Lime", sky: "Sky", pink: "Pink" };

// ---------- contests (M8) ----------

/** "kangaroo" is the wizSMART paper (groep 7–8, vmbo 1–2); "brain" is wizBRAIN (havo/vwo 1–2), the same contest one level up. */
export const CONTESTS = ["kangaroo", "brain", "olympiad"] as const;
export type Contest = (typeof CONTESTS)[number];
export type KangarooContest = Exclude<Contest, "olympiad">;
export const CONTEST_NAMES: Record<Contest, string> = { kangaroo: "wizSMART", brain: "wizBRAIN", olympiad: "Olympiad" };
/** Both Kangaroo levels share scoring, tiers and hints; only the paper size and the pupils differ. */
export const isKangaroo = (c: string | null | undefined): c is KangarooContest => c === "kangaroo" || c === "brain";
export const KANGAROO_LEVEL: Record<KangarooContest, "wizSMART" | "wizBRAIN"> = { kangaroo: "wizSMART", brain: "wizBRAIN" };
/** A full current paper: questions, minutes and maximum score. */
export const KANGAROO_PAPER: Record<KangarooContest, { questions: number; minutes: number; max: number }> = {
  kangaroo: { questions: 24, minutes: 50, max: 120 },
  brain: { questions: 30, minutes: 75, max: 150 },
};

/** Olympiad difficulty for a klas-1 student, from the share of klas 1 that got it right. */
export const OLY_LEVELS = [1, 2, 3, 4, 5] as const;
export type OlyLevel = (typeof OLY_LEVELS)[number];
export const OLY_LEVEL_TEXT: Record<OlyLevel, string> = {
  1: "half or more of klas 1",
  2: "35–49% of klas 1",
  3: "20–34% of klas 1",
  4: "10–19% of klas 1",
  5: "under 10% of klas 1",
};
/** Kangaroo difficulty, from the share of real pupils at that level who got the question right. */
export const KANGAROO_LEVEL_TEXT: Record<OlyLevel, string> = {
  1: "65% or more of pupils",
  2: "50–64% of pupils",
  3: "35–49% of pupils",
  4: "20–34% of pupils",
  5: "under 20% of pupils",
};
const KANGAROO_LEVEL_FLOOR: [OlyLevel, number][] = [
  [1, 65],
  [2, 50],
  [3, 35],
  [4, 20],
];
/** Level 1–5 for a share right (whole %). */
export const kangarooLevel = (pctRight: number): OlyLevel => KANGAROO_LEVEL_FLOOR.find(([, floor]) => pctRight >= floor)?.[0] ?? 5;

/** How real pupils at the question's level answered it (whole %), from that year's report. */
export interface PupilStats {
  year: number;
  right: number;
  blank: number;
  /** The wrong answer most pupils picked, when 15% or more fell for it. */
  trap: { choice: Choice; pct: number } | null;
}

/** A short name for each Olympiad level, for the level picker. */
export const OLY_LEVEL_NAME: Record<OlyLevel, string> = { 1: "Warm-up", 2: "Steady", 3: "Tricky", 4: "Tough", 5: "Expert" };
export const OLY_PAPER_MINUTES = 120;
export const OLY_MAX_SCORE = 36;
export const OLY_PARTS = ["A", "B"] as const;
export type OlyPart = (typeof OLY_PARTS)[number];

export interface OlympiadSettings {
  /** Lowest and highest level allowed in focus quizzes, Smart mix and Fix my mistakes. */
  minLevel: OlyLevel;
  maxLevel: OlyLevel;
  /** Smart mix adds one question from the level above the range. */
  stretch: boolean;
  /** The school's round-1 day (YYYY-MM-DD) or null = the first day of the window. */
  date: string | null;
  /** Points above (or below) each paper's cutoff that count as 100% on the score part. */
  targetShift: number;
}
export const DEFAULT_OLYMPIAD: OlympiadSettings = { minLevel: 1, maxLevel: 4, stretch: false, date: null, targetShift: 0 };

/** Share right per class in that year's report (klas 4 and 5 = vwo). */
export interface ClassStats {
  klas1: number;
  klas2: number;
  klas3: number;
  klas4: number;
  klas5: number;
}

/** How a B-answer is checked. Values are exact expressions such as "24/5", "2+2√2" or "6π". */
export type AnswerSpec =
  | { kind: "number"; value: string }
  | { kind: "text"; value: string }
  | { kind: "tuple"; values: (string | AnswerSpec)[] }
  | { kind: "set"; values: (string | AnswerSpec)[] }
  | { kind: "any"; options: AnswerSpec[] };

/** Short-quiz marks worked out from the reports (all in points). */
export interface PaceMarks {
  questions: number;
  points: number;
  maxPoints: number;
  /** The klas-1 average for exactly these questions. */
  klas1: number;
  /** Roughly what a student who just reaches the cutoff scores on these questions. */
  pace: number;
  /** points ÷ pace (1 = on cutoff pace). */
  relative: number;
  /** relative × the median cutoff, as a score out of 36. */
  fullPaper: number;
  rough: boolean;
}

export interface CutoffResult {
  year: number;
  cutoff: number;
  /** Her score minus the cutoff. */
  diff: number;
  /** Share of klas 1–3 students she scored more than (0–100). */
  betterThan: number;
  target: number;
}

export interface QuestionSummary {
  id: string;
  contest: Contest;
  /** "7" for Kangaroo, "A3" or "B2" for the Olympiad. */
  label: string;
  year: number;
  number: number;
  tier: Tier;
  focusPrimary: FocusArea;
  focusSecondary: FocusArea | null;
}

export interface QuestionDetail extends QuestionSummary {
  imageUrl: string;
  text: string;
  voidNote: string | null;
}

export interface ApiError {
  error: string;
  message: string;
  retryAfterSeconds?: number;
}

// ---------- practice (M3) ----------

export const HELP_LEVELS = ["test", "practice", "learn"] as const;
export type HelpLevel = (typeof HELP_LEVELS)[number];
export const CHOICES = ["A", "B", "C", "D", "E"] as const;
export type Choice = (typeof CHOICES)[number];
export type PracticeMode = "paper" | "focus" | "mistakes" | "smart";

/** Current W4Kangoeroe rules: 5 points for a correct answer, 1 for a blank, 0 for a wrong one. */
export const SCORING = { correct: 5, blank: 1, wrong: 0 } as const;
export const PAPER_MINUTES = 50;

export type Delivery = "app" | "paper";

export interface SessionSettings {
  help: HelpLevel;
  /** Missing on sessions from before M8 = Kangaroo. */
  contest?: Contest;
  /** Olympiad: the levels picked for this quiz (inside the student's range), and A/B parts. */
  levels?: OlyLevel[];
  parts?: OlyPart[];
  stretch?: boolean;
  timerMinutes: number | null;
  /** "paper" = printed and done on paper; answers are typed in afterwards, without timing. */
  delivery?: Delivery;
  focus?: FocusArea[];
  tiers?: Tier[];
  years?: number[];
  count?: number;
  excludeRecentDays?: number;
  /** Started from "My plan" (wizBRAIN). */
  plan?: import("./plan.js").PlanTag;
  /** The "your turn" questions of a Boost (the theme). */
  boost?: import("./themes.js").Theme;
}

export interface SessionQuestion {
  position: number;
  id: string;
  label: string;
  /** Olympiad: A = multiple choice, B = type the exact answer. */
  part: OlyPart | null;
  points: number;
  /** For B-answers like "100°" or "30 minutes". */
  unit: string | null;
  year: number;
  number: number;
  tier: Tier;
  focusPrimary: FocusArea;
  focusSecondary: FocusArea | null;
  imageUrl: string;
  text: string;
  hasHint: boolean;
  hasSolution: boolean;
  voidNote: string | null;
}

export interface SavedAnswer {
  position: number;
  /** A–E, or the typed B-answer. */
  choice: string | null;
  flagged: boolean;
  /** Only filled in practice/learn mode, or after the session has finished. */
  correct?: boolean;
  answer?: string;
  steps?: string[] | null;
  reveal?: Reveal;
}

/** Shown once an Olympiad question is graded. */
export interface Reveal {
  /** "Simplify next time" and similar. */
  note: string | null;
  officialUrl: string | null;
  stats: ClassStats | null;
  level: OlyLevel | null;
  /** Kangaroo: how real pupils answered; null when that year has no numbers (the level is then estimated). */
  pupils?: PupilStats | null;
}

export interface SessionState {
  id: number;
  contest: Contest;
  mode: PracticeMode;
  paperYear: number | null;
  settings: SessionSettings;
  startedAt: number;
  endsAt: number | null;
  endedAt: number | null;
  serverNow: number;
  questions: SessionQuestion[];
  answers: SavedAnswer[];
}

export interface AnswerFeedback {
  saved: true;
  correct?: boolean;
  answer?: string;
  steps?: string[] | null;
  reveal?: Reveal;
}

export interface ResultRow {
  position: number;
  id: string;
  label: string;
  part: OlyPart | null;
  points: number;
  earned: number;
  year: number;
  number: number;
  tier: Tier;
  focusPrimary: FocusArea;
  focusSecondary: FocusArea | null;
  imageUrl: string;
  choice: string | null;
  answer: string;
  note: string | null;
  officialUrl: string | null;
  stats: ClassStats | null;
  level: OlyLevel | null;
  pupils: PupilStats | null;
  correct: boolean;
  voided: boolean;
  timeMs: number;
  hintUsed: boolean;
  hint: string | null;
  steps: string[] | null;
}

export interface SessionResults {
  id: number;
  contest: Contest;
  mode: PracticeMode;
  paperYear: number | null;
  help: HelpLevel;
  delivery: Delivery;
  startedAt: number;
  endedAt: number;
  score: number;
  maxScore: number;
  correct: number;
  wrong: number;
  blank: number;
  totalTimeMs: number;
  rows: ResultRow[];
  practiseNext: { focus: FocusArea; missed: number; of: number }[];
  /** Started from "My plan": which session and its aim. */
  plan?: import("./plan.js").PlanTag | null;
  /** The "your turn" part of a Boost: go back to it afterwards. */
  boost?: import("./themes.js").Theme | null;
  /** Olympiad full paper: compared with that year's cutoff. */
  cutoff?: CutoffResult | null;
  /** Olympiad short quiz (6 or more questions): klas-1 average and cutoff pace. */
  pace?: PaceMarks | null;
  /** Kangaroo full paper: how real entrants in the chosen group scored that year. */
  benchmark?: PaperBenchmark | null;
  /** Stars and badges from this quiz (only on the results screen, for students). */
  rewards?: SessionRewards | null;
}

export interface SessionListItem {
  id: number;
  contest: Contest;
  mode: PracticeMode;
  paperYear: number | null;
  help: HelpLevel;
  delivery: Delivery;
  startedAt: number;
  endedAt: number | null;
  score: number | null;
  maxScore: number | null;
  questions: number;
}

// ---------- insights (M4) ----------

export const LEVELS = ["starter", "developing", "solid", "competition-ready"] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_NAMES: Record<Level, string> = {
  starter: "Starter",
  developing: "Developing",
  solid: "Solid",
  "competition-ready": "Competition-ready",
};

/** Mistake memory: a missed question comes back after these many days (box 1–4); box 5 = mastered. */
export const REVIEW_DAYS = [1, 3, 7, 21] as const;
export const MASTERED_BOX = 5;

export interface TrendPoint {
  at: number;
  accuracy: number;
  level: Level;
}

export interface AreaInsight {
  focus: FocusArea;
  level: Level;
  /** 0–1, or null before the first answer in this area. */
  weightedAccuracy: number | null;
  /** Answers counted (the last 30 in this area). */
  attempts: number;
  coreCorrect: number;
  challengeCorrect: number;
  medianTimeMs: number | null;
  nextStep: string;
  trend: TrendPoint[];
}

export interface WeakArea {
  focus: FocusArea;
  reason: "low" | "new";
}

export interface SpeedFlag {
  questionId: string;
  year: number;
  number: number;
  tier: Tier;
  focus: FocusArea;
  timeMs: number;
  at: number;
}

export interface Insights {
  profileId: number;
  nickname: string;
  avatar: string;
  areas: AreaInsight[];
  weakAreas: WeakArea[];
  mistakes: { due: number; waiting: number; mastered: number; nextDueAt: number | null };
  speed: {
    byTier: { tier: Tier; medianMs: number | null; answers: number }[];
    byArea: { focus: FocusArea; medianMs: number | null; answers: number }[];
    guesses: SpeedFlag[];
    slow: SpeedFlag[];
  };
  /** Projected score out of paperMax, from the last 3 full papers. */
  estimate: { score: number; low: number; high: number; papers: number } | null;
  totals: { answers: number; sessions: number; papers: number };
  tierTarget: Tier;
  /** Kangaroo: the easiest level (1–5) that isn't 70% right yet; Smart mix stretches towards it. */
  levelTarget: OlyLevel;
  /** Kangaroo: right answers over the last 20 at each level. */
  byLevel: { level: OlyLevel; answers: number; right: number }[];
  contest: Contest;
  /** Kangaroo: the maximum on a full current paper (120 wizSMART, 150 wizBRAIN). */
  paperMax: number;
  /** Olympiad only. */
  olympiad?: OlympiadInsights;
  /** Kangaroo only: full papers against the real entrants' average that year. */
  vsAverage?: VsAverage | null;
}

/** Her full Kangaroo papers next to how real entrants in the chosen group scored on them. */
export interface VsAverage {
  group: string;
  groupName: string;
  /** 120 for wizSMART, 150 for wizBRAIN. */
  max: number;
  papers: { sessionId: number; year: number; score: number; average: number; entrants: number; diff: number; at: number }[];
  /** Over the last 3 such papers (null without any). */
  recent: { papers: number; diff: number; score: number; average: number } | null;
}

/** On a Kangaroo full-paper result: how real entrants did on this paper. */
export interface PaperBenchmark {
  year: number;
  group: string;
  groupName: string;
  entrants: number;
  average: number;
  highest: number | null;
  /** 120 for wizSMART, 150 for wizBRAIN. */
  max: number;
  diff: number;
  /** The other groups' averages, for the scale. */
  others: { groupName: string; average: number }[];
}

export interface OlympiadInsights {
  /** Running cutoff pace over the last 60 answered questions (null under 6). */
  pace: PaceMarks | null;
  papers: { sessionId: number; year: number; score: number; cutoff: number; at: number }[];
  /** Share right per level (last 20 answers at each level). */
  levels: { level: OlyLevel; answers: number; right: number }[];
  /** Set when she is ready for a wider range (70%+ of her top level over the last 20 there). */
  suggestWiden: { to: OlyLevel; right: number; of: number } | null;
}

export interface BenchmarkProfile {
  id: number;
  nickname: string;
  avatar: string;
  answers: number;
  areas: Partial<Record<FocusArea, { accuracy: number | null; level: Level }>>;
  medianTimeMs: number | null;
  estimate: number | null;
}

export interface Benchmarks {
  ageBand: string;
  profiles: BenchmarkProfile[];
  papers: { year: number; scores: { profileId: number; best: number; max: number }[] }[];
  /** Only filled in when 3 or more profiles have data. */
  group: { areas: Partial<Record<FocusArea, number>>; medianTimeMs: number | null; estimate: number | null; profiles: number } | null;
}

export interface PaperKeyRow {
  position: number;
  label: string;
  year: number;
  number: number;
  answer: string;
  voided: boolean;
}

// ---------- rewards (M5) ----------

export const AREA_BADGE_NAMES: Record<FocusArea, string> = {
  NUM: "Number cruncher",
  ALG: "Pattern spotter",
  GEO: "Shape shifter",
  SPA: "Cube wizard",
  LOG: "Detective",
  CMB: "Counting champ",
};

/** Every badge, in the order they are shown. Earned or not is worked out from the answer log. */
export const BADGES = [
  { id: "first-quiz", name: "First hop", description: "Finish your first quiz or paper.", need: 1 },
  { id: "first-paper", name: "Full paper", description: "Finish a whole Kangaroo past paper.", need: 1 },
  { id: "no-skip", name: "No skips", description: "Answer every question of a full paper.", need: 1 },
  { id: "score-80", name: "80 club", description: "Score 80 out of 120 on a full wizSMART paper (100 out of 150 on wizBRAIN).", need: 80 },
  { id: "score-100", name: "100 club", description: "Score 100 out of 120 on a full wizSMART paper (125 out of 150 on wizBRAIN).", need: 100 },
  { id: "on-a-roll", name: "On a roll", description: "Get 10 right in a row in one quiz.", need: 10 },
  { id: "fixer", name: "Mistake fixer", description: "Fix 10 past mistakes for good.", need: 10 },
  { id: "streak-3", name: "3-day streak", description: "Practise 3 days in a row.", need: 3 },
  { id: "streak-7", name: "7-day streak", description: "Practise 7 days in a row.", need: 7 },
  { id: "challenge-5", name: "Challenge accepted", description: "Get 5 different challenge questions right.", need: 5 },
  { id: "time-traveller", name: "Time traveller", description: "Answer questions from 10 different years.", need: 10 },
  { id: "area-NUM", name: AREA_BADGE_NAMES.NUM, description: "Get 10 different number & arithmetic questions right without a hint.", need: 10 },
  { id: "area-ALG", name: AREA_BADGE_NAMES.ALG, description: "Get 10 different patterns & algebra questions right without a hint.", need: 10 },
  { id: "area-GEO", name: AREA_BADGE_NAMES.GEO, description: "Get 10 different geometry & measurement questions right without a hint.", need: 10 },
  { id: "area-SPA", name: AREA_BADGE_NAMES.SPA, description: "Get 10 different spatial & visual reasoning questions right without a hint.", need: 10 },
  { id: "area-LOG", name: AREA_BADGE_NAMES.LOG, description: "Get 10 different logic & deduction questions right without a hint.", need: 10 },
  { id: "area-CMB", name: AREA_BADGE_NAMES.CMB, description: "Get 10 different counting & combinatorics questions right without a hint.", need: 10 },
  { id: "ready", name: "Contest ready", description: "Reach Competition-ready in any focus area.", need: 1 },
  { id: "oly-first-paper", name: "Olympian", description: "Finish a whole Olympiad paper.", need: 1 },
  { id: "oly-first-b", name: "Exactly right", description: "Get an Olympiad B-problem right.", need: 1 },
  { id: "oly-cutoff", name: "Over the line", description: "Reach that year's cutoff on a full Olympiad paper.", need: 1 },
] as const;
export type BadgeId = (typeof BADGES)[number]["id"];

export interface Badge {
  id: BadgeId;
  name: string;
  description: string;
  earnedAt: number | null;
  /** The quiz or paper in which it was earned. */
  sessionId: number | null;
  have: number;
  need: number;
}

export interface WeekDay {
  date: string; // YYYY-MM-DD, home time zone
  practised: boolean;
  today: boolean;
}

export interface Rewards {
  stars: { total: number; thisWeek: number };
  streak: { current: number; best: number; practisedToday: boolean };
  week: { goal: number; practisedDays: number; days: WeekDay[] };
  badges: Badge[];
  /** Best full wizSMART paper score so far (out of 120). */
  bestPaper: number | null;
}

export interface SessionRewards {
  stars: number;
  /** Past mistakes fixed for good in this session (2 stars extra each). */
  fixed: number;
  newBadges: Badge[];
  personalBest: { score: number; previous: number } | null;
}

// ---------- contest countdown and readiness (M5 add-on) ----------

export const DEFAULT_TARGET_SCORE = 100;

export interface ReadinessPart {
  /** 0–100: how far along this part is. */
  percent: number;
  /** Share of the total (40, 40 or 20). */
  weight: number;
  label: string;
  detail: string;
}

export interface Readiness {
  /** Which contest this is for. */
  kind: Contest;
  contest: {
    /** The day counted down to (YYYY-MM-DD, home time zone). */
    date: string;
    /** True when the parent set the school's day; false = first day of the window. */
    chosen: boolean;
    windowStart: string;
    windowEnd: string;
    /** Kangaroo: the earliest day the admin may set (1 September; some schools hold it early). */
    earliest?: string;
    daysLeft: number;
    /** countdown = before the day; today; open = window open, school day not set and passed;
     *  done = the chosen day has passed (results come in mid-May). */
    phase: "countdown" | "today" | "open" | "done";
    /** Olympiad: the round-2 day, when known. */
    nextRound?: string | null;
  };
  target: number;
  /** Kangaroo: what the target and estimate are out of (120 or 150). */
  max?: number;
  percent: number;
  parts: { skill: ReadinessPart; score: ReadinessPart; practice: ReadinessPart };
  /** One line on what would raise readiness most. */
  tip: string;
  /** Olympiad: ready for a wider level range (shown in the parent corner). */
  suggestWiden?: OlympiadInsights["suggestWiden"];
  /** Kangaroo: who she is compared with, and how her last papers did against them. */
  compareGroup?: string;
  vsAverage?: NonNullable<VsAverage["recent"]> & { groupName: string };
}

// ---------- feedback from students ----------

/** What a student can tell the parent: the first three are about one question. */
export const FEEDBACK_KINDS = ["wrong-answer", "unclear", "explanation", "too-hard", "idea", "problem", "like", "other"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];
export const QUESTION_FEEDBACK: FeedbackKind[] = ["wrong-answer", "unclear", "explanation", "too-hard", "other"];
export const APP_FEEDBACK: FeedbackKind[] = ["idea", "problem", "like", "other"];
export const FEEDBACK_LABEL: Record<FeedbackKind, string> = {
  "wrong-answer": "I think the answer is wrong",
  unclear: "The question or picture is unclear",
  explanation: "The explanation didn't help",
  "too-hard": "Too hard for me right now",
  idea: "An idea",
  problem: "Something isn't working",
  like: "Something I like",
  other: "Something else",
};
export const FEEDBACK_MAX_CHARS = 500;
export const FEEDBACK_PER_DAY = 30;

export interface FeedbackItem {
  id: number;
  profileId: number;
  nickname: string;
  avatar: string;
  photo: string | null;
  kind: FeedbackKind;
  message: string;
  createdAt: number;
  /** The question it is about, or null for feedback about the app. */
  question: { id: string; contest: Contest; year: number; label: string; imageUrl: string; text: string; /** Parent only. */ answer?: string } | null;
  reply: string | null;
  repliedAt: number | null;
  replySeenAt: number | null;
  doneAt: number | null;
}

// ---- Usage stats (counts only, kept on the family's own server) ----

/** Features the app counts, per student per day. Nothing about what was drawn, typed or written. */
export const USAGE_KEYS = [
  "play",
  "hint",
  "flag",
  "scratch_open",
  "scratch_clear",
  "feedback_open",
  "results_list",
  "explorer_open",
  "print_open",
  "theme_change",
  "contest_switch",
  "picture_change",
  "plan_start",
  "plan_paper",
  "ask_ai",
  "mission_start",
  "boost_done",
  "mistakes_retry",
] as const;
export type UsageKey = (typeof USAGE_KEYS)[number];
export const USAGE_LABEL: Record<UsageKey, string> = {
  play: "Tapped Play",
  hint: "Opened a hint",
  flag: "Flagged a question",
  scratch_open: "Opened the scratch pad",
  scratch_clear: "Cleared the scratch pad",
  feedback_open: "Opened feedback",
  results_list: "Looked through results",
  explorer_open: "Browsed all questions",
  print_open: "Printed a paper",
  theme_change: "Changed theme",
  contest_switch: "Switched contest",
  picture_change: "Changed picture",
  plan_start: "Started a plan session",
  plan_paper: "Started the plan's weekly paper",
  ask_ai: "Asked AI to explain",
  mission_start: "Started today's mission step",
  boost_done: "Finished a Boost",
  mistakes_retry: "Retried mistakes",
};
export const USAGE_DEVICES = ["phone", "tablet", "computer"] as const;
export type UsageDevice = (typeof USAGE_DEVICES)[number];
/** How many days of usage stats are kept; older days are deleted. */
export const USAGE_KEEP_DAYS = 400;

export interface UsageReport {
  days: number;
  activeDays: number;
  answers: number;
  /** Seconds per question: middle value, overall and per tier. */
  medianSeconds: number | null;
  byTier: { tier: string; answers: number; medianSeconds: number | null; right: number }[];
  /** Share of answers in under 15 seconds, and over 5 minutes. */
  quick: number;
  slow: number;
  /** How often each option was the final pick (blank = skipped). */
  picks: { option: string; share: number }[];
  /** Answers where the pick changed before Check, and how often those ended right. */
  changed: { share: number; right: number | null };
  /** Share of answers with a hint, and with drawing on the scratch pad. */
  hintShare: number;
  scratchShare: number;
  features: { key: UsageKey; label: string; count: number }[];
  devices: { browser: string; os: string; device: string; visits: number }[];
  /** Day by day, newest first: only days with any activity. */
  daily: UsageDay[];
}

export interface UsageDay {
  day: string;
  /** Minutes spent on questions (sum of time per question). */
  minutes: number;
  quizzes: number;
  answers: number;
  right: number;
  /** Feature uses counted that day (all features together). */
  features: number;
  visits: number;
}
