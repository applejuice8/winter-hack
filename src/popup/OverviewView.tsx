import { useEffect, useState } from "react";
import { send } from "../shared/messages";
import type { CompanySites, CookieOverview, Overview, VisitOverview } from "../shared/types";
import { LedgerRow, plural } from "./ui";

const TOP = 6;

export function OverviewView() {
  const [data, setData] = useState<Overview | null>();

  useEffect(() => {
    send("overview/get", {}).then(setData, () => setData(null));
  }, []);

  if (data === undefined) return <div className="notice" role="status">Counting…</div>;
  if (data === null) {
    return (
      <div className="notice" role="alert">
        <h2>Something went wrong</h2>
        <p>Your overview could not be loaded. Close this window and try again.</p>
      </div>
    );
  }
  return (
    <>
      <div className="panel" tabIndex={0} role="region" aria-label="Overview of all your sites">
        {data.cookies && <CookieSection cookies={data.cookies} />}
        <VisitSection
          visits={data.visits}
          onClear={() => void send("overview/clear", {}).then(setData, () => setData(null))}
        />
      </div>
      <footer className="pfoot">Stored only on this device. Nothing is sent anywhere.</footer>
    </>
  );
}

function CookieSection({ cookies }: { cookies: CookieOverview }) {
  const { siteCount, companies, ownDomainCompanies } = cookies;
  return (
    <section>
      <div className="hero">
        <b>{siteCount}</b>
        <p>{siteCount === 1 ? "website has" : "websites have"} tracking cookies on you right now</p>
      </div>
      <p className="hint">
        Found in this browser’s cookies. Includes sites you visited before installing PermissionLens.
      </p>
      {companies.length > 0 && (
        <>
          <h2>Who the cookies belong to</h2>
          <CompanyList companies={companies} />
        </>
      )}
      {ownDomainCompanies.length > 0 && (
        <div className="ledger">
          <LedgerRow
            label="Companies with their own cookies"
            value={<span className="count">{ownDomainCompanies.length}</span>}
          >
            <div className="ev">
              <p>{ownDomainCompanies.join(", ")}.</p>
              <p className="rule">These work across websites, so we can’t tell which site they came from.</p>
            </div>
          </LedgerRow>
        </div>
      )}
    </section>
  );
}

function VisitSection({ visits, onClear }: { visits: VisitOverview; onClear: () => void }) {
  const { siteCount, sitesWithTrackers, companies, startedAt } = visits;
  const since = new Date(`${startedAt}T00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return (
    <section>
      <h2>Sites you visited since {since}</h2>
      {siteCount === 0 ? (
        <p>Browse a few sites and this will fill in.</p>
      ) : (
        <>
          <p>
            <b>{sitesWithTrackers} of {plural(siteCount, "site")}</b> contacted tracking companies.
          </p>
          {companies.length > 0 && <CompanyList companies={companies} />}
          <button className="btn sec" onClick={onClear}>Clear this list</button>
          <p className="hint">Clearing restarts the count from today. It does not delete any cookies.</p>
        </>
      )}
    </section>
  );
}

function CompanyList({ companies }: { companies: CompanySites[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? companies : companies.slice(0, TOP);
  return (
    <>
      <div className="ledger">
        {shown.map((c) => (
          <LedgerRow
            key={c.company}
            label={c.company}
            value={<span className="count">{plural(c.sites.length, "site")}</span>}
          >
            <div className="sites">{c.sites.map((site) => <span key={site}>{site}</span>)}</div>
          </LedgerRow>
        ))}
      </div>
      {companies.length > TOP && (
        <button className="link" onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${companies.length} companies`}
        </button>
      )}
    </>
  );
}
