import { Icon } from "../../shared/Icon";
import type { Report } from "../../shared/types";
import { minus } from "../text";
import { PolicyStatus } from "./PolicyStatus";

function Mismatches({ report, showBehavior, retry }: Props) {
  const { score, policy } = report;
  const waiting = policy.status !== "ready";
  return (
    <div>
      <h2>{score.flags.length ? "Where the policy and the site disagree" : "Policy versus behavior"}</h2>
      <div className="stack">
        {score.flags.map((f) => (
          <article key={f.code + f.title} className={`flag ${f.severity === "Medium" ? "med" : ""}`}>
            <header>
              <Icon name="alert" /><h3>{f.title}</h3>
              <span className="sev">{f.severity}{f.points ? `, ${minus(f.points)}` : ""}</span>
            </header>
            <dl>
              <div>
                <dt>Policy says</dt>
                <dd>
                  <span className={f.quoted ? "q" : ""}>{f.quoted ? `“${f.policySays}”` : f.policySays}</span>
                  {f.quoted && <span className="ver"> <Icon name="check" />Found in policy</span>}
                </dd>
              </div>
              <div>
                <dt>Site does</dt>
                <dd>{f.siteDoes} <button className="link" onClick={showBehavior}>See the evidence</button></dd>
              </div>
            </dl>
          </article>
        ))}
        {waiting && <PolicyStatus report={report} retry={retry} />}
        {!waiting && !score.flags.length && (
          <div className="agree">
            <Icon name="check" />
            <p><b>No mismatch found</b>Nothing this page did contradicts a clear statement in its policy.</p>
          </div>
        )}
        {score.notes.map((n) => <p key={n} className="caveat">{n}</p>)}
      </div>
    </div>
  );
}

function Ledger({ report: { score, policy, partial } }: { report: Report }) {
  return (
    <div>
      <h2>How the grade adds up</h2>
      <div className="ledger">
        <div className="row start"><span className="lbl">Starting score</span><i className="dots" /><span className="pts">100</span></div>
        {score.deductions.map((d) => (
          <details key={d.code}>
            <summary>
              <Icon name="chev" className="chev" /><span className="lbl">{d.label}</span><i className="dots" />
              <span className="pts neg">{minus(d.points)}</span>
            </summary>
            <div className="ev"><p>{d.evidence}</p><p className="rule">{d.rule}</p></div>
          </details>
        ))}
        {score.behaviorOnly && (
          <div className="pendrow"><span>Policy checks</span><i className="dots" /><span>{policy.status === "pending" && !partial ? "pending" : "not run"}</span></div>
        )}
        <div className="total">
          <span className="lbl">Total</span><i className="dots" /><span className="tv">{score.score}</span>
          <span className="tg" aria-label={`Grade ${score.grade}`}>{score.grade}</span>
        </div>
      </div>
    </div>
  );
}

type Props = { report: Report; showBehavior: () => void; retry: () => void };

export function ReportTab(props: Props) {
  return <><Mismatches {...props} /><Ledger report={props.report} /></>;
}
