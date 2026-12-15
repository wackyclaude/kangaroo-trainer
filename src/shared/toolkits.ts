// Toolkit cards for the plan's "Fix a gap" sessions. Our own writing and our own examples (no contest content).
import type { Theme } from "./themes.js";

export interface Toolkit {
  /** The big idea, in a few short lines. */
  idea: string[];
  example: { question: string; steps: string[] };
  /** Mistakes that cost pupils points. */
  traps: string[];
}

/** One tip for every theme, shown when there is no full toolkit yet. */
export const THEME_TIPS: Record<Theme, string> = {
  liars: "Pick one person and suppose they tell the truth. Follow what that means. If you hit a contradiction, they lie.",
  averages: "Average × how many = total. Work with totals, not averages.",
  clocks: "Count days of the week in sevens, and time in minutes past midnight. Watch out for leap years.",
  weighing: "Write each balance as an equation. Take the same thing off both sides.",
  angles: "Straight line 180°, all round 360°, triangle 180°. Mark every angle you know on the drawing.",
  folding: "Pick one face as the base and fold the others up in your head, one at a time.",
  cubes: "Opposite faces of a die add up to 7. Count cubes layer by layer.",
  views: "A mirror swaps left and right. Turn the paper (or your head) to check.",
  areas: "Cut the shape into rectangles and triangles, or take the white part away from the whole.",
  fractions: "Turn everything into the same kind: all fractions with one denominator, or all percentages.",
  digits: "Write the unknown number with boxes: □□. Try the last digit first.",
  divisibility: "Even × anything is even. A number is divisible by 3 when its digit sum is.",
  sequences: "Write the first 4 or 5 terms in a table. Look at the differences.",
  counting: "Make a system: list in order, or count routes by writing the number of ways at every corner.",
  words: "Underline what you know, circle what you want. Make a small table.",
  calculating: "Look for a shortcut before you calculate: pairs that make 10 or 100, or tidy rounding.",
  equations: "Call the unknown n. Write one equation for each sentence.",
  shapes: "Write every length you know on the drawing. Equal sides are a clue.",
  logic: "Make a grid of who/what and tick or cross. Start with the clue that tells you most.",
  pictures: "Follow one line, one piece or one colour at a time, and mark what you've done.",
};

