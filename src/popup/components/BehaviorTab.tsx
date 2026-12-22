import { Icon, type IconName } from "../../shared/Icon";
import type { PermissionKind, Report, TrackerCategory } from "../../shared/types";
import { plural } from "../text";

const TAG: Record<TrackerCategory, [label: string, className: string]> = {
  advertising: ["Advertising", "ad"], analytics: ["Analytics", "an"], other: ["Other tracking", ""],
};
const RANK: Record<TrackerCategory, number> = { advertising: 0, analytics: 1, other: 2 };
const PERMISSION_ICON: Record<PermissionKind, IconName> = {
  location: "pin", camera: "camera", microphone: "camera", "camera and microphone": "camera", notifications: "bell",
};

export function BehaviorTab({ report: { observed } }: { report: Report }) {
  const { companies, cookies, permissions, otherDomains, https, local } = observed;
  const rows = Object.entries(companies).sort(([, a], [, b]) => RANK[a.category] - RANK[b.category] || b.requests - a.requests);
  const longest = cookies?.longestThirdPartyDays;
  const long = cookies?.overOneYear.length ?? 0;
  return (
    <>
      <div>
        <h2>Tracking companies on this page ({rows.length})</h2>
        {rows.length ? (
          <table>
            <thead><tr><th scope="col">Company</th><th scope="col">Type</th><th scope="col">Requests</th></tr></thead>
            <tbody>
              {rows.map(([name, c]) => (
                <tr key={name}>
                  <td>{name}<small>{c.domains.join(", ")}</small></td>
                  <td><span className={`tag ${TAG[c.category][1]}`}>{TAG[c.category][0]}</span></td>
                  <td>{c.requests}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="empty"><Icon name="check" /><span>No requests went to known tracking companies.</span></div>
        )}
        {otherDomains.length > 0 && (
          <details className="ledger" style={{ borderTop: 0 }}>
            <summary><Icon name="chev" className="chev" /><span className="lbl">{plural(otherDomains.length, "other outside domain")}, not known trackers</span></summary>
            <p className="ev">{otherDomains.join(", ")}</p>
          </details>
        )}
      </div>
      <div>
        <h2>Cookies</h2>
        <ul className="facts">
          <li>
            <Icon name="cookie" />
            <span className="t">
              {cookies ? `${plural(cookies.thirdParty, "outside cookie")}, ${cookies.firstParty} from this site` : "Cookies could not be read"}
              <small>{cookies?.thirdParty ? (longest ? `The longest outside cookie lasts ${plural(longest, "day")}.` : "Outside cookies end with this session.") : "Outside cookies can recognize you on other sites."}</small>
            </span>
            <span className={`st ${long ? "bad" : "good"}`}>{long ? `${long} over a year` : cookies ? "Clear" : ""}</span>
          </li>
        </ul>
      </div>
      <div>
        <h2>Permission requests</h2>
        <ul className="facts">
          {permissions.map((p) => (
            <li key={p.kind}>
              <Icon name={PERMISSION_ICON[p.kind]} />
              <span className="t">{p.kind[0]!.toUpperCase() + p.kind.slice(1)}<small>Requested {(p.atMs / 1000).toFixed(1)} s after the page started loading.</small></span>
              <span className={`st ${p.beforeInteraction ? "bad" : "good"}`}>{p.beforeInteraction ? "Before you did anything" : "After you interacted"}</span>
            </li>
          ))}
          {!permissions.length && (
            <li><Icon name="check" /><span className="t">Location, camera, microphone, notifications<small>None requested.</small></span><span className="st good">Clear</span></li>
          )}
        </ul>
      </div>
      <div>
        <h2>Connection</h2>
        <ul className="facts">
          <li>
            <Icon name={https || local ? "lock" : "alert"} />
            <span className="t">{https ? "Served over HTTPS" : local ? "A page on this computer or network" : "Not encrypted (HTTP)"}</span>
            <span className={`st ${https || local ? "good" : "bad"}`}>{https || local ? "Clear" : "Not private"}</span>
          </li>
        </ul>
      </div>
    </>
  );
}
