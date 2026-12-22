/**
 * Cookies that trackers save under the website's own domain, with a domain of the company behind
 * each one. Finding one says which website has the tracker, even for visits before install.
 *
 * Only distinctive, documented names belong here. Matomo (_pk_id) is left out because many
 * sites host it themselves.
 */
export const TRACKER_COOKIE_NAMES: [name: RegExp, trackerDomain: string][] = [
  [/^(_ga|_ga_.+|_gid|__utma)$/, "google-analytics.com"],
  [/^(_gcl_au|_gcl_aw|_gac_.+|__gads|__gpi)$/, "doubleclick.net"],
  [/^(_fbp|_fbc)$/, "facebook.net"],
  [/^_ttp$/, "tiktok.com"],
  [/^(_uetsid|_uetvid)$/, "bing.com"],
  [/^(_clck|_clsk)$/, "clarity.ms"],
  [/^(_hjid|_hjSessionUser_.+|_hjSession_.+)$/, "hotjar.com"],
  [/^(_scid|_scid_r)$/, "sc-static.net"],
  [/^_rdt_uuid$/, "redditstatic.com"],
  [/^_twpid$/, "ads-twitter.com"],
  [/^cto_bundle$/, "criteo.com"],
  [/^__qca$/, "quantserve.com"],
  [/^panoramaId$/, "crwdcntrl.net"],
  [/^_mkto_trk$/, "marketo.net"],
  [/^(AMCV_.+|s_vi)$/, "demdex.net"],
  [/^(__hstc|hubspotutk)$/, "hs-analytics.net"],
  [/^__kla_id$/, "klaviyo.com"],
  [/^mp_.+_mixpanel$/, "mixpanel.com"],
  [/^(amplitude_id_.+|AMP_[0-9a-f]{10}|AMP_MKTG_.+)$/, "amplitude.com"],
  [/^optimizelyEndUserId$/, "optimizely.com"],
  [/^_vwo_uuid_v2$/, "visualwebsiteoptimizer.com"],
  [/^_ym_uid$/, "yandex.ru"],
];
