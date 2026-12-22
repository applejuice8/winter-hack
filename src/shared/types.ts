export type TrackerCategory = "advertising" | "analytics" | "other";
export type TrackerMatch = { company: string; category: TrackerCategory };

export type CompanyActivity = { category: TrackerCategory; domains: string[]; requests: number };

export type PermissionKind =
  | "location"
  | "camera"
  | "microphone"
  | "camera and microphone"
  | "notifications";

export type PermissionEvent = {
  kind: PermissionKind;
  beforeInteraction: boolean;
  /** Milliseconds after the page started loading. */
  atMs: number;
};

export type CookieFinding = { domain: string; name: string; days: number };

export type CookieSummary = {
  firstParty: number;
  thirdParty: number;
  /** Lifetime in days of the longest-lived third-party cookie. Null if all are session cookies. */
  longestThirdPartyDays: number | null;
  /** Third-party cookies that last more than a year. Values are never read into state. */
  overOneYear: CookieFinding[];
};

/** Everything the extension saw on the current page. Contains no full URLs of the page itself. */
export type Observed = {
  host: string;
  site: string;
  https: boolean;
  /** Runs on this computer, so the "served over HTTP" rule does not apply. */
  local: boolean;
  companies: Record<string, CompanyActivity>;
  /** Outside domains that are not known trackers. Shown for context, never scored. */
  otherDomains: string[];
  permissions: PermissionEvent[];
  cookies: CookieSummary | null;
};

export type Tri = "yes" | "no" | "unclear";
export type Claim = { value: Tri; quote: string | null };

export type PolicyAnalysis = {
  summary: string[];
  sharesWithThirdParties: Claim;
  sellsData: Claim;
  usesAdvertisingTracking: Claim;
  collectsLocation: Claim;
  dataCollected: { type: string; quote: string }[];
  retention: { summary: string; quote: string | null };
  userRights: { right: string; quote: string }[];
  optOut: { step: string; quote: string; url: string | null }[];
};

export type PolicyResult = {
  url: string;
  /** Who produced the analysis, shown to the user. */
  via: string;
  /** YYYY-MM-DD */
  analyzedAt: string;
  dropped: number;
  analysis: PolicyAnalysis;
};

export type PolicyState =
  | { status: "pending" }
  | { status: "no-key"; url: string }
  | { status: "not-found" }
  | { status: "unreadable"; url: string }
  | { status: "error"; url: string; message: string }
  | { status: "ready"; result: PolicyResult };

export type Grade = "A" | "B" | "C" | "D" | "F";

export type Deduction = {
  code: string;
  label: string;
  points: number;
  evidence: string;
  rule: string;
};

export type Flag = {
  code: "M1" | "M2" | "M3" | "M4";
  severity: "High" | "Medium";
  points: number;
  title: string;
  policySays: string;
  /** True when policySays is a verified quote rather than a description. */
  quoted: boolean;
  siteDoes: string;
};

export type Score = {
  score: number;
  grade: Grade;
  /** True until the policy has been read, or found to be missing. */
  behaviorOnly: boolean;
  deductions: Deduction[];
  flags: Flag[];
  notes: string[];
};

/** Why Chrome shows its own page. "insecure" is its warning before opening a site over HTTP. */
export type LoadProblem = "insecure" | "failed";

export type Report = {
  observed: Observed;
  /** Set when the site never loaded, so there is nothing to grade. */
  problem: LoadProblem | null;
  /** The tracking company that runs this site, such as Google on YouTube. */
  owner: string | null;
  /** The page loaded before the extension was watching, so counts may be too low. */
  partial: boolean;
  policyUrl: string | null;
  policy: PolicyState;
  score: Score;
};

export type OverviewData = {
  startedAt: string;
  sitesVisited: number;
  sitesWithTrackers: number;
  topCompanies: { company: string; sites: string[] }[];
  /** Null when the cookie scan failed. */
  cookieCompanies: { company: string; cookieCount: number }[] | null;
  /** Websites known to hold tracking cookies, including visits from before install. */
  cookieSites: string[];
};

export type ProviderName = "openai" | "openrouter";
export type ProviderSettings = { apiKey: string; model: string };
export type Settings = Record<ProviderName, ProviderSettings>;

export type ChatTurn = { role: "user" | "assistant"; content: string };
export type ChatReply = { ok: true; answer: string; via: string } | { ok: false; message: string };

/** Prices are US dollars per 1M tokens, or null when the provider does not list one. */
export type ModelInfo = { id: string; name: string; inputPerM: number | null; outputPerM: number | null };
export type ModelsReply = { ok: true; models: ModelInfo[] } | { ok: false; message: string };
/** The provider and model the Ask tab uses. The policy reading keeps using the models in the settings. */
export type ChatChoice = { provider: ProviderName; model: string };
