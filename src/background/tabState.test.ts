import { beforeEach, describe, expect, it, vi } from "vitest";
import { type RequestInfo, type ResponseInfo, TabTracker } from "./tabState";

const ADS = "https://securepubads.g.doubleclick.net/tag/js/gpt.js";
const events = { visit: vi.fn(), company: vi.fn(), changed: vi.fn() };
let tracker: TabTracker;

const base = { tabId: 1, frameId: 0, parentFrameId: -1 };
const open = (url: string, extra: Partial<ResponseInfo> = {}) =>
  tracker.onMainResponse({ ...base, url, type: "main_frame", statusCode: 200, ...extra });
const load = (url: string, documentId: string, extra: Partial<RequestInfo> = {}) =>
  tracker.onRequest({ ...base, url, type: "script", documentId, ...extra });
const seen = () => Object.keys(tracker.tabs.get(1)?.page?.companies ?? {});

beforeEach(() => {
  vi.clearAllMocks();
  tracker = new TabTracker(events);
});

describe("TabTracker", () => {
  it("records the visit and each tracking company once", () => {
    open("https://www.news.org/story");
    load(ADS, "d1");
    load(ADS, "d1");
    load("https://static.news.org/app.js", "d1");
    expect(events.visit).toHaveBeenCalledExactlyOnceWith("news.org");
    expect(events.company).toHaveBeenCalledExactlyOnceWith("news.org", {
      company: "Google",
      category: "advertising",
    });
    expect(tracker.tabs.get(1)?.page?.companies.Google?.requests).toBe(2);
  });

  it("ignores a company on its own site", () => {
    open("https://www.youtube.com/");
    load(ADS, "d1");
    expect(seen()).toEqual([]);
  });

  it("does not blame the next page for the last page's late requests", () => {
    open("https://news.org/");
    load("https://news.org/a.js", "d1");
    open("https://clean.org/");
    load(ADS, "d1", { type: "ping" });
    load("https://clean.org/a.js", "d2");
    load(ADS, "d1", { type: "ping" });
    expect(tracker.tabs.get(1)?.page?.site).toBe("clean.org");
    expect(seen()).toEqual([]);
  });

  it("keeps the page's result when a download starts", () => {
    open("https://news.org/");
    load(ADS, "d1");
    open("https://news.org/file.zip", {
      responseHeaders: [{ name: "Content-Type", value: "application/zip" }],
    });
    open("https://news.org/report.html", {
      responseHeaders: [{ name: "content-disposition", value: "attachment; filename=r.html" }],
    });
    expect(seen()).toEqual(["Google"]);
  });

  it("notices a page served by the site's own service worker", () => {
    open("https://news.org/");
    load("https://news.org/a.js", "d1");
    load(ADS, "d2", { initiator: "https://app.example" });
    load(ADS, "d3", { initiator: "https://mail.example.com" });
    expect(tracker.tabs.get(1)?.page?.host).toBe("mail.example.com");
    expect(seen()).toEqual(["Google"]);
  });

  it("holds a prerendered page back until it is opened", () => {
    open("https://news.org/");
    load("https://news.org/a.js", "d1");
    open("https://shop.com/", { documentLifecycle: "prerender", frameId: 9 });
    load(ADS, "d2", { documentLifecycle: "prerender", frameId: 9 });
    expect(seen()).toEqual([]);
    expect(events.visit).toHaveBeenCalledTimes(1);

    load("https://shop.com/b.js", "d2");
    expect(tracker.tabs.get(1)?.page?.site).toBe("shop.com");
    expect(seen()).toEqual(["Google"]);
    expect(events.company).toHaveBeenCalledWith("shop.com", expect.objectContaining({ company: "Google" }));
  });

  it("asks for a reload instead of trusting a page seen halfway", () => {
    load(ADS, "d1", { initiator: "https://news.org" });
    expect(seen()).toEqual(["Google"]);
    tracker.dropPartialPage(1);
    load(ADS, "d1", { initiator: "https://news.org" });
    expect(tracker.current(1, "https://news.org/")).toBeNull();

    tracker.dropPartialPage(1);
    load("https://news.org/favicon.ico", "d2", { initiator: "https://news.org" });
    expect(tracker.current(1, "https://news.org/")).toBeNull();

    open("https://news.org/");
    load(ADS, "d3");
    expect(seen()).toEqual(["Google"]);
    tracker.dropPartialPage(1);
    expect(seen()).toEqual(["Google"]);
  });

  describe("pages that did not load", () => {
    const start = (url: string, extra: Partial<RequestInfo> = {}) =>
      tracker.onRequest({ ...base, url, type: "main_frame", ...extra });
    const fail = (url: string, error: string, extra: Partial<RequestInfo> = {}) => {
      start(url, extra);
      tracker.onMainError({ ...base, url, type: "main_frame", error, ...extra });
    };

    it("recognises Chrome's warning about HTTP, until the user continues", () => {
      open("https://news.org/");
      // Chrome tried HTTPS, then stopped at the http:// address without an error event.
      start("https://old.example.com/");
      expect(tracker.current(1, "http://old.example.com/")).toBeNull();
      expect(tracker.loadProblem(1, "http://old.example.com/")).toBe("insecure");

      start("http://old.example.com/");
      expect(tracker.loadProblem(1, "http://old.example.com/")).toBeNull();
      open("http://old.example.com/");
      expect(tracker.current(1, "http://old.example.com/")?.secure).toBe(false);
    });

    it("recognises the same warning when the HTTPS attempt ends in an error", () => {
      fail("https://slow.example.com/", "net::ERR_ABORTED");
      expect(tracker.loadProblem(1, "http://slow.example.com/")).toBe("insecure");
      fail("https://refused.example.com/", "net::ERR_CONNECTION_REFUSED");
      expect(tracker.loadProblem(1, "http://refused.example.com/")).toBe("insecure");
    });

    it("recognises certificate and network errors", () => {
      fail("https://expired.example.com/", "net::ERR_CERT_DATE_INVALID");
      expect(tracker.loadProblem(1, "https://expired.example.com/")).toBe("failed");
      expect(events.changed).toHaveBeenLastCalledWith(1);
      expect(tracker.loadProblem(1, "https://elsewhere.com/")).toBeNull();
    });

    it("ignores cancelled pages, downloads and prerenders", () => {
      fail("https://news.org/file", "net::ERR_ABORTED");
      expect(tracker.loadProblem(1, "https://news.org/")).toBeNull();
      fail("http://plain.org/file", "net::ERR_ABORTED");
      expect(tracker.loadProblem(1, "http://plain.org/")).toBeNull();
      fail("https://shop.com/", "net::ERR_FAILED", { documentLifecycle: "prerender" });
      expect(tracker.loadProblem(1, "https://shop.com/")).toBeNull();
    });
  });

  it("reports nothing for a tab it has not watched", () => {
    expect(tracker.current(1, "https://news.org/")).toBeNull();
    open("https://news.org/");
    expect(tracker.current(1, "https://news.org/other")?.site).toBe("news.org");
    expect(tracker.current(1, "https://elsewhere.com/")).toBeNull();
  });
});
