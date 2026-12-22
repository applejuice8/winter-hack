import { useState, type ReactNode } from "react";
import { Icon } from "../../shared/Icon";
import type { Flag, Report } from "../../shared/types";
import { pieces } from "../pieces";
import { contradicts, minus, plural } from "../text";
import type { Section } from "./Hero";
import { PolicyStatus } from "./PolicyStatus";

type Props = { report: Report; open: (section: Section) => void; retry: () => void; reload: () => void; active: string | null; setActive: (code: string | null) => void; rest: () => void };

type Sides = {
  tone: "bad" | "unsure" | "same"; sign: "unequal" | "ask" | "equal"; title: string; pill: string;
  says?: string; quoted?: boolean; does: ReactNode; note?: string; more: () => void;
};
/** About four lines. Longer quotes start folded, so what the site does stays in view. */
const LONG_QUOTE = 190;

function Quote({ text }: { text: string }) {
  const [full, setFull] = useState(false);
  const long = text.length > LONG_QUOTE;
  return (
    <>
      <blockquote className={long && !full ? "cut" : ""}>“{text}”</blockquote>
      <span className="ver"><Icon name="quote" />Exact quote from the policy{long && <button className="link" aria-expanded={full} onClick={() => setFull(!full)}>{full ? "Show less" : "Show full quote"}</button>}</span>
    </>
  );
}

/** The core idea of the product: the promise on top, what happened underneath. */
function Compare({ tone, sign, title, pill, says, quoted, does, note, more }: Sides) {
  return (
    <article className={`compare ${tone}`}>
      <header><h2>{title}</h2><span className="sev">{pill}</span></header>
      <dl>
        {says && <div>
          <dt>Policy says</dt>
          <dd>{quoted ? <Quote text={says} /> : says}</dd>
        </div>}
        <div className="did">
          {says && <span className="vs"><Icon name={sign} /></span>}
          <dt>Site does</dt>
          <dd>{does}<br /><button className="link" onClick={more}>See the evidence</button></dd>
        </div>
      </dl>
      {note && <p className="aside">{note}</p>}
    </article>
  );
}

function Finding({ flag: f, report: { observed, score }, open }: { flag: Flag; report: Report; open: Props["open"] }) {
  const bad = contradicts(f);
  const early = observed.permissions.filter((p) => p.beforeInteraction);
  const cost = score.deductions.find((d) => d.code === "B3");
  const asked = f.code === "M4" || (f.code === "M3" && early.some((p) => p.kind === "location"));
  return (
    <Compare
      tone={bad ? "bad" : "unsure"} sign={bad ? "unequal" : "ask"} title={f.title} quoted={f.quoted} does={f.siteDoes}
      pill={bad ? `${f.severity}${f.points ? `, ${minus(f.points)}` : ""}` : f.code === "M3" ? "Not covered" : "Worth knowing"}
      // M4 is about asking too early, which no policy speaks to, so there is no promise to show.
      says={f.code === "M4" ? undefined : f.policySays}
      note={asked && cost ? `Asking before you did anything takes ${early.length === 1 ? `${-cost.points} points` : "points"} off the grade.` : undefined}
      more={() => open(f.code === "M1" ? "trackers" : f.code === "M2" ? "advertising" : "permissions")}
    />
  );
}

/** With nothing contradicted, still show both sides, so the check itself is visible. */
function NoContradiction({ report: { policy, observed }, open }: Pick<Props, "report" | "open">) {
  if (policy.status !== "ready") return null;
  const { usesAdvertisingTracking: ads, sharesWithThirdParties: shares } = policy.result.analysis;
  const all = Object.values(observed.companies);
  const count = all.filter((c) => c.category === "advertising").length;
  const note = "Being open about it does not make it private, so it still lowers the grade.";
  if (ads.value === "yes" && ads.quote && count) {
    return (
      <Compare
        tone="same" sign="equal" title="The policy admits ad tracking" pill="No contradiction" quoted says={ads.quote} note={note}
        does={`Contacted ${plural(count, "advertising company", "advertising companies")}.`} more={() => open("advertising")}
      />
    );
  }
  // Sharing can mean a hosting company, so this does not say that the policy covers these trackers.
  if (shares.value === "yes" && shares.quote && all.length) {
    return (
      <Compare
        tone="same" sign="ask" title="The policy says it shares data" pill="Not clear" quoted says={shares.quote}
        does={`Contacted ${plural(all.length, "tracking company", "tracking companies")}.`} note="The policy may mean other companies. Tracking lowers the grade either way."
        more={() => open("trackers")}
      />
    );
  }
  return (
    <div className="card info good">
      <Icon name="check" />
      <div><h2>No contradiction found</h2><p>Nothing this page did goes against a clear statement in its policy.</p></div>
    </div>
  );
}

function Ledger({ report: { score, policy, partial }, active, setActive, rest }: Pick<Props, "report" | "active" | "setActive" | "rest">) {
  const light = (code: string) => ({ onPointerEnter: () => setActive(code), className: code === active ? "on" : "" });
  return (
    <section className="card">
      <h2>How the grade adds up</h2>
      <div className="ledger" onPointerLeave={rest}>
        <div className="meter" aria-hidden="true" data-grade={score.grade}>
          {score.score > 0 && <i className="left" style={{ flexGrow: score.score }} />}
          {pieces(score).map((p) => <i key={p.code} style={{ flexGrow: p.size }} {...light(p.code)} />)}
        </div>
        <div className="row"><span>Starting score</span><i className="dots" /><span className="pts">100</span></div>
        {score.deductions.map((d) => (
          <details key={d.code} id={`d-${d.code}`} {...light(d.code)} onFocus={() => setActive(d.code)} onBlur={() => setActive(null)}>
            <summary>
              <Icon name="chev" className="chev" /><span>{d.label}</span><i className="dots" />
              <span className="pts neg">{minus(d.points)}</span>
            </summary>
            <div className="ev"><p>{d.evidence}</p><p>{d.rule.replace(/^Rule \w+:/, "Rule:")}</p></div>
          </details>
        ))}
        {score.behaviorOnly && (
          <div className="row pend"><span>Policy checks</span><i className="dots" /><span>{policy.status === "pending" && !partial ? "pending" : "not run"}</span></div>
        )}
        <div className="total">
          <span className="lbl">Total{score.behaviorOnly && " so far"}</span><i className="dots" /><span className="tv">{score.score}</span>
          <span className="tg" data-grade={score.grade}><span className="sr">Grade </span>{score.grade}</span>
        </div>
      </div>
    </section>
  );
}

export function ReportTab({ report, open, retry, reload, active, setActive, rest }: Props) {
  const { score, policy, owner } = report;
  // Contradictions first, then other findings, so the first cards are the ones the tab counts.
  const findings = [...score.flags].sort((a, b) => Number(contradicts(b)) - Number(contradicts(a)));
  return (
    <>
      {findings.map((f) => <Finding key={f.code + f.title} flag={f} report={report} open={open} />)}
      {policy.status !== "ready" ? <PolicyStatus report={report} retry={retry} reload={reload} /> : !score.flags.some(contradicts) && <NoContradiction report={report} open={open} />}
      {score.notes.map((n) => <p key={n} className="card note">{n}</p>)}
      {owner && (
        <div className="card info">
          <Icon name="eye" />
          <div><h2>{owner} runs this site</h2><p>It also tracks people on other sites. What it collects here is not part of the grade.</p></div>
        </div>
      )}
      <Ledger report={report} active={active} setActive={setActive} rest={rest} />
      <p className="fine">The grade is a rule-based estimate, not legal advice.</p>
    </>
  );
}
