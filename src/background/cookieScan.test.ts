import { describe, expect, it } from "vitest";
import { summarizeCookies, summarizePageCookies } from "./cookieScan";

const DAY = 86_400;
const cookie = (name: string, domain: string, extra: Partial<chrome.cookies.Cookie> = {}) =>
  ({ name, domain, sameSite: "no_restriction", ...extra }) as chrome.cookies.Cookie;
const on = (site: string) => ({ partitionKey: { topLevelSite: `https://${site}` } });

describe("summarizeCookies", () => {
  it("counts each website once, by its own tracker cookies", () => {
    const result = summarizeCookies([
      cookie("_ga", ".shop.example.com", { sameSite: "lax" }),
      cookie("_ga_ABC", ".example.com"),
      cookie("_fbp", ".example.com"),
      cookie("_ga", ".news.org"),
      cookie("session", "plain.net"),
    ]);
    expect(result.siteCount).toBe(2);
    expect(result.companies.map((c) => [c.company, c.sites])).toEqual([
      ["Google", ["example.com", "news.org"]],
      ["Meta", ["example.com"]],
    ]);
  });

  it("uses partitioned cookies to find the website", () => {
    const result = summarizeCookies([cookie("uid", ".criteo.com", on("news.org"))]);
    expect(result.companies).toEqual([
      { company: "Criteo", category: "advertising", sites: ["news.org"] },
    ]);
    expect(result.ownDomainCompanies).toEqual([]);
  });

  it("lists companies whose cookies do not say which website they came from", () => {
    const result = summarizeCookies([
      cookie("IDE", ".doubleclick.net"),
      cookie("x", ".criteo.com", { sameSite: "lax" }),
    ]);
    expect(result).toEqual({ siteCount: 0, companies: [], ownDomainCompanies: ["Google"] });
  });

  it("does not count a company on its own site", () => {
    expect(summarizeCookies([cookie("_ga", ".youtube.com")]).siteCount).toBe(0);
  });
});

it("page cookies: counts shared cookies and this site's own partition only", () => {
  const now = 1_800_000_000;
  const result = summarizePageCookies(
    [
      cookie("IDE", ".doubleclick.net", { expirationDate: now + 390 * DAY }),
      cookie("here", ".criteo.com", { ...on("news.org"), expirationDate: now + 30 * DAY }),
      cookie("elsewhere", ".criteo.com", on("other.org")),
      cookie("firstPartyOnly", ".criteo.com", { sameSite: "strict" }),
    ],
    "news.org",
    now,
  );
  expect(result).toEqual({
    count: 2,
    longestDays: 390,
    overOneYear: [{ name: "IDE", domain: "doubleclick.net" }],
  });
});
