import { DEFAULT_SETTINGS, settingsSchema } from "./schema";
import type { Settings } from "./types";

const KEY = "settings";

export async function loadSettings(): Promise<Settings> {
  return settingsSchema.safeParse((await chrome.storage.local.get(KEY))[KEY]).data ?? DEFAULT_SETTINGS;
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.local.set({ [KEY]: settings });
}
