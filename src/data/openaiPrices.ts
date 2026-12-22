/**
 * OpenAI's model list has no prices, so these are copied from
 * https://developers.openai.com/api/docs/pricing (Standard, short context).
 * They go stale. OpenRouter's prices are read live and do not use this table.
 */
export const OPENAI_PRICES_AS_OF = "2026-12-22";

/** US dollars per 1M tokens: [input, output]. */
export const OPENAI_PRICES: Record<string, readonly [number, number]> = {
  "gpt-6.3-astra": [8, 40],
  "gpt-6.2-astra": [8, 40],
  "gpt-6-astra": [10, 50],
  "gpt-6.2-sol": [2, 10],
  "gpt-6.1-sol": [2, 10],
  "gpt-6-sol": [2, 10],
  "gpt-6.1-terra": [1, 5],
  "gpt-6-luna": [0.1, 0.5],
  "gpt-5.6-sol": [5, 30],
  "gpt-5.6-terra": [2, 12],
  "gpt-5.6-luna": [0.2, 1.2],
  "gpt-5.5": [5, 30],
  "gpt-5.5-pro": [30, 180],
  "gpt-5.4": [2.5, 15],
  "gpt-5.4-pro": [30, 180],
  "gpt-5.4-mini": [0.75, 4.5],
  "gpt-5.4-nano": [0.2, 1.25],
  "gpt-5.2": [1.75, 14],
  "gpt-5.2-pro": [21, 168],
  "gpt-5.1": [1.25, 10],
  "gpt-4.1": [2, 8],
  "gpt-4.1-mini": [0.4, 1.6],
  "gpt-4o": [2.5, 10],
  "gpt-4o-mini": [0.15, 0.6],
  "chat-latest": [5, 30],
};
