import type { ReactNode } from "react";
import { Icon, type IconName } from "../../shared/Icon";
import type { Report } from "../../shared/types";
import { openOptions, openTab, shortUrl } from "../text";

function Status({ icon, title, children, actions }: { icon: IconName; title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="card info">
      <Icon name={icon} />
      <div className="stack"><div><h2>{title}</h2><p>{children}</p></div>{actions && <div className="inl">{actions}</div>}</div>
    </div>
  );
}

/** What to show while there is no policy analysis. */
export function PolicyStatus({ report: { policy, partial }, retry, reload }: { report: Report; retry: () => void; reload: () => void }) {
  switch (policy.status) {
    case "ready":
      return null;
    case "pending":
      if (partial) return <Status icon="alert" title="Only part of this page was checked" actions={<button className="btn" onClick={reload}>Reload page</button>}>It opened before PermissionLens was watching. Reload it to see every request and check its policy.</Status>;
      return (
        <div className="card reading">
          <h2 className="shine">Reading the privacy policy</h2>
          <span>The report will compare it with what this page does.</span>
          <i style={{ width: "92%" }} /><i style={{ width: "68%" }} />
        </div>
      );
    case "not-found":
      return <Status icon="dash" title="No policy to compare">No privacy policy was found on this page or at the usual addresses.</Status>;
    case "no-key":
      return (
        <Status icon="key" title="Policy found, not read yet" actions={<button className="btn" onClick={openOptions}>Set up policy reading</button>}>
          The grade so far covers what this page does. Comparing it with the policy is optional and needs your own AI key.
        </Status>
      );
    case "unreadable":
      return (
        <Status icon="dash" title="The policy could not be read" actions={<button className="btn sec" onClick={retry}>Try again</button>}>
          <button className="link" onClick={() => openTab(policy.url)}>{shortUrl(policy.url)}</button> did not open as readable text. The grade covers behavior only.
        </Status>
      );
    case "error":
      return (
        <Status icon="alert" title="The policy check failed" actions={<><button className="btn" onClick={retry}>Try again</button><button className="btn sec" onClick={openOptions}>Settings</button></>}>
          {policy.message}. The grade covers behavior only.
        </Status>
      );
  }
}
