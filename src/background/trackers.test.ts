import { describe, expect, it } from "vitest";
import data from "../data/trackers.json";
import { COOKIE_COMPANIES, matchCookieName } from "../data/cookieNames";
import {
  groupByCompany,
  isOwnSite,
  matchCookieDomain,
  matchRequest,
  siteOf,
  trackerOwner,
} from "./trackers";

describe("matchRequest", () => {
  it("names the company and type behind a tracker", () => {
    expect(matchRequest("https://securepubads.g.doubleclick.net/tag/js/gpt.js")).toEqual({
      company: "Google",
      category: "advertising",
    });
    expect(matchRequest("https://www.google-analytics.com/g/collect?v=2")?.category).toBe("analytics");
    expect(matchRequest("https://connect.facebook.net/en_US/fbevents.js")?.company).toBe("Meta");
  });

  it("ignores ordinary files, even from companies that also track", () => {
    for (const url of [
      "https://fonts.gstatic.com/s/roboto/v30/font.woff2",
      "https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/react.min.js",
      "https://ajax.googleapis.com/ajax/libs/jquery/3.7.1/jquery.min.js",
      "https://example.com/app.js",
    ]) {
      expect(matchRequest(url), url).toBeNull();
    }
  });
});

describe("sites and owners", () => {
  it("counts subdomains as one site and skips local addresses", () => {
    expect(siteOf("news.example.co.uk")).toBe("example.co.uk");
    expect(siteOf("localhost")).toBeNull();
    expect(siteOf("192.168.0.1")).toBeNull();
  });

  it("knows when a tracker owns the site", () => {
    expect(isOwnSite("Google", "youtube.com")).toBe(true);
    expect(isOwnSite("Google", "example.com")).toBe(false);
    expect(trackerOwner("youtube.com")).toBe("Google");
    expect(trackerOwner("wikipedia.org")).toBeNull();
  });
});

describe("cookies", () => {
  it("recognises tracker cookies stored under a website's own name", () => {
    expect(matchCookieName("_ga")?.company).toBe("Google");
    expect(matchCookieName("_ga_AB12CD34EF")?.company).toBe("Google");
    expect(matchCookieName("_fbp")?.company).toBe("Meta");
    for (const name of ["session", "_gat_custom", "my_ga", "AMP_TOKEN", "_pk_id.1.1fff"]) {
      expect(matchCookieName(name), name).toBeNull();
    }
  });

  it("leaves out domains people also visit directly", () => {
    expect(matchCookieDomain(".doubleclick.net")?.company).toBe("Google");
    expect(matchCookieDomain(".facebook.com")).toBeNull();
  });

  it("uses company names that exist in the tracker database", () => {
    const known = new Set([
      ...Object.values(data.trackers).map((t) => t.company),
      ...Object.values(data.owners),
    ]);
    expect(COOKIE_COMPANIES.filter((c) => !known.has(c))).toEqual([]);
  });
});

it("groups by company, most sites first, and keeps the stronger type", () => {
  expect(
    groupByCompany([
      { company: "Meta", category: "advertising", site: "a.com" },
      { company: "Google", category: "analytics", site: "b.com" },
      { company: "Google", category: "advertising", site: "a.com" },
      { company: "Google", category: "analytics", site: "a.com" },
    ]),
  ).toEqual([
    { company: "Google", category: "advertising", sites: ["a.com", "b.com"] },
    { company: "Meta", category: "advertising", sites: ["a.com"] },
  ]);
});
