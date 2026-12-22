import type { Report } from "../../shared/types";
import { openOptions, openTab, shortUrl } from "../text";

/** What to show while there is no policy analysis. */
export function PolicyStatus({ report: { policy, partial }, retry }: { report: Report; retry: () => void }) {
  switch (policy.status) {
    case "ready":
      return null;
    case "pending":
      if (partial) return <div className="nokey"><span>This page opened before PermissionLens was watching. Reload it to check its policy and see every request.</span></div>;
      return (
        <div className="pending" role="status">
          <span>Reading the privacy policy to compare it with what this page does.</span>
          <i className="ln" style={{ width: "92%" }} /><i className="ln" style={{ width: "70%" }} />
        </div>
      );
    case "not-found":
      return <div className="nokey"><span>No privacy policy was found on this page or at the usual addresses, so there is nothing to compare.</span></div>;
    case "no-key":
      return (
        <div className="nokey">
          <span>The policy was found but not read. Add an OpenAI or OpenRouter key to check it against this page’s behavior.</span>
          <button className="btn" onClick={openOptions}>Open settings</button>
        </div>
      );
    case "unreadable":
      return (
        <div className="nokey">
          <span>The policy at <button className="link" onClick={() => openTab(policy.url)}>{shortUrl(policy.url)}</button> could not be read automatically. The grade covers behavior only.</span>
          <button className="btn sec" onClick={retry}>Try again</button>
        </div>
      );
    case "error":
      return (
        <div className="nokey" role="alert">
          <span>The policy could not be analyzed. {policy.message}.</span>
          <div className="inl"><button className="btn" onClick={retry}>Try again</button><button className="btn sec" onClick={openOptions}>Settings</button></div>
        </div>
      );
  }
}
