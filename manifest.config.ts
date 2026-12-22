import { defineManifest } from "@crxjs/vite-plugin";
import pkg from "./package.json" with { type: "json" };

export default defineManifest({
  manifest_version: 3,
  name: "PermissionLens",
  version: pkg.version,
  description: pkg.description,
  // Partitioned cookies (cookies.partitionKey) need Chrome 119.
  minimum_chrome_version: "120",
  icons: { 16: "icons/16.png", 32: "icons/32.png", 48: "icons/48.png", 128: "icons/128.png" },
  action: {
    default_popup: "src/popup/index.html",
    default_title: "PermissionLens",
    default_icon: { 16: "icons/16.png", 32: "icons/32.png" },
  },
  background: { service_worker: "src/background/index.ts", type: "module" },
  permissions: ["webRequest", "storage", "cookies"],
  host_permissions: ["<all_urls>"],
  // Private browsing is never recorded.
  incognito: "not_allowed",
});
