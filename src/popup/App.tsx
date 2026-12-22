import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Icon } from "../shared/Icon";
import type { LoadProblem } from "../shared/types";
import { BehaviorTab } from "./components/BehaviorTab";
import { Hero, type Section } from "./components/Hero";
import { Overview } from "./components/Overview";
import { ChatTab } from "./components/ChatTab";
import { PolicyTab } from "./components/PolicyTab";
import { ReportTab } from "./components/ReportTab";
import { announce, openOptions } from "./text";
import { useChat } from "./useChat";
import { useModel } from "./useModel";
import { useReport } from "./useReport";

/** Chrome is showing its own page, so a grade would say something about a site that never loaded. */
function NotLoaded({ host, problem }: { host: string; problem: LoadProblem }) {
  return (
    <div className="blank">
      <span className="lens bad"><Icon name="alert" /></span>
      {problem === "insecure" ? (
        <><h2>Chrome stopped this page</h2><p>Chrome could not open a secure connection to <b>{host}</b>, so the page has not loaded. If you choose to continue, PermissionLens will check it.</p></>
      ) : (
        <><h2>This page did not load</h2><p>Chrome could not open <b>{host}</b>, so there is nothing to check.</p></>
      )}
    </div>
  );
}

const HEADER = 46;
const TABS = ["report", "behavior", "policy", "ask"] as const;
type Tab = (typeof TABS)[number];

/** Marks where a jump landed. The last cards cannot reach the top, so the position alone does not show it. */
function flash(target: HTMLElement) {
  const el = target.querySelector("summary") && target.matches("details") ? target.querySelector("summary")! : target;
  if (el.matches(":focus-visible")) return;
  const ring = { outline: "2px solid var(--accent)", outlineOffset: el.matches(".group") ? "6px" : "0px" };
  el.animate([ring, { ...ring, offset: 0.7 }, { ...ring, outlineColor: "transparent" }], 1600);
}

/** Headings take focus when the control that had it is gone. */
function focusHeading(root: ParentNode | null) {
  const heading = root?.querySelector<HTMLElement>("h2, h3, summary");
  if (heading && heading.tagName !== "SUMMARY") heading.tabIndex = -1;
  heading?.focus({ preventScroll: true });
}

