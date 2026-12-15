import { useContext, useState } from "react";
import { MeContext } from "../contest";
import { track } from "../usage";

const GEMINI = "https://gemini.google.com/guided-learning?query=";

/** The prompt sent to Gemini. Only the question goes along: never the student's name or scores. */
export function askAiPrompt(q: { paper: string; year: number; number: number; answer: string; text?: string }): string {
  const lines = [
    `I'm 11 and practising for the Kangaroo maths contest (${q.paper} ${q.year}, question ${q.number}). I've pasted the question picture below.`,
    `The right answer is ${q.answer}.`,
    "Please explain simply, step by step, why that answer is right. Use a drawing or diagram where it helps. Use short sentences and no hard words. Then give me one similar question to try, without the answer.",
  ];
  if (q.text) lines.push(`The question text, in case the picture didn't paste (it may be a bit messy): ${q.text.slice(0, 500)}`);
  return lines.join("\n\n");
}

/**
 * "Ask AI": copies the question picture, then opens Gemini with a ready prompt in a new tab.
 * Links can't carry a picture, so the student pastes it (⌘V / Ctrl+V). Only shown when the admin turned it on.
 */
export function AskAi({ imageUrl, paper, year, number, answer, text }: { imageUrl: string; paper: string; year: number; number: number; answer: string; text?: string }) {
  const me = useContext(MeContext);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  if (!me?.askAi) return null;

  const open = () => {
    track("ask_ai");
    // Start the copy inside the click (browsers allow the clipboard only then), and open the tab straight away.
    try {
      const png = fetch(imageUrl, { credentials: "same-origin" }).then((r) => r.blob()).then((b) => (b.type === "image/png" ? b : new Blob([b], { type: "image/png" })));
      void navigator.clipboard
        .write([new ClipboardItem({ "image/png": png })])
        .then(() => setCopied("yes"), () => setCopied("no"));
    } catch {
      setCopied("no");
    }
    window.open(GEMINI + encodeURIComponent(askAiPrompt({ paper, year, number, answer, text })), "_blank", "noopener,noreferrer");
  };

  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  return (
    <div className="ask-ai">
      <button type="button" className="btn small" onClick={open}>
        ✨ Ask AI to explain
      </button>
      {copied === "yes" && <p className="muted small-line">Gemini opened in a new tab. The question picture is copied: press {mac ? "⌘V" : "Ctrl+V"} there, then send.</p>}
      {copied === "no" && <p className="muted small-line">Gemini opened in a new tab. The picture couldn't be copied: take a screenshot of the question and paste it there.</p>}
    </div>
  );
}
