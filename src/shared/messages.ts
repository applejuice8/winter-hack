import type { z } from "zod";
import type { messageSchema } from "./schema";
import type { ChatReply, ModelsReply, OverviewData, Report } from "./types";

export type Message = z.infer<typeof messageSchema>;

type Replies = {
  "report/get": Report | null;
  "policy/analyze": Report | null;
  "policy/missing": Report | null;
  "policy/unreadable": Report | null;
  "overview/get": OverviewData;
  "overview/clear": OverviewData;
  "llm/test": { ok: boolean; message: string };
  "chat/ask": ChatReply;
  "models/list": ModelsReply;
  "cache/count": number;
  "cache/clear": number;
};

type Asked = Extract<Message, { type: keyof Replies }>;

export function send<M extends Asked>(message: M): Promise<Replies[M["type"]]> {
  return chrome.runtime.sendMessage(message);
}