export const TOOLKITS: Partial<Record<Theme, Toolkit>> = {
  folding: {
    idea: [
      "A cube net has 6 squares. When you fold it, squares that are two apart in a straight row become opposite faces.",
      "To check a net, pick one square as the floor and fold its neighbours up as walls.",
      "When paper is folded and cut, unfold it step by step: every cut appears again, mirrored in the fold line.",
    ],
    example: {
      question: "A net is a row of 4 squares (1, 2, 3, 4) with square 5 above square 2 and square 6 below square 2. Which square is opposite square 1?",
      steps: ["In the row 1, 2, 3, 4, squares two apart are opposite: 1 and 3, 2 and 4.", "So square 1 is opposite square 3.", "Check: 5 and 6 are on both sides of 2, so they are opposite too. Three pairs, six faces."],
    },
    traps: ["Squares that touch in the net are never opposite.", "A net with 4 squares around one corner can't fold into a cube."],
  },
  cubes: {
    idea: [
      "On a normal die, opposite faces add up to 7: 1–6, 2–5, 3–4.",
      "Count small cubes layer by layer, from the bottom up. Hidden cubes under the top ones count too.",
      "Painted big cube cut into small cubes: corners have 3 painted faces, edges 2, faces 1, inside 0.",
    ],
    example: {
      question: "A 3×3×3 cube is painted red and cut into 27 small cubes. How many small cubes have exactly 2 red faces?",
      steps: ["Small cubes with 2 red faces sit on an edge, but not on a corner.", "A cube has 12 edges. Each edge has 3 small cubes; take away the 2 corners: 1 left.", "12 × 1 = 12."],
    },
    traps: ["Forgetting the cubes you can't see in a stack.", "Mixing up 'touching' faces and 'opposite' faces on a die."],
  },
  views: {
    idea: [
      "A mirror swaps left and right, but not top and bottom.",
      "Turning a shape half a turn (180°) swaps both left–right and top–bottom.",
      "For 'seen from above', imagine standing on a chair: you see the top of the highest block in each column.",
    ],
    example: {
      question: "A mirror stands upright to the right of the letters B, H, N, S and T. Which of them look exactly the same in the mirror?",
      steps: ["A mirror to the side swaps left and right. A letter stays the same if its left half matches its right half.", "H and T have a line of symmetry going straight down, so they stay the same.", "B, N and S face the other way in the mirror. Answer: H and T."],
    },
    traps: ["Flipping the order of letters but forgetting to mirror each letter.", "Mixing up a mirror (flip) with a turn (rotation)."],
  },
  angles: {
    idea: [
      "Angles on a straight line add up to 180°. All the way round a point: 360°.",
      "The angles of a triangle add up to 180°; of a four-sided shape, 360°.",
      "In an isosceles triangle the two base angles are equal. Every angle of an equilateral triangle is 60°.",
    ],
    example: {
      question: "In an isosceles triangle the top angle is 40°. How big is each base angle?",
      steps: ["The three angles add up to 180°.", "180° − 40° = 140° for the two base angles together.", "They are equal: 140° ÷ 2 = 70° each."],
    },
    traps: ["Measuring with your eyes: drawings are often not to scale.", "Forgetting that a full turn is 360°, not 180°."],
  },
  areas: {
    idea: [
      "Rectangle: length × width. Triangle: half of base × height.",
      "Shaded parts: often easier as 'whole shape minus white part'.",
      "Move pieces around: cut a piece off and slide it into a gap. The area stays the same.",
    ],
    example: {
      question: "A square of 10 cm by 10 cm has a white triangle cut off one corner, with two sides of 4 cm. How big is the shaded rest?",
      steps: ["Whole square: 10 × 10 = 100 cm².", "White triangle: half of 4 × 4 = 8 cm².", "Shaded: 100 − 8 = 92 cm²."],
    },
    traps: ["Using half of base × height for a rectangle, or forgetting the half for a triangle.", "Mixing up area (cm²) and perimeter (cm)."],
  },
  digits: {
    idea: [
      "Write the number with boxes, one per digit, and fill in what you know first.",
      "The last digit of a sum or product only depends on the last digits.",
      "A number is divisible by 3 (or 9) when its digit sum is.",
    ],
    example: {
      question: "What is the last digit of 7 × 7 × 7 × 7?",
      steps: ["Only the last digit matters: 7 × 7 = 49, last digit 9.", "9 × 7 = 63, last digit 3.", "3 × 7 = 21, last digit 1. Answer: 1."],
    },
    traps: ["Forgetting that a number can't start with 0.", "Counting 'how many numbers' between two numbers: from 10 to 20 there are 11, not 10."],
  },
  fractions: {
    idea: [
      "'Of' means times: ¾ of 20 = 20 ÷ 4 × 3 = 15.",
      "Percent means 'out of 100': 25% = ¼, 20% = ⅕, 10% = 1/10.",
      "Two discounts in a row do not add up: 10% off, then 10% off again, is 19% off.",
    ],
    example: {
      question: "A shirt costs €40. It gets 25% off, and then 10% off the new price. What does it cost now?",
      steps: ["25% of €40 = €10, so the price becomes €30.", "10% of €30 = €3, so the price becomes €27.", "Answer: €27 (not €26, which you get by taking 35% off)."],
    },
    traps: ["Adding percentages that are taken of different amounts.", "Comparing fractions by looking only at the bottom number."],
  },
  liars: {
    idea: [
      "A truth-teller always tells the truth, a liar always lies.",
      "Suppose one person tells the truth. Follow what that means for everyone else. A contradiction means your guess was wrong.",
      "Nobody can truthfully say 'I am a liar', so that sentence tells you something.",
    ],
    example: {
      question: "Ann says: 'Bob is a liar.' Bob says: 'Ann and I are both truth-tellers.' Who is the liar?",
      steps: ["Suppose Bob tells the truth. Then Ann tells the truth too, so Bob is a liar. Contradiction.", "So Bob lies. Then Ann's sentence 'Bob is a liar' is true, so Ann tells the truth.", "Answer: Bob is the liar, Ann tells the truth."],
    },
    traps: ["Stopping after the first guess without checking every sentence.", "Thinking a liar says the opposite of a whole sentence word by word."],
  },
};
