import { useEffect, useState } from "react";
import { Icon } from "../../shared/Icon";
import { send } from "../../shared/messages";
import type { OverviewData } from "../../shared/types";
import { plural } from "../text";

const TOP = 8;

export function Overview({ back }: { back: () => void }) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [all, setAll] = useState(false);
  useEffect(() => void send({ type: "overview/get" }).then(setData), []);

  const since = data && new Date(`${data.startedAt}T00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  const cookies = data?.cookieCompanies;
  return (
    <>
      <header className="band">
        <button className="iconbtn" onClick={back} aria-label="Back to this site"><Icon name="back" /></button>
        <h1>Your overview</h1>
      </header>
      <div className="panel" tabIndex={0}>
        {!data ? <div className="pending" role="status">Counting…</div> : (
          <>
            <div className="ovh">
              {data.sitesVisited ? (
                <>
                  <p className="big">{data.sitesWithTrackers} of {plural(data.sitesVisited, "site")}</p>
                  <p>contacted tracking companies</p>
                </>
              ) : <p>Browse a few sites and your overview will fill in.</p>}
              <p className="note">Counting since {since}</p>
            </div>
            {data.topCompanies.length > 0 && (
              <div>
                <h2>Who sees you most</h2>
                <div className="ledger">
                  {data.topCompanies.slice(0, all ? undefined : TOP).map((c) => (
                    <details key={c.company}>
                      <summary><Icon name="chev" className="chev" /><span className="lbl">{c.company}</span><i className="dots" /><span className="cnt">{plural(c.sites.length, "site")}</span></summary>
                      <p className="sites">{c.sites.join(", ")}</p>
                    </details>
                  ))}
                </div>
                {!all && data.topCompanies.length > TOP && (
                  <p className="gap"><button className="link" onClick={() => setAll(true)}>Show all {data.topCompanies.length} companies</button></p>
                )}
              </div>
            )}
            {cookies && (
              <div>
                <h2>Already in your browser</h2>
                {data.cookieSites.length > 0 && (
                  <div className="ledger">
                    <details>
                      <summary><Icon name="chev" className="chev" /><span className="lbl">{plural(data.cookieSites.length, "website has", "websites have")} tracking cookies on you</span></summary>
                      <p className="sites">{data.cookieSites.join(", ")}</p>
                    </details>
                  </div>
                )}
                {cookies.length ? (
                  <div className="ledger">
                    <details>
                      <summary><Icon name="chev" className="chev" /><span className="lbl">{plural(cookies.length, "tracking company has", "tracking companies have")} cookies here</span></summary>
                      <p className="sites">{cookies.map((c) => `${c.company} (${c.cookieCount})`).join(", ")}</p>
                    </details>
                  </div>
                ) : <p className="note">No cookies from known tracking companies.</p>}
                <p className="note gap">Some may come from visiting that company’s own site.</p>
              </div>
            )}
            <div className="stack">
              <p className="note">Only site names, company names and dates are stored, and only on this device. Clearing does not delete cookies.</p>
              <button className="btn sec" onClick={() => void send({ type: "overview/clear" }).then(setData)}>Clear my overview</button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
