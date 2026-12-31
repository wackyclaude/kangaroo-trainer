import { useContext, useState } from "react";
import type { Me } from "../../shared/types";
import { MeContext } from "../contest";
import { track } from "../usage";

export const GEMINI = "https://gemini.google.com/guided-learning?query=";
export const CHATGPT = "https://chatgpt.com/?q=";
export const CLAUDE = "https://claude.ai/new?q=";

/** Roughly how old: ChatGPT needs 13+ (with a parent's permission); unknown birth year counts as too young. */
export function ageOf(me: Pick<Me, "birthYear">, now = new Date()): number | null {
  return me.birthYear ? now.getFullYear() - me.birthYear : null;
}

/** Which AI tutors this person may open. Claude needs 18+, so students never get it; the admin does ("do it together"). */
export function aiTools(me: Me | null): { gemini: boolean; chatgpt: boolean; claude: boolean } {
  if (!me) return { gemini: false, chatgpt: false, claude: false };
  if (me.role === "parent") return { gemini: true, chatgpt: true, claude: true };
  const age = ageOf(me);
  return { gemini: me.askAi, chatgpt: me.askAi && age !== null && age >= 13, claude: false };
}

/** The prompt for one question. Only the question goes along: never the student's name or scores. */
export function askAiPrompt(q: { paper: string; year: number; number: number; answer: string; text?: string }): string {
  const lines = [
    `I'm a secondary-school student practising for the Kangaroo maths contest (${q.paper} ${q.year}, question ${q.number}). I'll paste the question picture.`,
    `The right answer is ${q.answer}.`,
    "Please explain simply, step by step, why that answer is right. Use a drawing or diagram where it helps. Use short sentences and no hard words. Then give me one similar question to try, without the answer.",
  ];
  if (q.text) lines.push(`The question text, in case the picture didn't paste (it may be a bit messy): ${q.text.slice(0, 500)}`);
  return lines.join("\n\n");
}

const isMac = () => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** Copies a picture inside the click (browsers allow the clipboard only then). */
function copyPicture(url: string): Promise<boolean> {
  try {
    const png = fetch(url, { credentials: "same-origin" })
      .then((r) => r.blob())
      .then((b) => (b.type === "image/png" ? b : new Blob([b], { type: "image/png" })));
    return navigator.clipboard.write([new ClipboardItem({ "image/png": png })]).then(
      () => true,
      () => false,
    );
  } catch {
    return Promise.resolve(false);
  }
}

/**
 * Links that open an AI tutor in a new tab with a ready prompt, plus "Copy prompt".
 * With a picture, it's copied first so the student can paste it there. Hidden unless the admin turned Ask AI on.
 */
export function AiLinks({ prompt, imageUrl, label = "Ask AI to explain" }: { prompt: string; imageUrl?: string; label?: string }) {
  const me = useContext(MeContext);
  const tools = aiTools(me);
  const [note, setNote] = useState("");
  if (!tools.gemini && !tools.chatgpt && !tools.claude) return null;
  const paste = isMac() ? "⌘V" : "Ctrl+V";

  const open = (base: string, name: string) => {
    track("ask_ai");
    if (imageUrl)
      void copyPicture(imageUrl).then((ok) => setNote(ok ? `${name} opened in a new tab. The question picture is copied: press ${paste} there.` : `${name} opened in a new tab. The picture couldn't be copied: take a screenshot of the question and paste it there.`));
    else setNote(`${name} opened in a new tab.`);
    window.open(base + encodeURIComponent(prompt), "_blank", "noopener,noreferrer");
  };
  const copy = () => {
    void navigator.clipboard?.writeText(prompt).then(
      () => setNote("Prompt copied. Paste it into your AI tutor."),
      () => setNote("Couldn't copy. Select the prompt below instead."),
    );
  };

  return (
    <div className="ask-ai stack">
      <div className="row">
        <span className="ask-ai-label">✨ {label}:</span>
        {tools.gemini && (
          <button type="button" className="btn small" onClick={() => open(GEMINI, "Gemini")}>
            Gemini
          </button>
        )}
        {tools.chatgpt && (
          <button type="button" className="btn small" onClick={() => open(CHATGPT, "ChatGPT")}>
            ChatGPT
          </button>
        )}
        {tools.claude && (
          <button type="button" className="btn small" onClick={() => open(CLAUDE, "Claude")} title="Claude is 18+: use it together with the student">
            Claude (together)
          </button>
        )}
        <button type="button" className="btn small quiet" onClick={copy}>
          Copy prompt
        </button>
      </div>
      {note && (
        <p className="muted small-line" role="status">
          {note}
        </p>
      )}
    </div>
  );
}

/** Under a worked solution: the AI links for this question. */
export function AskAi({ imageUrl, paper, year, number, answer, text }: { imageUrl: string; paper: string; year: number; number: number; answer: string; text?: string }) {
  return <AiLinks prompt={askAiPrompt({ paper, year, number, answer, text })} imageUrl={imageUrl} />;
}
