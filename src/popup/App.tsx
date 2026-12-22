import { useCallback, useEffect, useState } from "react";
import { send } from "../shared/messages";
import type { Report } from "../shared/types";
import { OverviewView } from "./OverviewView";
import { SiteView } from "./SiteView";
import { Icon } from "./ui";

export function App() {
  const [view, setView] = useState<"site" | "overview">("site");
  const [tabId, setTabId] = useState<number>();
  const [report, setReport] = useState<Report | null>();

  const refresh = useCallback(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) return setReport({ status: "unsupported" });
    setTabId(tab.id);
    setReport(await send("report/get", { tabId: tab.id }));
  }, []);

  useEffect(() => {
    const load = () => void refresh().catch(() => setReport(null));
    load();
    // The background worker saves page state whenever a new request is seen.
    chrome.storage.session.onChanged.addListener(load);
    return () => chrome.storage.session.onChanged.removeListener(load);
  }, [refresh]);

  const overview = view === "overview";
  return (
    <div className="popup">
      <header className="band">
        {overview ? (
          <button className="iconbtn" onClick={() => setView("site")} aria-label="Back to this site">
            <Icon name="back" />
          </button>
        ) : (
          <Icon name="lens" />
        )}
        <h1>{overview ? "Your overview" : "PermissionLens"}</h1>
        <span className="sp" />
        {!overview && (
          <button className="navbtn" onClick={() => setView("overview")}>
            <Icon name="globe" />
            All your sites
          </button>
        )}
      </header>
      {overview ? <OverviewView /> : <SiteView report={report} tabId={tabId} />}
    </div>
  );
}
