import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Icon } from "../shared/Icon";
import type { Grade, LoadProblem, Report } from "../shared/types";
import { BehaviorTab } from "./components/BehaviorTab";
import { Overview } from "./components/Overview";
import { PolicyTab } from "./components/PolicyTab";
import { ReportTab } from "./components/ReportTab";
import { openOptions, verdict, WORD } from "./text";
import { useReport } from "./useReport";

const CHIP: Partial<Record<Report["policy"]["status"], string>> = {
  pending: "Behavior only. Reading policy",
  "no-key": "Behavior only. No API key",
  unreadable: "Behavior only. Policy not readable",
  error: "Behavior only. Policy check failed",
};

function GradeBlock({ report, reload }: { report: Report; reload: () => void }) {
  const { observed, score, policy, partial } = report;
  const chip = CHIP[policy.status];
  return (
    <section className="gradeblock" aria-label="Privacy grade">
      <div className="gtop">
        <div className="tile" aria-hidden="true">{score.grade}</div>
        <div style={{ minWidth: 0 }}>
          <div className="site"><Icon name={observed.https ? "lock" : "alert"} /><b>{observed.host}</b><span>{observed.https ? "HTTPS" : "HTTP"}</span></div>
          <div className="scoreline"><span className="score">{score.score}<small> / 100</small></span><span className="gword">Grade {score.grade}: {WORD[score.grade]}</span></div>
          <p className="verdict">{verdict(report)}</p>
          {partial ? (
            <p className="gap"><span className="chip">Incomplete: opened before the check began</span> <button className="link" onClick={reload}>Reload page</button></p>
          ) : chip && (
            <p className="gap"><span className="chip">{policy.status === "pending" && <i className="spin" />}{chip}</span></p>
          )}
        </div>
      </div>
      {report.owner && <p className="note gap"><b>{report.owner} runs this site</b> and tracks people on other sites. What it collects here is not part of the grade.</p>}
      <div className="scale" role="img" aria-label={`Grade scale, current grade ${score.grade}`}>
        {(["A", "B", "C", "D", "F"] satisfies Grade[]).map((g) => <span key={g} className={g === score.grade ? "on" : ""}>{g}</span>)}
      </div>
    </section>
  );
}

/** Chrome is showing its own page, so a grade would say something about a site that never loaded. */
function NotLoaded({ host, problem }: { host: string; problem: LoadProblem }) {
  return (
    <div className="center" role="status">
      <Icon name="alert" />
      {problem === "insecure" ? (
        <><h2>Chrome stopped this page</h2><p>Chrome could not open a secure connection to <b>{host}</b>, so the page has not loaded. If you choose to continue, PermissionLens will check it.</p></>
      ) : (
        <><h2>This page did not load</h2><p>Chrome could not open <b>{host}</b>, so there is nothing to check.</p></>
      )}
    </div>
  );
}

const TABS = ["report", "behavior", "policy"] as const;
type Tab = (typeof TABS)[number];

export function App() {
  const { report, retry, reload } = useReport();
  const [tab, setTab] = useState<Tab>("report");
  const [overview, setOverview] = useState(false);
  const tabs = useRef<HTMLDivElement>(null);

  if (overview) return <div className="pl popup"><Overview back={() => setOverview(false)} /></div>;

  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? 2 : 0;
    if (!step) return;
    e.preventDefault();
    const next = TABS[(TABS.indexOf(tab) + step) % TABS.length]!;
    setTab(next);
    tabs.current?.querySelector<HTMLElement>(`#t-${next}`)?.focus();
  };
  const count = report ? Object.keys(report.observed.companies).length + report.observed.permissions.length : 0;

  return (
    <div className="pl popup" style={{ "--gc": `var(--g-${report?.score.grade ?? "A"})` } as CSSProperties}>
      <header className="band">
        <Icon name="lens" /><h1>PermissionLens</h1><span className="sp" />
        <button className="iconbtn" onClick={() => setOverview(true)} aria-label="Your overview" title="Your overview"><Icon name="globe" /></button>
        <button className="iconbtn" onClick={openOptions} aria-label="Settings" title="Settings"><Icon name="sliders" /></button>
      </header>
      {report?.problem ? <NotLoaded host={report.observed.host} problem={report.problem} /> : report ? (
        <>
          <GradeBlock report={report} reload={reload} />
          <div className="tabs" role="tablist" ref={tabs} onKeyDown={onKey}>
            {TABS.map((t) => (
              <button key={t} role="tab" id={`t-${t}`} aria-selected={t === tab} aria-controls="panel" tabIndex={t === tab ? 0 : -1} onClick={() => setTab(t)}>
                {t[0]!.toUpperCase() + t.slice(1)}{t === "behavior" && count > 0 && <span className="n">{count}</span>}
              </button>
            ))}
          </div>
          <div className="panel" role="tabpanel" id="panel" key={tab} aria-labelledby={`t-${tab}`} tabIndex={0}>
            {tab === "report" && <ReportTab report={report} retry={retry} showBehavior={() => setTab("behavior")} />}
            {tab === "behavior" && <BehaviorTab report={report} />}
            {tab === "policy" && <PolicyTab report={report} retry={retry} />}
          </div>
          <footer className="pfoot"><span>The grade is a rule-based estimate, not legal advice.</span></footer>
        </>
      ) : (
        <div className="center" role="status">
          {report === undefined ? <i className="spin" /> : (
            <><p>PermissionLens works on websites. Open one, then click the icon again.</p><button className="btn sec" onClick={() => setOverview(true)}>See your overview</button></>
          )}
        </div>
      )}
    </div>
  );
}
