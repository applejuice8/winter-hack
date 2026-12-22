import type { Overview, Report } from "./types";

export interface Messages {
  "report/get": { request: { tabId: number }; response: Report };
  "overview/get": { request: object; response: Overview };
  "overview/clear": { request: object; response: Overview };
}

export type Message = { [K in keyof Messages]: { type: K } & Messages[K]["request"] }[keyof Messages];

export function send<K extends keyof Messages>(
  type: K,
  request: Messages[K]["request"],
): Promise<Messages[K]["response"]> {
  return chrome.runtime.sendMessage({ type, ...request });
}
