import type { ReactNode } from "react";
import { Icon } from "../../shared/Icon";
import type { Claim, Report } from "../../shared/types";
import { day, openTab, plural, shortUrl } from "../text";
import { PolicyStatus } from "./PolicyStatus";

/** "un" means the policy does not say. "fact" is neither good nor bad. */
type Tone = "ok" | "no" | "un" | "fact";
const ICON = { ok: "check", no: "alert", un: "dash" } as const;

function Line({ tone, quote, action, children }: { tone: Tone; quote?: string | null; action?: ReactNode; children: ReactNode }) {
  return (
    <li className={tone}>
      {tone === "fact" ? <i className="dot" /> : <Icon name={ICON[tone]} />}
      <div>
        {quote ? (
          <details className="quote">
            <summary><span>{children}</span><span className="show">Quote<Icon name="chev" className="chev" /></span></summary>
            <blockquote>“{quote}”</blockquote>
          </details>
        ) : children}
        {action}
      </div>
    </li>
  );
}

function ClaimLine({ claim, yes, no, unclear, contradicted, noIsGood = true }: {
  claim: Claim; yes: string; no: string; unclear: string; contradicted?: boolean; noIsGood?: boolean;
}) {
  if (claim.value === "unclear") return <Line tone="un">{unclear}</Line>;
  if (claim.value === "yes") return <Line tone={noIsGood ? "fact" : "ok"} quote={claim.quote}>{yes}</Line>;
  return (
    <Line tone={contradicted ? "no" : "ok"} quote={claim.quote}>
      {no}{contradicted && <span className="against">Contradicted by what the page does.</span>}
    </Line>
  );
}

export function PolicyTab({ report, retry, reload }: { report: Report; retry: () => void; reload: () => void }) {
  const { policy, score, observed } = report;
  if (policy.status !== "ready") return <PolicyStatus report={report} retry={retry} reload={reload} />;
  const { analysis: a, url, via, analyzedAt, dropped } = policy.result;
  const flagged = (code: string) => score.flags.some((f) => f.code === code);
  const seen = Object.keys(observed.companies);
  return (
    <>
      <div className="src">
        <span>Read from <button className="link" onClick={() => openTab(url)}>{shortUrl(url)}</button></span>
        <span>{via}, <time dateTime={analyzedAt} style={{ whiteSpace: "nowrap" }}>{day(analyzedAt)}</time></span>
      </div>
      {a.summary.length > 0 && (
        <section className="card"><h2>In short</h2><ul className="claims">{a.summary.map((s) => <Line key={s} tone="fact">{s}</Line>)}</ul></section>
      )}
      <div className="nutri">
        <h2>Privacy facts</h2>
        <section>
          <h3>What is collected</h3>
          <ul className="claims">
            {a.dataCollected.map((d) => <Line key={d.type + d.quote} tone="fact" quote={d.quote}>{d.type}</Line>)}
            {!a.dataCollected.length && <Line tone="un">No clear list was found in the policy.</Line>}
            <ClaimLine claim={a.collectsLocation} yes="Location data" no="Says it does not collect your location." unclear="Location: no clear statement." contradicted={flagged("M3")} />
          </ul>
        </section>
        <section>
          <h3>Who receives it</h3>
          <ul className="claims">
            <ClaimLine claim={a.sharesWithThirdParties} yes="Says it shares data with other companies." no="Says it does not share data with third parties." unclear="Sharing with third parties: no clear statement." contradicted={flagged("M1")} />
            <ClaimLine claim={a.sellsData} yes="Says it sells personal data." no="Says it does not sell your data." unclear="Selling data: no clear statement." />
            <ClaimLine claim={a.usesAdvertisingTracking} yes="Says it uses advertising tracking." no="Says it does not use advertising tracking." unclear="Advertising tracking: no clear statement." contradicted={flagged("M2")} />
            <Line tone={seen.length ? "fact" : "ok"}>
              {seen.length ? <>Seen on this page: {seen.slice(0, 6).join(", ")}{seen.length > 6 ? ` and ${seen.length - 6} more` : ""}.</> : "No tracking companies seen on this page."}
            </Line>
          </ul>
        </section>
        <section>
          <h3>How long it is kept</h3>
          <ul className="claims"><Line tone={a.retention.quote ? "ok" : "un"} quote={a.retention.quote}>{a.retention.quote ? a.retention.summary : "Not stated."}</Line></ul>
        </section>
        <section>
          <h3>Your rights</h3>
          <ul className="claims">
            {a.userRights.map((r) => <Line key={r.right + r.quote} tone="ok" quote={r.quote}>{r.right}</Line>)}
            {!a.userRights.length && <Line tone="un">None described.</Line>}
          </ul>
        </section>
        <section>
          <h3>How to opt out</h3>
          <ul className="claims">
            {a.optOut.map((o) => (
              <Line key={o.step + o.quote} tone="ok" quote={o.quote} action={o.url && <button className="link" onClick={() => openTab(o.url!)}>Open the page</button>}>
                {o.step}
              </Line>
            ))}
            {!a.optOut.length && <Line tone="un">This policy does not say how to opt out.</Line>}
          </ul>
        </section>
      </div>
      {dropped > 0 && <p className="fine">{plural(dropped, "claim")} could not be matched to the policy text and {dropped === 1 ? "was" : "were"} left out.</p>}
      <p className="fine">AI can misread a policy. The label shows the quote behind each statement so you can check it. The “In short” lines are the AI’s own wording.</p>
    </>
  );
}
