import type { TrackerMatch } from "../shared/types";

/**
 * Cookies that trackers store under the website's own domain. Finding one says which website
 * has the tracker, even for visits from before the extension was installed.
 *
 * Only distinctive, documented names belong here. Matomo (_pk_id) is left out because many
 * sites host it themselves. Company names must match src/data/trackers.json.
 */
const NAMES: [pattern: RegExp, company: string, category: TrackerMatch["category"]][] = [
  [/^(_ga|_ga_.+|_gid|__utma)$/, "Google", "analytics"],
  [/^(_gcl_au|_gcl_aw|_gac_.+|__gads|__gpi)$/, "Google", "advertising"],
  [/^(_fbp|_fbc)$/, "Meta", "advertising"],
  [/^_ttp$/, "TikTok", "advertising"],
  [/^(_uetsid|_uetvid|li_fat_id)$/, "Microsoft", "advertising"],
  [/^(_clck|_clsk)$/, "Microsoft", "analytics"],
  [/^(_hjid|_hjSessionUser_.+|_hjSession_.+)$/, "Hotjar", "analytics"],
  [/^(_pin_unauth|_derived_epik|_epik)$/, "Pinterest", "advertising"],
  [/^(_scid|_scid_r)$/, "Snap", "advertising"],
  [/^_rdt_uuid$/, "Reddit", "advertising"],
  [/^_twpid$/, "X (Twitter)", "advertising"],
  [/^cto_bundle$/, "Criteo", "advertising"],
  [/^__qca$/, "Quantcast", "advertising"],
  [/^panoramaId$/, "Lotame Solutions", "advertising"],
  [/^_mkto_trk$/, "Adobe", "advertising"],
  [/^(AMCV_.+|s_vi)$/, "Adobe", "analytics"],
  [/^(__hstc|hubspotutk)$/, "HubSpot", "analytics"],
  [/^__kla_id$/, "Klaviyo", "advertising"],
  [/^mp_.+_mixpanel$/, "Mixpanel", "analytics"],
  [/^(amplitude_id_.+|AMP_[0-9a-f]{10}|AMP_MKTG_.+)$/, "Amplitude", "analytics"],
  [/^optimizelyEndUserId$/, "Optimizely", "analytics"],
  [/^_vwo_uuid_v2$/, "Wingify", "analytics"],
  [/^_ym_uid$/, "Yandex", "analytics"],
];

export function matchCookieName(name: string): TrackerMatch | null {
  const hit = NAMES.find(([pattern]) => pattern.test(name));
  return hit ? { company: hit[1], category: hit[2] } : null;
}

export const COOKIE_COMPANIES = [...new Set(NAMES.map(([, company]) => company))];
