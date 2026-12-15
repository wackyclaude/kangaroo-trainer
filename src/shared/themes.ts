// Recurring wizBRAIN question themes, found from the words in the question, hint and worked solution.
// The patterns are our own; no contest content lives here.

export const THEMES = {
  liars: "Truth & liars",
  averages: "Averages",
  clocks: "Clocks & calendars",
  weighing: "Weighing & balance",
  angles: "Angles",
  folding: "Folding & nets",
  cubes: "Cubes & dice",
  views: "Mirrors, turns & views",
  areas: "Areas & perimeters",
  fractions: "Fractions & percentages",
  digits: "Digits & number puzzles",
  divisibility: "Divisibility & primes",
  sequences: "Patterns & sequences",
  counting: "Counting & routes",
  words: "Word problems",
  calculating: "Smart calculating",
  equations: "Unknowns & equations",
  shapes: "Shapes & lengths",
  logic: "Logic puzzles",
  pictures: "Picture puzzles",
} as const;
export type Theme = keyof typeof THEMES;
export const THEME_KEYS = Object.keys(THEMES) as Theme[];

/** Checked in this order: the first match wins, so specific themes come before broad ones. */
const RULES: [Theme, RegExp][] = [
  ["liars", /\b(liars?|lies|lying|tells? the truth|truth-?tellers?|knights?|knaves?|always lies)\b/i],
  ["averages", /\b(average|mean)\b/i],
  ["clocks", /\b(clocks?|o'clock|watch|calendar|monday|tuesday|wednesday|thursday|friday|saturday|sunday|leap year|midnight|a\.m\.|p\.m\.|digital time)\b/i],
  ["weighing", /\b(weighs?|weight|balance[sd]?|scales?|heavier|lighter)\b/i],
  ["angles", /(\bangles?\b|°|\bdegrees?\b)/i],
  ["folding", /\b(fold(s|ed|ing)?|unfold(s|ed)?|nets?\b|cut (out|along)|sheet of paper|strip of paper)/i],
  ["cubes", /\b(cubes?|dice|die|cuboids?|blocks?|bricks?|cubical)\b/i],
  ["views", /\b(mirror|reflect(s|ed|ion)?|rotat(e|es|ed|ion)|turn(s|ed)? (over|upside)|upside down|seen from|from above|view(ed)?|symmetr(y|ic|ical))\b/i],
  ["areas", /\b(areas?|shaded|perimeters?|cm²|m²|square (centimetres|centimeters|metres|meters))\b/i],
  ["fractions", /(%|\b(fractions?|percent(age)?|half|halves|thirds?|quarters?|ratio)\b)/i],
  ["digits", /\b(digits?|palindrom\w*|two-digit|three-digit|four-digit|written (out|down)|number plates?)\b/i],
  ["divisibility", /\b(divisible|divides|remainder|multiples? of|prime|odd|even numbers?|factors?)\b/i],
  ["sequences", /\b(sequence|series of figures|pattern|continues?|next (number|figure|term)|row of|in a row|the \w+th figure)\b/i],
  ["counting", /\b(how many (ways|different|routes|paths)|routes?|paths?|arrange(ments?|d)?|orders?|combinations?|grid)\b/i],
  ["words", /\b(years? old|ages?|€|euros?|cents?|costs?|price|pays?|coins?|money|km|speed|minutes|hours?)\b/i],
];

/** No keyword matched: the question's main topic decides. */
const BY_TOPIC: Record<string, Theme> = { NUM: "calculating", ALG: "equations", GEO: "shapes", LOG: "logic", SPA: "pictures", CMB: "counting" };

/** One theme per question: the question text decides first, then the hint and worked steps, then the topic. */
export function themeOf(q: { text: string; focusPrimary: string; hintEn?: string | null; solutionSteps?: string[] | null; solutionEn?: string | null }): Theme {
  const help = [q.hintEn ?? "", ...(q.solutionSteps ?? [q.solutionEn ?? ""])].join(" ");
  for (const source of [q.text, help]) {
    for (const [theme, re] of RULES) if (re.test(source)) return theme;
  }
  return BY_TOPIC[q.focusPrimary] ?? "logic";
}
