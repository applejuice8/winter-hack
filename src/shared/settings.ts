import { chatChoiceSchema, DEFAULT_SETTINGS, settingsSchema } from "./schema";
import type { ChatChoice, Settings } from "./types";

const KEY = "settings";

export async function loadSettings(): Promise<Settings> {
  return settingsSchema.safeParse((await chrome.storage.local.get(KEY))[KEY]).data ?? DEFAULT_SETTINGS;
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.local.set({ [KEY]: settings });
}

const CHOICE_KEY = "chatChoice";

export async function loadChoice(): Promise<ChatChoice | null> {
  return chatChoiceSchema.safeParse((await chrome.storage.local.get(CHOICE_KEY))[CHOICE_KEY]).data ?? null;
}

export async function saveChoice(choice: ChatChoice): Promise<void> {
  await chrome.storage.local.set({ [CHOICE_KEY]: choice });
}
