import { useEffect, useRef, useState, type FormEvent } from "react";
import { HOSTED_URL } from "../../shared/hosted";
import { Icon } from "../../shared/Icon";
import { openOptions } from "../text";
import type { useChat } from "../useChat";
import type { ModelState } from "../useModel";
import { ModelPicker } from "./ModelPicker";

const SUGGESTIONS = [
  "Why did it get this grade?",
  "Does it sell or share my data?",
  "What does the policy say about location?",
  "How do I opt out?",
];

export function ChatTab({ chat, model }: { chat: ReturnType<typeof useChat>; model: ModelState }) {
  const { turns, busy, ask, clear } = chat;
  const blocked = model.status === "missing";
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [turns, busy]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || busy || blocked) return;
    void ask(draft);
    setDraft("");
  };

  const hosted = model.hasKey === false && Boolean(HOSTED_URL);
  if (model.hasKey === false && !hosted) {
    return (
      <div className="card info">
        <Icon name="key" />
        <div className="stack">
          <div><h2>Questions need your own AI key</h2><p>Add an OpenAI key, or an OpenRouter key as a backup, and you can ask anything about this report.</p></div>
          <div className="inl"><button className="btn" onClick={openOptions}>Add a key</button></div>
        </div>
      </div>
    );
  }

  return (
    <>
      {!hosted && <ModelPicker model={model} />}
      {turns.length === 0 && (
        <section className="card chat-intro">
          <h2>Ask about this report</h2>
          <p>Answers come from what this page did and from its privacy policy, with the passages they rest on. {hosted ? "The PermissionLens server passes your question, the recent conversation and those passages to an AI provider." : "Your AI provider gets your question, the recent conversation and those passages."} The page address is not sent.</p>
          <ul className="suggest">
            {SUGGESTIONS.map((q) => <li key={q}><button className="btn sec" aria-disabled={busy || blocked} onClick={() => void ask(q)}>{q}</button></li>)}
          </ul>
        </section>
      )}
      <div className="thread" role="log" aria-live="polite" aria-label="Conversation">
        {turns.map((t, i) =>
          t.role === "user" ? <p key={i} className="bubble me">{t.content}</p>
          : t.role === "error" ? <p key={i} className="bubble err" role="alert">{t.content}</p>
          : (
            <div key={i} className="bubble bot">
              <p>{t.content}</p>
              {t.sources.length > 0 && (
                <details className="srcs">
                  <summary><span>Based on {t.sources.length === 1 ? "1 passage" : `${t.sources.length} passages`}</span><Icon name="chev" className="chev" /></summary>
                  <ul>{t.sources.map((s) => <li key={s.id}><b>{s.id} · {s.label}</b><blockquote>{s.text}</blockquote></li>)}</ul>
                </details>
              )}
              <small>{t.via}</small>
            </div>
          ),
        )}
        {busy && <p className="bubble bot"><span className="shine">Reading the report</span></p>}
        <div ref={end} />
      </div>
      <form className="ask" onSubmit={submit}>
        <label className="sr" htmlFor="q">Your question</label>
        <input id="q" value={draft} maxLength={500} autoComplete="off" placeholder="Ask anything about this site" onChange={(e) => setDraft(e.target.value)} />
        <button className="btn" type="submit" aria-disabled={busy || blocked || !draft.trim()}>Ask</button>
      </form>
      {turns.length > 0 && <button className="link note" onClick={clear}>Start over</button>}
    </>
  );
}
