// Boosts: short interactive tutorials for one theme. Our own writing and our own examples (no contest content).
import type { Theme } from "./themes.js";

/** The interactive part of a Boost; each id has a widget in src/web/boost/widgets.tsx. */
export type WidgetId = "angles" | "net" | "cube" | "mirror" | "area" | "fraction" | "liars" | "lastDigit" | "routes" | "balance" | "clock" | "sequence" | "average" | "logicGrid";

export interface CheckQuestion {
  q: string;
  choices: string[];
  /** Index of the right choice. */
  answer: number;
  why: string;
}

export interface Boost {
  theme: Theme;
  /** A short, catchy name. */
  title: string;
  minutes: number;
  idea: string[];
  play: { widget: WidgetId; intro: string };
  example: { question: string; steps: string[] };
  traps: string[];
  check: CheckQuestion[];
  /** What to ask an AI tutor about this theme. */
  ask: string;
}

export const BOOSTS: Partial<Record<Theme, Boost>> = {
  cubes: {
    theme: "cubes",
    title: "Cube Commander",
    minutes: 8,
    idea: [
      "Big cube cut into small cubes? Sort them: corners, edges, faces and the hidden inside.",
      "A painted n×n×n cube: 8 corners have 3 painted faces, each of the 12 edges has (n − 2) cubes with 2, each of the 6 faces has (n − 2)² with 1, and (n − 2)³ inside have none.",
      "On a normal die, opposite faces add up to 7: 1 and 6, 2 and 5, 3 and 4.",
    ],
    play: { widget: "cube", intro: "Change the size of the big cube and pick a colour group. Count the visible ones, then check the rule against the totals." },
    example: {
      question: "A 3×3×3 cube is painted on the outside and cut into 27 small cubes. How many small cubes have no paint at all?",
      steps: ["The unpainted cubes are the ones you can't see from any side: the inside.", "Take away the outer layer: 3 − 2 = 1 cube along each direction.", "1 × 1 × 1 = 1. Only the very centre cube has no paint."],
    },
    traps: ["Counting only the cubes you can see. Stacks hide cubes at the back and underneath.", "Counting the corner cubes again as edge cubes."],
    check: [
      { q: "A 4×4×4 cube is painted and cut into 64 small cubes. How many have exactly one painted face?", choices: ["8", "16", "24", "36"], answer: 2, why: "Each face has a 2×2 middle: 4 cubes. 6 faces × 4 = 24." },
      { q: "A normal die shows 2 on top. What is on the bottom?", choices: ["4", "5", "6", "1"], answer: 1, why: "Opposite faces add up to 7, so 7 − 2 = 5." },
      { q: "A wall of cubes is 4 long, 3 high and 2 deep. How many cubes?", choices: ["9", "18", "24", "26"], answer: 2, why: "Count layer by layer: one layer is 4 × 3 = 12 cubes, and there are 2 layers: 24." },
    ],
    ask: "Help me get better at cube puzzles for a maths contest: counting small cubes in stacks, painted cubes cut into pieces, and dice. Explain with simple drawings, then give me 3 practice questions one at a time and wait for my answer each time.",
  },
  counting: {
    theme: "counting",
    title: "Route Master",
    minutes: 8,
    idea: [
      "Counting questions need a system, not luck. List things in order so you never miss or repeat one.",
      "Routes on a grid (only right or up): write at every corner how many ways lead there. It's the sum of the corner to the left and the corner below.",
      "Choosing one of each: 3 shirts and 2 trousers make 3 × 2 = 6 outfits. Multiply the choices.",
    ],
    play: { widget: "routes", intro: "Fill the grid corner by corner. Click a corner to reveal how many routes lead there from the bottom-left." },
    example: {
      question: "You walk from the bottom-left to the top-right of a 2×2 grid of streets, only going right or up. How many routes are there?",
      steps: ["Every corner on the bottom row and left column can be reached in 1 way.", "The middle corner: 1 (from the left) + 1 (from below) = 2.", "Keep adding: the top-right corner gets 3 + 3 = 6 routes."],
    },
    traps: ["Drawing routes one by one and losing track. Use the numbers instead.", "Forgetting that order sometimes matters (12 and 21 are different numbers) and sometimes doesn't (a pair of friends)."],
    check: [
      { q: "You have 4 T-shirts and 3 pairs of shorts. How many different outfits?", choices: ["7", "12", "16", "24"], answer: 1, why: "For each T-shirt there are 3 shorts: 4 × 3 = 12." },
      { q: "How many two-digit numbers can you make with the digits 1, 2 and 3, if a digit may be used twice?", choices: ["6", "8", "9", "12"], answer: 2, why: "3 choices for the first digit and 3 for the second: 3 × 3 = 9." },
      { q: "4 friends all shake hands with each other once. How many handshakes?", choices: ["4", "6", "8", "12"], answer: 1, why: "Each of 4 shakes 3 hands: 4 × 3 = 12, but every handshake was counted twice: 12 ÷ 2 = 6." },
    ],
    ask: "Help me get better at counting puzzles for a maths contest: routes on a grid, how many ways to choose or arrange things, and handshakes. Explain the tricks simply with drawings, then give me 3 practice questions one at a time and wait for my answer each time.",
  },
  views: {
    theme: "views",
    title: "Mirror Mind",
    minutes: 8,
    idea: [
      "A mirror at the side swaps left and right. Top and bottom stay where they are.",
      "A half turn (180°) swaps left and right AND top and bottom. A quarter turn moves the top to the side.",
      "Stuck? Follow one special corner or one dot of the shape, not the whole shape at once.",
    ],
    play: { widget: "mirror", intro: "Flip and turn the shape. Can you match the target in as few moves as possible?" },
    example: {
      question: "A clock with no numbers shows 3 o'clock. What time does its mirror image seem to show?",
      steps: ["At 3 o'clock the hour hand points right, the minute hand up.", "A mirror swaps left and right, so the hour hand now points left; the minute hand still points up.", "Hour hand left, minute hand up: it looks like 9 o'clock."],
    },
    traps: ["Mixing up a flip (mirror) with a turn (rotation). A turn never changes a left hand into a right hand.", "Mirroring the order of letters but forgetting to mirror each letter."],
    check: [
      { q: "Which letter looks exactly the same after a half turn (180°)?", choices: ["N", "E", "A", "T"], answer: 0, why: "Turn N upside down and it's still N. E, A and T end up upside down." },
      { q: "An arrow points to the right. You turn it a quarter turn clockwise. Where does it point now?", choices: ["Up", "Down", "Left", "Right"], answer: 1, why: "Clockwise goes like a clock's hands: from right (3 o'clock) to down (6 o'clock)." },
      { q: "You hold up your right hand in front of a mirror. The person in the mirror raises their…", choices: ["right hand", "left hand", "both hands", "no hand"], answer: 1, why: "The mirror swaps left and right, so it looks like a left hand." },
    ],
    ask: "Help me get better at mirror and rotation puzzles for a maths contest: mirror images, half and quarter turns, and what a shape looks like from another side. Explain simply with drawings, then give me 3 practice questions one at a time and wait for my answer each time.",
  },
  areas: {
    theme: "areas",
    title: "Area Ninja",
    minutes: 8,
    idea: [
      "Rectangle: length × width. Triangle: half of base × height. Height means straight up from the base.",
      "Shaded part? Often easier as the whole shape minus the white part.",
      "Slide the top point of a triangle along a line parallel to the base: the area doesn't change.",
    ],
    play: { widget: "area", intro: "Drag the top point of the triangle left and right. Watch what happens to its area, and why." },
    example: {
      question: "A square of 10 cm by 10 cm has a square hole of 4 cm by 4 cm in the middle. How big is the rest?",
      steps: ["Whole square: 10 × 10 = 100 cm².", "Hole: 4 × 4 = 16 cm².", "Rest: 100 − 16 = 84 cm²."],
    },
    traps: ["Mixing up area (cm², inside) and perimeter (cm, around the edge).", "Forgetting the half for a triangle, or using a slanted side as the height."],
    check: [
      { q: "A triangle has base 6 cm and height 4 cm. What is its area?", choices: ["10 cm²", "12 cm²", "20 cm²", "24 cm²"], answer: 1, why: "Half of base × height: 6 × 4 = 24, half of that is 12." },
      { q: "What is the perimeter of a rectangle of 5 cm by 3 cm?", choices: ["8 cm", "15 cm", "16 cm", "30 cm"], answer: 2, why: "Around the edge: 5 + 3 + 5 + 3 = 16 cm. (15 is the area, in cm².)" },
      { q: "An 8 by 8 square has a white triangle in one corner with two sides of 4. What area is left shaded?", choices: ["48", "56", "60", "62"], answer: 1, why: "Whole: 64. Triangle: half of 4 × 4 = 8. Shaded: 64 − 8 = 56." },
    ],
    ask: "Help me get better at area and perimeter puzzles for a maths contest, especially shaded parts of shapes. Explain the tricks (whole minus part, cutting and moving pieces, triangles) simply with drawings, then give me 3 practice questions one at a time and wait for my answer each time.",
  },
  fractions: {
    theme: "fractions",
    title: "Fraction Lab",
    minutes: 8,
    idea: [
      "'Of' means times: ¾ of 20 = 20 ÷ 4 × 3 = 15.",
      "Know the pairs by heart: ½ = 50%, ¼ = 25%, ⅕ = 20%, 1/10 = 10%, ¾ = 75%.",
      "Two discounts one after the other don't add up: the second one is taken of the new, lower price.",
    ],
    play: { widget: "fraction", intro: "Split the bar and shade parts of it. See the same amount as a fraction, a percentage and a decimal." },
    example: {
      question: "A game costs €40. It gets 25% off, and then another 10% off the new price. What does it cost now?",
      steps: ["25% of €40 = €10, so the price becomes €30.", "10% of €30 = €3, so the price becomes €27.", "Answer: €27. Not €26, which you'd get by taking 35% off at once."],
    },
    traps: ["Adding percentages that are taken of different amounts.", "Comparing fractions by looking only at the bottom number: ⅓ is bigger than ¼."],
    check: [
      { q: "What is 30% of 50?", choices: ["15", "20", "30", "35"], answer: 0, why: "10% of 50 is 5, so 30% is 3 × 5 = 15." },
      { q: "A price of €80 gets 25% off, and then 25% off the new price. What is the final price?", choices: ["€40", "€45", "€50", "€60"], answer: 1, why: "25% of 80 is 20: €60. 25% of 60 is 15: €45." },
      { q: "Which is the biggest?", choices: ["3/5", "2/3", "5/8", "7/12"], answer: 1, why: "As decimals: 0.6, 0.667, 0.625 and 0.583. So 2/3." },
    ],
    ask: "Help me get better at fractions and percentages for a maths contest: 'of' questions, discounts one after another, and comparing fractions. Explain simply with bar drawings, then give me 3 practice questions one at a time and wait for my answer each time.",
  },
  digits: {
    theme: "digits",
    title: "Digit Detective",
    minutes: 8,
    idea: [
      "Write an unknown number as boxes: □□□. Fill the digits you're sure of first.",
      "The last digit of a sum or product only depends on the last digits. The last digits of powers repeat in a cycle.",
      "Smallest number with some digit sum? Put the big digits at the end: digit sum 20 with three digits → 299.",
    ],
    play: { widget: "lastDigit", intro: "Pick a number and keep multiplying by it. Watch the last digit: when does it start repeating?" },
    example: {
      question: "What is the last digit of 2 × 2 × 2 × … with 10 twos?",
      steps: ["Last digits of 2, 4, 8, 16, 32: 2, 4, 8, 6, then 2 again. A cycle of 4.", "10 twos: 10 = 4 + 4 + 2, so we end at the 2nd place of the cycle.", "The 2nd place is 4. (Check: 2¹⁰ = 1024.)"],
    },
    traps: ["Forgetting that a number can't start with 0.", "Counting the numbers from 10 to 20: there are 11, not 10."],
    check: [
      { q: "What is the last digit of 3 multiplied by itself 10 times (3¹⁰)?", choices: ["1", "3", "7", "9"], answer: 3, why: "Last digits of powers of 3 go 3, 9, 7, 1 and repeat. 10 = 4 + 4 + 2, so it's the 2nd one: 9." },
      { q: "How many digits do you write to write all numbers from 1 to 20?", choices: ["20", "29", "31", "40"], answer: 2, why: "1 to 9: 9 digits. 10 to 20: 11 numbers × 2 = 22 digits. Total 31." },
      { q: "What is the smallest three-digit number whose digits add up to 20?", choices: ["199", "299", "389", "992"], answer: 1, why: "Starting with 1, the most you get is 1 + 9 + 9 = 19. So start with 2: 2 + 9 + 9 = 20 → 299." },
    ],
    ask: "Help me get better at digit puzzles for a maths contest: last digits of big numbers, digit sums, and finding hidden digits. Explain simply, then give me 3 practice questions one at a time and wait for my answer each time.",
  },
  folding: {
    theme: "folding",
    title: "Net Ninja",
    minutes: 8,
    idea: [
      "A net of a cube is 6 squares that fold up into a cube. There are 11 different ones.",
      "In a straight row of squares, squares two apart become opposite faces.",
      "Squares that touch in the net along an edge are never opposite.",
    ],
    play: { widget: "net", intro: "Build your own net: click squares on and off (exactly 6). The app tells you if it folds into a cube, and which squares end up opposite each other." },
    example: {
      question: "A net is shaped like a plus sign with one extra square under the bottom arm. Which square is opposite the centre?",
      steps: ["Put the centre square down as the floor. The four arms fold up as walls.", "The extra square hangs from the bottom wall, so it folds over the top.", "It becomes the lid: opposite the centre."],
    },
    traps: ["Thinking any 6 squares will do: a 2×3 block can't fold into a cube.", "Forgetting that squares meeting at a corner (not an edge) can end up as neighbours."],
    check: [
      { q: "Can six squares in a 2 × 3 block fold into a cube?", choices: ["Yes", "No"], answer: 1, why: "Squares in the block would overlap when folded: you can't make a lid." },
      { q: "In a row of 4 squares A, B, C, D (part of a net), which square is opposite A?", choices: ["B", "C", "D"], answer: 1, why: "In a straight row, squares two apart are opposite: A and C, B and D." },
      { q: "Two squares share an edge in the net. In the cube they are…", choices: ["opposite", "next to each other", "it depends"], answer: 1, why: "A shared edge stays a shared edge after folding, so they are neighbours." },
    ],
    ask: "Help me get better at cube nets and folding paper for a maths contest: which nets fold into a cube, which faces end up opposite, and what folded-and-cut paper looks like unfolded. Explain simply with drawings, then give me 3 practice questions one at a time and wait for my answer each time.",
  },
  angles: {
    theme: "angles",
    title: "Angle Hunter",
    minutes: 8,
    idea: [
      "Straight line: 180°. All the way round a point: 360°.",
      "The three angles of a triangle add up to 180°; the four angles of a four-sided shape add up to 360°.",
      "Isosceles triangle: two equal sides, and the two angles at the base are equal. Equilateral: every angle is 60°.",
    ],
    play: { widget: "angles", intro: "Drag the corners of the triangle anywhere. The angles change, but their total doesn't." },
    example: {
      question: "In an isosceles triangle the top angle is 40°. How big is each base angle?",
      steps: ["The three angles add up to 180°.", "180° − 40° = 140° for the two base angles together.", "They are equal: 140° ÷ 2 = 70° each."],
    },
    traps: ["Measuring by eye: contest drawings are often not to scale.", "Mixing up 180° (straight line, triangle) and 360° (full turn, four-sided shape)."],
    check: [
      { q: "Two angles of a triangle are 50° and 60°. What is the third?", choices: ["60°", "70°", "80°", "90°"], answer: 1, why: "180° − 50° − 60° = 70°." },
      { q: "Three angles meet at a point: 90°, 120° and x. What is x?", choices: ["90°", "120°", "150°", "170°"], answer: 2, why: "All the way round is 360°: 360° − 90° − 120° = 150°." },
      { q: "The base angles of an isosceles triangle are both 70°. What is the top angle?", choices: ["40°", "50°", "70°", "110°"], answer: 0, why: "180° − 70° − 70° = 40°." },
    ],
    ask: "Help me get better at angle puzzles for a maths contest: triangles, straight lines, angles around a point and isosceles triangles. Explain simply with drawings, then give me 3 practice questions one at a time and wait for my answer each time.",
  },
};
