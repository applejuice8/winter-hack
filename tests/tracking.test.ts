import { beforeAll, expect, test, vi } from "vitest";
import { groupTrackerCookies, sitesWithTrackerCookies, summarizeCookies } from "../src/background/cookieScan";
import { lookupOutsideTracker, lookupTracker, trackingOwner } from "../src/background/trackers";
import { TRACKER_COOKIE_NAMES } from "../src/data/cookieNames";
import { isCountable, isLocalHost, siteOf } from "../src/shared/domain";
import { fakeArea, observed } from "./helpers";

let tab: typeof import("../src/background/tabState");
beforeAll(async () => {
  vi.stubGlobal("chrome", { storage: { session: fakeArea(), local: fakeArea() } });
  tab = await import("../src/background/tabState");
});

test("tracker lookup", () => {
  expect(lookupTracker("stats.g.doubleclick.net")).toEqual({ company: "Google", category: "advertising" });
  expect(lookupTracker("www.google-analytics.com")).toEqual({ company: "Google", category: "analytics" });
  expect(lookupTracker("fonts.gstatic.com")).toBeNull();
  expect(lookupTracker("unknown.example")).toBeNull();
});

test("a company is not an outside company on its own site", () => {
  expect(lookupOutsideTracker("doubleclick.net", "youtube.com")).toBeNull();
  expect(lookupOutsideTracker("doubleclick.net", "example.com")).not.toBeNull();
});

test("requests are grouped by company, and advertising outranks analytics", () => {
  const o = observed();
  expect(tab.applyRequest(o, "www.google-analytics.com")).not.toBeNull();
  expect(tab.applyRequest(o, "www.google-analytics.com")).toBeNull();
  expect(tab.applyRequest(o, "ad.doubleclick.net")).toMatchObject({ category: "advertising" });
  tab.applyRequest(o, "cdn.news.example");
  tab.applyRequest(o, "cdn.unknown.example");
  expect(o.companies).toEqual({ Google: { category: "advertising", domains: ["google-analytics.com", "doubleclick.net"], requests: 3 } });
  expect(o.otherDomains).toEqual(["unknown.example"]);
});

test("cached resources add missing companies without double counting", () => {
  const o = observed();
  tab.applyRequest(o, "static.criteo.com");
  expect(tab.applyResourceHosts(o, ["static.criteo.com", "ad.doubleclick.net", "news.example"])).toEqual([{ company: "Google", category: "advertising" }]);
  expect(o.companies.Criteo!.requests).toBe(1);
  expect(o.companies.Google!.requests).toBe(1);
});

test("a permission is 'before interaction' only if neither the frame nor the page was touched", () => {
  const run = (frame: boolean, page: boolean) => {
    const state = tab.newTabState("https://a.com/", false)!;
    state.interacted = page;
    tab.applyPermission(state, "location", frame, 10);
    tab.applyPermission(state, "location", false, 20);
    return state.observed.permissions;
  };
  expect(run(false, false)).toEqual([{ kind: "location", beforeInteraction: true, atMs: 10 }]);
  expect(run(true, false)[0]!.beforeInteraction).toBe(false);
  expect(run(false, true)[0]!.beforeInteraction).toBe(false);
});

test("domains", () => {
  expect(siteOf("news.bbc.co.uk")).toBe("bbc.co.uk");
  expect(siteOf("alice.github.io")).toBe("alice.github.io");
  expect(["localhost", "192.168.1.4", "10.0.0.1", "172.20.0.1", "169.254.169.254"].every(isLocalHost)).toBe(true);
  expect(["example.com", "8.8.8.8"].some(isLocalHost)).toBe(false);
  expect(["localhost", "8.8.8.8", "printer"].some(isCountable)).toBe(false);
  expect(isCountable("www.example.com")).toBe(true);
});

test("pages that never loaded are told apart from downloads and cancelled clicks", () => {
  const https = { host: "old.example.com", secure: true };
  expect(tab.isHttpWarning(https, "http://old.example.com/")).toBe(true);
  expect(tab.isHttpWarning(https, "https://old.example.com/")).toBe(false);
  expect(tab.isHttpWarning(https, "http://elsewhere.com/")).toBe(false);
  expect(tab.isHttpWarning({ ...https, secure: false }, "http://old.example.com/")).toBe(false);
  expect(tab.isHttpWarning(undefined, "http://old.example.com/")).toBe(false);

  const type = (value: string) => [{ name: "Content-Type", value }];
  expect(tab.replacesPage(200, type("text/html; charset=utf-8"))).toBe(true);
  expect(tab.replacesPage(404)).toBe(true);
  expect(tab.replacesPage(204)).toBe(false);
  expect(tab.replacesPage(200, type("application/zip"))).toBe(false);
  expect(tab.replacesPage(200, [...type("text/html"), { name: "content-disposition", value: "attachment; filename=r.html" }])).toBe(false);
});

test("tracking companies that run a site are named", () => {
  expect(trackingOwner("youtube.com")).toBe("Google");
  expect(trackingOwner("wikipedia.org")).toBeNull();
});

test("websites with tracking cookies, each once", () => {
  const c = (domain: string, name: string, topLevelSite?: string) => ({ domain, name, partitionKey: topLevelSite ? { topLevelSite } : undefined });
  expect(sitesWithTrackerCookies([
    c(".news.com", "_ga"), c("www.news.com", "_fbp"), c("shop.co.uk", "_ga_AB12"),
    c(".criteo.com", "uid", "https://magazine.com"), // partitioned to the site it was set on
    c(".doubleclick.net", "IDE"), // could be from any site
    c(".youtube.com", "_ga"), // Google's own site
    c("localhost", "_ga"), c("plain.org", "session"),
  ])).toEqual(["magazine.com", "news.com", "shop.co.uk"]);
});

test("every known cookie name points to a listed tracker", () => {
  for (const [, domain] of TRACKER_COOKIE_NAMES) expect(lookupTracker(domain), domain).not.toBeNull();
});

test("cookies", () => {
  const c = (domain: string, days?: number) => ({ domain, name: "id", sameSite: "no_restriction" as const, expirationDate: days && days * 86400 });
  expect(summarizeCookies([c("a.com")], [c(".x.com"), c(".y.com", 400), c(".z.com", 30)], 0)).toMatchObject({
    firstParty: 1, thirdParty: 3, longestThirdPartyDays: 400, overOneYear: [{ domain: "y.com", days: 400 }] });
  expect(groupTrackerCookies([c(".doubleclick.net"), c(".criteo.com"), c(".criteo.com"), c("a.com")])).toEqual([
    { company: "Criteo", cookieCount: 2 }, { company: "Google", cookieCount: 1 }]);
});
