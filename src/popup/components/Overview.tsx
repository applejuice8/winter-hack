import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Confirm } from "../../shared/Confirm";
import { Icon } from "../../shared/Icon";
import { send } from "../../shared/messages";
import type { OverviewData } from "../../shared/types";
import { day, plural } from "../text";

const TOP = 8;
/** Past this many, single sites are too thin to see, so each block stands for several. */
const BLOCKS = 40;

function SitesBar({ visited, tracked }: { visited: number; tracked: number }) {
  const blocks = Math.min(visited, BLOCKS);
  const on = Math.round((tracked / visited) * blocks);
  return <div className="sites-bar" aria-hidden="true">{Array.from({ length: blocks }, (_, i) => <i key={i} className={i < on ? "on" : ""} style={{ animationDelay: `${i * 12}ms` }} />)}</div>;
}

/** With a share, a bar under the name shows it against the largest count. */
function Row({ label, count, share, names, focus = false }: { label: string; count?: string; share?: number; names: string; focus?: boolean }) {
  const summary = useRef<HTMLElement>(null);
  useEffect(() => { if (focus) summary.current?.focus({ preventScroll: true }); }, [focus]);
  return (
    <details>
      <summary ref={summary} style={share === undefined ? undefined : { "--p": Math.max(share, 0.03) } as CSSProperties}><Icon name="chev" className="chev" /><span className="lbl">{label}</span>{count && <span className="cnt">{count}</span>}</summary>
      <p className="names">{names}</p>
    </details>
  );
}

export function Overview({ back }: { back: () => void }) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [all, setAll] = useState(false);
  const backButton = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    backButton.current?.focus({ preventScroll: true });
    void send({ type: "overview/get" }).then(setData);
  }, []);
  const clear = () => {
    title.current?.focus();
    void send({ type: "overview/clear" }).then(setData);
  };

  const cookies = data?.cookieCompanies;
  const most = data?.topCompanies[0]?.sites.length ?? 1;
  return (
    <>
      <header className="bar sub clear linked">
        <button className="iconbtn" ref={backButton} onClick={back} aria-label="Back to this site" title="Back to this site"><Icon name="back" /></button>
        <h1 ref={title} tabIndex={-1}>Your overview</h1>
      </header>
      <section className="hero" aria-label="Sites counted">
        {data && (
          <div className="sum">
            {data.sitesVisited ? (
              <>
                <p className="big">{data.sitesWithTrackers} of {plural(data.sitesVisited, "site")}</p>
                <p>contacted tracking companies</p>
                <SitesBar visited={data.sitesVisited} tracked={data.sitesWithTrackers} />
              </>
            ) : (
              <><p className="big" role="status">No sites yet</p><p className="gap">Browse a few sites and your overview will fill in.</p></>
            )}
            <p className="note">Counting since {day(data.startedAt)}</p>
          </div>
        )}
      </section>
      <div className="panel">
        {!data ? <div className="card reading" role="status"><span className="shine">Counting</span></div> : (
          <>
            {data.topCompanies.length > 0 && (
              <section className="card">
                <h2>Who sees you most</h2>
                <p className="note">The more of your sites a company is on, the more of your browsing it can piece together.</p>
                <div className="ranks">
                  {data.topCompanies.slice(0, all ? undefined : TOP).map((c, i) => (
                    <Row key={c.company} label={c.company} count={plural(c.sites.length, "site")} share={c.sites.length / most} names={c.sites.join(", ")} focus={all && i === TOP} />
                  ))}
                </div>
                {data.topCompanies.length > TOP && <button className="more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${data.topCompanies.length} companies`}</button>}
              </section>
            )}
            {cookies && (
              <section className="card">
                <h2>Already in your browser</h2>
                {cookies.length || data.cookieSites.length ? (
                  <div className="rows">
                    {data.cookieSites.length > 0 && <Row label={`${plural(data.cookieSites.length, "website has", "websites have")} tracking cookies on you`} names={data.cookieSites.join(", ")} />}
                    {cookies.length > 0 && <Row label={`${plural(cookies.length, "tracking company has", "tracking companies have")} cookies here`} names={cookies.map((c) => `${c.company} (${c.cookieCount})`).join(", ")} />}
                  </div>
                ) : <p className="note">No cookies from known tracking companies.</p>}
                {cookies.length > 0 && <p className="note">Some may come from visiting that company’s own site.</p>}
              </section>
            )}
            <div className="stack">
              <p className="fine">Only site names, company names and dates are stored, and only on this device. Clearing does not delete cookies.</p>
              {data.sitesVisited > 0 && <Confirm label="Clear my overview" question="Clear the list? This cannot be undone." yes="Clear" run={clear} />}
            </div>
          </>
        )}
      </div>
    </>
  );
}
