import { useState } from "react";
import type { Grade, PageCookies, Report, TrackerCategory } from "../shared/types";
import { gradeColor, Icon, LedgerRow, plural } from "./ui";

type Ready = Extract<Report, { status: "ready" }>;

const GRADES: Grade[] = ["A", "B", "C", "D", "F"];
const WORDS: Record<Grade, string> = {
  A: "Little tracking",
  B: "Some tracking",
  C: "Mixed",
  D: "Poor",
  F: "Very poor",
};
const TAGS: Record<TrackerCategory, [label: string, className: string]> = {
  advertising: ["Advertising", "ad"],
  analytics: ["Analytics", "an"],
  other: ["Other tracking", "an"],
};
const minus = (points: number) => String(points).replace("-", "−");

export function SiteView({ report, tabId }: { report: Report | null | undefined; tabId?: number }) {
  if (report === undefined) return <div className="notice" role="status">Checking this page…</div>;
  if (report === null) {
    return (
      <div className="notice" role="alert">
        <h2>Something went wrong</h2>
        <p>This page could not be checked. Close this window and try again.</p>
      </div>
    );
  }
  if (report.status === "unsupported") {
    return (
      <div className="notice">
        <h2>Nothing to check here</h2>
        <p>Open a website to see who is tracking you on it.</p>
      </div>
    );
  }
  if (report.status === "not-loaded") {
    return report.problem === "insecure" ? (
      <div className="notice">
        <h2>Chrome stopped this page</h2>
        <p>
          Chrome could not open a secure connection to <b>{report.host}</b>, so the page has not
          loaded. If you choose to continue, PermissionLens will check it.
        </p>
      </div>
    ) : (
      <div className="notice">
        <h2>This page did not load</h2>
        <p>
          Chrome could not open <b>{report.host}</b>, so there is nothing to check.
        </p>
      </div>
    );
  }
  if (report.status === "reload") {
    return (
      <div className="notice">
        <h2>Reload to check this page</h2>
        <p>
          <b>{report.host}</b> was open before PermissionLens started watching, so some requests were
          missed.
        </p>
        <button className="btn" onClick={() => tabId !== undefined && void chrome.tabs.reload(tabId)}>
          Reload page
        </button>
      </div>
    );
  }
  return <ReadyView report={report} />;
}

function verdict({ companies }: Ready): string {
  if (!companies.length) {
    return "No tracking companies contacted so far. Some sites only start tracking after you accept cookies.";
  }
  const ads = companies.filter((c) => c.category === "advertising").length;
  const total = plural(companies.length, "tracking company", "tracking companies");
  const tail = ads === 0 ? "" : ads === companies.length ? ", all for advertising" : `, ${ads} for advertising`;
  return `This page contacted ${total}${tail}.`;
}

function ReadyView({ report }: { report: Ready }) {
  const [tab, setTab] = useState<"report" | "behavior">("report");
  const { score, grade } = report.score;
  const count = report.companies.length;
  return (
    <>
      <section className="gradeblock" style={gradeColor(grade)} aria-label="Privacy grade">
        <div className="gtop">
          <div className="tile" aria-hidden="true">{grade}</div>
          <div>
            <div className="site">
              <Icon name={report.secure ? "lock" : "alert"} />
              <b>{report.host}</b>
              <span>{report.secure ? "HTTPS" : "Not encrypted"}</span>
            </div>
            <div className="scoreline">
              <span className="score">{score}<small> / 100</small></span>
              <span className="gword">Grade {grade}: {WORDS[grade]}</span>
            </div>
            <p className="verdict">{verdict(report)}</p>
          </div>
        </div>
        {report.owner && (
          <p className="ownnote">
            <Icon name="alert" />
            <span>
              <b>{report.owner} runs this site</b> and tracks people on other sites. What it collects
              here is not part of the grade.
            </span>
          </p>
        )}
        <div className="scale" role="img" aria-label={`Grade scale, current grade ${grade}`}>
          {GRADES.map((g) => <span key={g} className={g === grade ? "on" : ""}>{g}</span>)}
        </div>
      </section>
      <div className="tabs" role="tablist">
        <button role="tab" id="t-report" aria-selected={tab === "report"} aria-controls="panel" onClick={() => setTab("report")}>
          Report
        </button>
        <button role="tab" id="t-behavior" aria-selected={tab === "behavior"} aria-controls="panel" onClick={() => setTab("behavior")}>
          Behavior{count > 0 && <span className="n">{count}</span>}
        </button>
      </div>
      <div className="panel" role="tabpanel" id="panel" aria-labelledby={`t-${tab}`} tabIndex={0}>
        {tab === "report" ? <Ledger report={report} /> : <Behavior report={report} />}
      </div>
      <footer className="pfoot">
        Based on what this page does. It has not read the privacy policy.
      </footer>
    </>
  );
}

function Ledger({ report }: { report: Ready }) {
  const { score, grade, deductions } = report.score;
  return (
    <div>
      <h2>How the grade adds up</h2>
      <div className="ledger">
        <div className="row start">
          <span className="lbl">Starting score</span>
          <i className="dots" />
          <span className="pts">100</span>
        </div>
        {deductions.map((d) => (
          <LedgerRow key={d.code} label={d.label} value={<span className="pts neg">{minus(d.points)}</span>}>
            <div className="ev">
              <p>{d.evidence}</p>
              <p className="rule">{d.rule}</p>
            </div>
          </LedgerRow>
        ))}
        <div className="total" style={gradeColor(grade)}>
          <span className="lbl">Total</span>
          <i className="dots" />
          <span className="tv">{score}</span>
          <span className="tg" aria-label={`Grade ${grade}`}>{grade}</span>
        </div>
      </div>
    </div>
  );
}

function cookieText({ count, longestDays }: PageCookies): string {
  if (count === 0) return "The tracking companies on this page have no cookies in your browser.";
  if (longestDays < 1) return "They are removed when you close the browser.";
  return `The longest one lasts ${plural(longestDays, "day")}.`;
}

function Behavior({ report: { companies, cookies, secure } }: { report: Ready }) {
  return (
    <>
      <div>
        <h2>Tracking companies on this page ({companies.length})</h2>
        {companies.length === 0 ? (
          <div className="empty">
            <Icon name="check" />
            <span>No known trackers contacted so far.</span>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th scope="col">Company</th>
                <th scope="col">Type</th>
                <th scope="col">Requests</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => {
                const [label, className] = TAGS[c.category];
                return (
                  <tr key={c.company}>
                    <td>{c.company}<small>{c.domains.join(", ")}</small></td>
                    <td><span className={`tag ${className}`}>{label}</span></td>
                    <td>{c.requests}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <div>
        <h2>Cookies and connection</h2>
        <ul className="facts">
          {cookies && (
            <li>
              <Icon name="cookie" />
              <span className="t">
                {cookies.count === 0 ? "No tracking cookies" : plural(cookies.count, "tracking cookie")}
                <small>{cookieText(cookies)}</small>
              </span>
            </li>
          )}
          <li>
            <Icon name={secure ? "lock" : "alert"} />
            <span className="t">{secure ? "Encrypted (HTTPS)" : "Not encrypted (HTTP)"}</span>
            <span className={`st ${secure ? "good" : "bad"}`}>{secure ? "Clear" : "Risky"}</span>
          </li>
        </ul>
      </div>
    </>
  );
}
