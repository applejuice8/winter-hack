import type { Message } from "../shared/messages";
import { findPolicyLink } from "./findPolicyLink";

function post(message: Message) {
  // Rejects when the extension was reloaded under an open page. Nothing to do then.
  try {
    chrome.runtime.sendMessage(message).catch(() => {});
  } catch {
    /* extension context gone */
  }
}

window.addEventListener("message", (event) => {
  // Any page can forge this. The service worker validates it with zod, which is
  // too large to load into every frame of every page.
  if (event.source !== window || event.data?.source !== "permissionlens") return;
  const { kind, frameWasActive, atMs } = event.data;
  post({ type: "page/permission", kind, frameWasActive, atMs });
});

if (window === window.top) {
  const interacted = (event: Event) => {
    if (!event.isTrusted) return;
    window.removeEventListener("pointerdown", interacted, true);
    window.removeEventListener("keydown", interacted, true);
    post({ type: "page/interacted" });
  };
  window.addEventListener("pointerdown", interacted, true);
  window.addEventListener("keydown", interacted, true);

  let reported: string | null | undefined;
  const look = () => {
    const url = findPolicyLink(document);
    if (url === reported || (url === null && reported)) return;
    reported = url;
    post({ type: "page/policy-link", url });
  };
  const start = () => {
    look();
    // Footers are often added by scripts after the page is ready.
    for (const delay of [1500, 4000, 9000]) setTimeout(look, delay);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}
