import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "../../shared/Icon";
import type { CompanyActivity, PermissionKind, Report, TrackerCategory } from "../../shared/types";
import { plural } from "../text";

const GROUPS: [category: TrackerCategory, label: string][] = [["advertising", "Advertising"], ["analytics", "Analytics"], ["other", "Other tracking"]];
const PERMISSION_ICON: Record<PermissionKind, IconName> = {
  location: "pin", camera: "camera", microphone: "mic", "camera and microphone": "camera", notifications: "bell",
};
const TOP = 5;

type Row = [name: string, company: CompanyActivity];

function Group({ category, label, rows }: { category: TrackerCategory; label: string; rows: Row[] }) {
  const [all, setAll] = useState(false);
  const group = useRef<HTMLElement>(null);
  const added = useRef<HTMLLIElement>(null);
  // Keyboard and screen reader users carry on from the first new row.
  useEffect(() => added.current?.focus({ preventScroll: true }), [all]);
  const toggle = () => {
    if (all) group.current?.scrollIntoView({ block: "start" });
    setAll(!all);
  };
  // One hidden row is not worth a button.
  const shown = all || rows.length <= TOP + 1 ? rows : rows.slice(0, TOP);
  return (
    <section className={`group ${category}`} id={category} ref={group}>
      <div className="gh"><h3>{label} ({rows.length})</h3><span>Times contacted</span></div>
      <ul className="firms">
        {shown.map(([name, c], i) => (
          <li key={name} {...(all && i === TOP ? { ref: added, tabIndex: -1 } : {})}>
            <span className="mono" aria-hidden="true">{name[0]!.toUpperCase()}</span>
            <span><b>{name}</b><small>{c.domains.join(", ")}</small></span>
            <span className="c">{c.requests}</span>
          </li>
        ))}
      </ul>
      {rows.length > TOP + 1 && <button className="more" aria-expanded={all} onClick={toggle}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
    </section>
  );
}

function Fact({ icon, title, detail, status, bad = false, flat = false }: { icon: IconName; title: string; detail?: string; status: string; bad?: boolean; flat?: boolean }) {
  return (
    <li className={bad ? "bad" : flat ? "flat" : ""}>
      <span className="ic"><Icon name={icon} /></span>
      <span>{title}{detail && <small>{detail}</small>}</span>
      <span className="st">{status}</span>
    </li>
  );
}

export function BehaviorTab({ report: { observed } }: { report: Report }) {
  const { companies, cookies, permissions, otherDomains, https, local } = observed;
  const rows = Object.entries(companies).sort(([, a], [, b]) => b.requests - a.requests);
  const groups = GROUPS.map(([category, label]) => ({ category, label, rows: rows.filter(([, c]) => c.category === category) })).filter((g) => g.rows.length);
  const longest = cookies?.longestThirdPartyDays;
  const long = cookies?.overOneYear.length ?? 0;
  return (
    <>
      <section className="card" id="trackers">
        <h2 tabIndex={-1}>{rows.length ? `${plural(rows.length, "tracking company", "tracking companies")} on this page` : "Tracking companies"}</h2>
        {rows.length ? (
          <>
            <p className="note">Each one can see that you opened this page, and can link it to your visits to other sites it is on.</p>
            <div className="split" aria-hidden="true">{groups.map((g) => <i key={g.category} className={g.category} style={{ flexGrow: g.rows.length }} />)}</div>
            {groups.map((g) => <Group key={g.category} {...g} />)}
          </>
        ) : <ul className="facts"><Fact icon="check" title="No known tracking companies were contacted." status="None" /></ul>}
        {otherDomains.length > 0 && (
          <details className="outside">
            <summary><Icon name="chev" className="chev" /><span>{plural(otherDomains.length, "other outside domain")}, not known trackers</span></summary>
            <p className="ev">{otherDomains.join(", ")}</p>
          </details>
        )}
      </section>
      <section className="card" id="cookies">
        <h2 tabIndex={-1}>Cookies</h2>
        <ul className="facts">
          <Fact
            icon="cookie" bad={long > 0}
            title={cookies ? `${plural(cookies.thirdParty, "outside cookie")}, ${cookies.firstParty} from this site` : "Cookies could not be read"}
            detail={`Outside cookies belong to other companies, which can use them to recognize you on other sites.${cookies?.thirdParty ? (longest ? ` The longest lasts ${plural(longest, "day")}.` : " These end when you close the browser.") : ""}`}
            status={long ? `${long} over a year` : cookies?.thirdParty ? "Under a year" : cookies ? "None" : ""}
          />
        </ul>
      </section>
      <section className="card" id="permissions">
        <h2 tabIndex={-1}>Permission requests</h2>
        <ul className="facts">
          {permissions.map((p) => (
            <Fact
              key={p.kind} icon={PERMISSION_ICON[p.kind]} bad={p.beforeInteraction}
              title={p.kind[0]!.toUpperCase() + p.kind.slice(1)}
              detail={`Asked ${p.atMs < 100 ? "as soon as the page started loading" : `${(p.atMs / 1000).toFixed(1)} s after the page started loading`}.`}
              status={p.beforeInteraction ? "Before you did anything" : "After you interacted"}
            />
          ))}
          {!permissions.length && <Fact icon="check" title="None requested" detail="It did not ask for location, camera, microphone or notifications." status="None" />}
        </ul>
      </section>
      <section className="card" id="connection">
        <h2 tabIndex={-1}>Connection</h2>
        <ul className="facts">
          <Fact
            icon={https ? "lock" : local ? "globe" : "alert"} bad={!https && !local} flat={!https && local}
            title={https ? "Encrypted (HTTPS)" : local ? "A page on this computer or network" : "Not encrypted (HTTP)"}
            detail={https ? "Others on the network cannot read this page." : local ? undefined : "Others on the network can read this page."}
            status={https ? "Secure" : local ? "Not graded" : "Not private"}
          />
        </ul>
      </section>
    </>
  );
}
