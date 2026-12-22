// Runs in the page's own JavaScript world. It notes that a permission API was
// called, then always calls the original, so the page behaves normally.
import type { PermissionKind } from "../shared/types";

(() => {
  function note(kind: PermissionKind) {
    try {
      window.postMessage(
        {
          source: "permissionlens",
          kind,
          frameWasActive: navigator.userActivation?.hasBeenActive ?? false,
          atMs: Math.round(performance.now()),
        },
        window.location.origin === "null" ? "*" : window.location.origin,
      );
    } catch {
      // Never let a reporting problem reach the page.
    }
  }

  function wrap(target: object | undefined, name: string, kindOf: (args: unknown[]) => PermissionKind | null) {
    if (!target) return;
    const original: unknown = Reflect.get(target, name);
    if (typeof original !== "function") return;
    const wrapped = new Proxy(original, {
      apply(fn, self, args: unknown[]) {
        const kind = kindOf(args);
        if (kind) note(kind);
        return Reflect.apply(fn, self, args);
      },
    });
    try {
      Object.defineProperty(target, name, { value: wrapped, configurable: true, writable: true, enumerable: true });
    } catch {
      // A page may have frozen the object already. Detection is lost, the page still works.
    }
  }

  if (typeof Geolocation !== "undefined") {
    wrap(Geolocation.prototype, "getCurrentPosition", () => "location");
    wrap(Geolocation.prototype, "watchPosition", () => "location");
  }
  if (typeof MediaDevices !== "undefined") {
    wrap(MediaDevices.prototype, "getUserMedia", ([constraints]) => {
      const { audio, video } = (constraints ?? {}) as MediaStreamConstraints;
      if (audio && video) return "camera and microphone";
      return video ? "camera" : audio ? "microphone" : null;
    });
  }
  if (typeof Notification !== "undefined") wrap(Notification, "requestPermission", () => "notifications");
})();
