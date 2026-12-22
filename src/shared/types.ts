export type TrackerCategory = "advertising" | "analytics" | "other";

export interface TrackerMatch {
  company: string;
  category: TrackerCategory;
}

/** One tracking company seen on the current page. */
export interface PageCompany extends TrackerMatch {
  domains: string[];
  requests: number;
}

export type Grade = "A" | "B" | "C" | "D" | "F";

export interface Deduction {
  code: "B1" | "B2" | "B5" | "B6";
  label: string;
  points: number;
  evidence: string;
  rule: string;
}

export interface Score {
  score: number;
  grade: Grade;
  deductions: Deduction[];
}

/** Cookies that tracking companies on this page can read across sites. */
export interface PageCookies {
  count: number;
  longestDays: number;
  overOneYear: { name: string; domain: string }[];
}

/** Why Chrome shows its own page. "insecure" is its warning before opening a site over HTTP. */
export type LoadProblem = "insecure" | "failed";

export type Report =
  | { status: "unsupported" }
  | { status: "reload"; host: string }
  | { status: "not-loaded"; host: string; problem: LoadProblem }
  | {
      status: "ready";
      host: string;
      secure: boolean;
      /** Set when a tracking company runs this site, such as Google and YouTube. */
      owner: string | null;
      companies: PageCompany[];
      /** null when the cookies could not be read. */
      cookies: PageCookies | null;
      score: Score;
    };

export interface CompanySites extends TrackerMatch {
  sites: string[];
}

export interface CookieOverview {
  /** Websites that hold at least one known tracking cookie. */
  siteCount: number;
  companies: CompanySites[];
  /** Tracking companies with cookies on their own domains, where the website is unknown. */
  ownDomainCompanies: string[];
}

export interface VisitOverview {
  startedAt: string;
  siteCount: number;
  sitesWithTrackers: number;
  companies: CompanySites[];
}

export interface Overview {
  /** null when the cookie scan failed. */
  cookies: CookieOverview | null;
  visits: VisitOverview;
}
