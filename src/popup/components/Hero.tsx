import type { CSSProperties, ReactNode, Ref } from "react";
import { Icon } from "../../shared/Icon";
import type { Report, Score } from "../../shared/types";
import { pieces } from "../pieces";
import { verdict, word } from "../text";

export type Section = "trackers" | "advertising" | "cookies" | "permissions" | "connection";

const CHIP: Record<Report["policy"]["status"], string> = {
  ready: "Policy checked",
  "not-found": "No policy found",
  pending: "Behavior only. Reading policy",
  "no-key": "Behavior only. Policy not read",
  unreadable: "Behavior only. Policy not readable",
  error: "Behavior only. Policy check failed",
};

const GAP = 1.6;

/** The colored part is the score. Every other piece is one deduction. */
function Ring({ score, active, setActive, rest, pick }: { score: Score; active: string | null; setActive: (code: string | null) => void; rest: () => void; pick: (code: string) => void }) {
  const lost = pieces(score);
  const arc = (start: number, size: number): CSSProperties => {
    const gap = lost.length ? GAP : 0;
    const drawn = Math.max(size - gap, 0.4);
    return { strokeDasharray: `${drawn} ${100 - drawn}`, strokeDashoffset: -(start + gap / 2) };
  };
  return (
    // A shortcut for the mouse. The same deductions are rows in the report.
    <div className="ring" aria-hidden="true" onPointerLeave={rest}>
      <svg viewBox="0 0 100 100">
        {lost.map((p) => <circle key={p.code} className={`lost ${p.code === active ? "on" : ""}`} cx="50" cy="50" r="45" pathLength="100" style={arc(p.start, p.size)} onPointerEnter={() => setActive(p.code)} onClick={() => pick(p.code)}><title>{p.label}</title></circle>)}
        {score.score > 0 && <circle className="left" cx="50" cy="50" r="45" pathLength="100" style={arc(0, score.score)} />}
      </svg>
      <b>{score.grade}{score.behaviorOnly && <small>so far</small>}</b>
    </div>
  );
}

/** `hit` says what is wrong, for people who cannot see the color and the icon. */
function Stat({ value, label, hit, open }: { value: ReactNode; label: string; hit?: string | false; open: () => void }) {
  return (
    <button className={hit ? "hit" : ""} onClick={open}>
      <b>{hit && <Icon name="alert" />}{value}</b>
      <span>{label}</span>{hit && <span className="sr">, {hit}</span>}
    </button>
  );
}

type Props = {
  report: Report; box: Ref<HTMLDivElement>; active: string | null; setActive: (code: string | null) => void; rest: () => void;
  reload: () => void; open: (section: Section) => void; pick: (code: string) => void;
};

export function Hero({ report, box, active, setActive, rest, reload, open, pick }: Props) {
  const { observed, score, policy, partial } = report;
  const { cookies, permissions, https, local } = observed;
  const companies = Object.keys(observed.companies).length;
  return (
    <div className="hero" data-grade={score.grade} ref={box}>
      <section className="grade" aria-label="Privacy grade">
        <Ring score={score} active={active} setActive={setActive} rest={rest} pick={pick} />
        <div style={{ minWidth: 0 }}>
          <div className="site"><Icon name={https ? "lock" : local ? "globe" : "alert"} /><b title={observed.host}>{observed.host}</b></div>
          <div className="scoreline">
            <span className="score"><span className="count" style={{ "--n": score.score } as CSSProperties}><span className="sr">{score.score}</span></span><small> / 100</small></span>
            <span className="gword"><span className="sr">Grade {score.grade}{score.behaviorOnly && " so far"}: </span>{word(report)}</span>
          </div>
          <p className="verdict">{verdict(report)}</p>
          {partial ? (
            <><span className="chip">Incomplete check</span> <button className="link" onClick={reload}>Reload page</button></>
          ) : (
            <span className="chip">{policy.status === "pending" && <i className="spin" />}{CHIP[policy.status]}</span>
          )}
        </div>
      </section>
      <div className="stats" role="group" aria-label="What this page did">
        <Stat value={companies} label={companies === 1 ? "Tracker" : "Trackers"} hit={companies > 0 && "they can follow you across sites"} open={() => open("trackers")} />
        <Stat value={cookies ? cookies.thirdParty : "?"} label="Outside cookies" hit={Boolean(cookies?.overOneYear.length) && "some last over a year"} open={() => open("cookies")} />
        <Stat value={permissions.length} label={permissions.length === 1 ? "Permission" : "Permissions"} hit={permissions.some((p) => p.beforeInteraction) && "asked before you did anything"} open={() => open("permissions")} />
        <Stat value={https ? "HTTPS" : "HTTP"} label={https ? "Encrypted" : local ? "Local page" : "Not encrypted"} hit={!https && !local && "others on the network can read this page"} open={() => open("connection")} />
      </div>
    </div>
  );
}
