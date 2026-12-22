const PATHS = {
  lens: <><circle cx="10.500" cy="10.500" r="7.500" /><path d="m16.200 16.200 5 5" /><path className="tick" d="m7.200 10.700 2.300 2.200 4.200-4.600" /></>,
  chart: <path d="M5 20v-6M12 20V4M19 20v-9" />,
  quote: <path d="M10 7H5v6h5V7zm0 6c0 2.500-1.500 4-4 4M19 7h-5v6h5V7zm0 6c0 2.500-1.500 4-4 4" />,
  equal: <path d="M5 9h14M5 15h14" />,
  ask: <><path d="M8.500 8.500a3.500 3.500 0 1 1 5 3.200c-1 .5-1.500 1.200-1.500 2.300" /><path d="M12 18v.1" /></>,
  sliders: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
  alert: <><path d="M12 3.5 21.5 20h-19z" /><path d="M12 10v4.5M12 17.4v.1" /></>,
  check: <><circle cx="12" cy="12" r="9" /><path d="m8 12.3 2.8 2.7L16 9.5" /></>,
  dash: <><circle cx="12" cy="12" r="9" /><path d="M8.5 12h7" /></>,
  chev: <path d="m9 6 6 6-6 6" />,
  back: <path d="m15 6-6 6 6 6" />,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  pin: <><path d="M12 21s6.500-5.600 6.500-11a6.500 6.500 0 0 0-13 0c0 5.400 6.500 11 6.500 11z" /><circle cx="12" cy="10" r="2.300" /></>,
  bell: <><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.500 2h-15z" /><path d="M10 21h4" /></>,
  camera: <><rect x="3" y="7" width="12" height="10" rx="2" /><path d="m15 11 6-3v8l-6-3" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3" /></>,
  eye: <><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" /><circle cx="12" cy="12" r="3" /></>,
  key: <><circle cx="8" cy="15.500" r="4.500" /><path d="m11.300 12.200 8.200-8.200M16 7.500l3 3" /></>,
  unequal: <path d="M5 9h14M5 15h14M16 4 8 20" />,
  cookie: <><path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5" /><path d="M8.500 8.500v.01M16 15.500v.01M12 12v.01M11 17v.01M7 14v.01" /></>,
};
export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return <svg className={`i ${className}`} viewBox="0 0 24 24" aria-hidden="true">{PATHS[name]}</svg>;
}