export function App() {
  const { report, tabId, retry, reload } = useReport();
  const [tab, setTab] = useState<Tab>("report");
  const model = useModel(tab === "ask");
  const chat = useChat(report, tabId, model.choice, model.status === "missing");
  const [overview, setOverview] = useState(false);
  /** The deduction being looked at, lit up in the ring and the score bar. */
  const [active, setActive] = useState<string | null>(null);
  const [target, setTarget] = useState<{ id?: string; keep: boolean }>({ keep: false });
  const page = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const toOverview = useRef<HTMLButtonElement>(null);
  /** Where the report was scrolled to when the overview opened. */
  const left = useRef<number | null>(null);
  const graded = report && !report.problem ? report : null;
  const showsHero = Boolean(graded) && !overview;

  // The hero grows with its text, and the scroll effects depend on its height.
  useLayoutEffect(() => {
    const el = hero.current;
    if (!el) return;
    const measure = new ResizeObserver(() => page.current?.style.setProperty("--hero", `${el.offsetHeight}px`));
    measure.observe(el);
    return () => measure.disconnect();
  }, [showsHero]);

  // A new tab starts at its own top, without moving the tab bar the user just clicked.
  useLayoutEffect(() => {
    const el = page.current;
    if (!el || !tabs.current) return;
    const found = target.id && document.getElementById(target.id);
    if (!found) {
      el.scrollTop = Math.min(el.scrollTop, (hero.current?.offsetHeight ?? 0) - HEADER);
      return;
    }
    found.scrollIntoView({ block: "start" });
    focusHeading(found);
    flash(found);
  }, [target]);

  // Coming back from the overview returns to the same place.
  useLayoutEffect(() => {
    if (overview || left.current === null) return;
    page.current?.scrollTo(0, left.current);
    toOverview.current?.focus({ preventScroll: true });
    left.current = null;
  }, [overview]);

  // The cards change when the policy result arrives. Keep the reader's place, or give them one.
  const status = graded?.policy.status;
  const retried = useRef(false);
  useLayoutEffect(() => {
    const panel = document.getElementById("panel");
    const focused = document.activeElement;
    if (panel?.contains(focused) && focused !== panel) focused!.scrollIntoView({ block: "nearest" });
    else if (retried.current && focused === document.body) focusHeading(panel);
    if (status !== "pending") retried.current = false;
  }, [status]);
  const tryAgain = () => {
    retried.current = true;
    void retry();
  };

  /** Without a pointer on a deduction, the one with keyboard focus stays lit. */
  const rest = () => setActive(document.activeElement?.closest("details[id^='d-']")?.id.slice(2) ?? null);

  const openOverview = () => {
    left.current = page.current?.scrollTop ?? 0;
    setOverview(true);
  };
  const live = <p className="sr" role="status">{announce(report)}</p>;
  if (overview) return <>{live}<div key="overview" className="pl popup over linked"><Overview back={() => setOverview(false)} /></div></>;

  const show = (next: Tab, id?: string) => {
    setActive(null);
    setTab(next);
    setTarget({ id, keep: (page.current?.scrollTop ?? 0) > 0 });
  };
  const openSection = (section: Section) => show("behavior", section);
  const reloadPage = () => {
    // The button that was pressed is about to disappear.
    title.current?.focus({ preventScroll: true });
    reload();
  };
  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? TABS.length - 1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = TABS[(TABS.indexOf(tab) + step) % TABS.length]!;
    show(next);
    tabs.current?.querySelector<HTMLElement>(`#t-${next}`)?.focus();
  };
  const flags = graded?.score.flags.length ?? 0;

  return (<>{live}
    <div key="site" className={`pl popup linked ${graded ? "" : "plain"}`} data-grade={graded?.score.grade} ref={page}>
      <header className={`bar ${graded ? "clear linked" : ""}`} data-grade={graded?.score.grade}>
        <div className="brand linked"><Icon name="lens" /><h1 ref={title} tabIndex={-1}>PermissionLens</h1></div>
        {graded && <div className="mini linked" aria-hidden="true"><i>{graded.score.grade}</i><b>{graded.observed.host}</b><span>{graded.score.score} / 100{graded.score.behaviorOnly && " so far"}</span></div>}
        <span className="sp" />
        <button className="iconbtn" ref={toOverview} onClick={openOverview} aria-label="Your overview" title="Your overview"><Icon name="chart" /></button>
        <button className="iconbtn" onClick={openOptions} aria-label="Settings" title="Settings"><Icon name="sliders" /></button>
      </header>
      {graded ? (
        <>
          <Hero box={hero} report={graded} active={active} setActive={setActive} rest={rest} reload={reloadPage} open={openSection} pick={(code) => show("report", `d-${code}`)} />
          <div className="tabbar"><div className="tabs" role="tablist" ref={tabs} onKeyDown={onKey} style={{ "--i": TABS.indexOf(tab) } as CSSProperties}>
            {TABS.map((t) => (
              <button key={t} role="tab" id={`t-${t}`} aria-selected={t === tab} aria-controls="panel" tabIndex={t === tab ? 0 : -1} onClick={() => show(t)}>
                {t[0]!.toUpperCase() + t.slice(1)}{t === "report" && flags > 0 && <span className="n">{flags}<span className="sr"> {flags === 1 ? "finding" : "findings"}</span></span>}
              </button>
            ))}
          </div></div>
          <div className={`panel ${target.keep ? "keep" : ""}`} role="tabpanel" id="panel" key={tab} aria-labelledby={`t-${tab}`} tabIndex={0}>
            {tab === "report" && <ReportTab report={graded} retry={tryAgain} reload={reloadPage} open={openSection} active={active} setActive={setActive} rest={rest} />}
            {tab === "behavior" && <BehaviorTab report={graded} />}
            {tab === "policy" && <PolicyTab report={graded} retry={tryAgain} reload={reloadPage} />}
            {tab === "ask" && <ChatTab chat={chat} model={model} />}
          </div>
        </>
      ) : report?.problem ? <NotLoaded host={report.observed.host} problem={report.problem} /> : (
        <div className="blank">
          <span className={`lens ${report === undefined ? "busy" : ""}`}><Icon name="lens" /></span>
          {report === undefined ? <p>Checking this page</p> : (
            <><h2>Nothing to check here</h2><p>PermissionLens works on websites. Open one, then click the icon again.</p><button className="btn" onClick={openOverview}>See your overview</button></>
          )}
        </div>
      )}
    </div>
  </>);
}
