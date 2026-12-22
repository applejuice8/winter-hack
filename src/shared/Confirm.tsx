import { useEffect, useRef, useState } from "react";

/** Asks once more in place, because these actions cannot be undone. */
export function Confirm({ label, question, yes, run }: { label: string; question: string; yes: string; run: () => void }) {
  const [asking, setAsking] = useState(false);
  const asked = useRef(false);
  const first = useRef<HTMLButtonElement>(null);
  // Focus follows the question, and comes back when it is dismissed.
  useEffect(() => { if (asked.current) first.current?.focus(); }, [asking]);
  const ask = (next: boolean) => { asked.current = true; setAsking(next); };
  // The button may be gone afterwards, so whoever runs the action decides where focus goes.
  const confirm = () => { asked.current = false; setAsking(false); run(); };

  if (!asking) return <button ref={first} className="btn sec" type="button" onClick={() => ask(true)}>{label}</button>;
  return (
    <div className="confirm" role="group" aria-label={question} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); ask(false); } }}>
      <span>{question}</span>
      <button className="btn danger" type="button" onClick={confirm}>{yes}</button>
      <button ref={first} className="btn sec" type="button" onClick={() => ask(false)}>Cancel</button>
    </div>
  );
}
