import { useState } from "react";
import { OPENAI_PRICES_AS_OF } from "../../data/openaiPrices";
import { Icon } from "../../shared/Icon";
import { priceText } from "../../shared/models";
import type { ProviderName } from "../../shared/types";
import { day } from "../text";
import type { ModelState } from "../useModel";

const NAMES: Record<ProviderName, string> = { openai: "OpenAI", openrouter: "OpenRouter" };
const SHOWN = 100;

export function ModelPicker({ model }: { model: ModelState }) {
  const { settings, choice, models, found, status, problem, select, recheck } = model;
  const [filter, setFilter] = useState("");
  if (!settings || !choice) return null;

  const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
  const matching = (models ?? []).filter((m) => words.every((w) => `${m.id} ${m.name}`.toLowerCase().includes(w)));
  // The chosen model stays in the list, so the box never shows a different model from the one in use.
  const shown = matching.slice(0, SHOWN);
  if (found && !shown.some((m) => m.id === found.id)) shown.unshift(found);
  const summary = found ? priceText(found) : status === "checking" ? "checking" : "not checked";

  return (
    <details className="card picker" open={status === "missing" || undefined}>
      <summary>
        <span><b>{NAMES[choice.provider]}</b> · {choice.model}</span>
        <span className="price">{summary}</span>
        <Icon name="chev" className="chev" />
      </summary>

      <div className="stack">
        <div className="seg" role="group" aria-label="Provider">
          {(["openai", "openrouter"] as const).map((p) => {
            const hasKey = Boolean(settings[p].apiKey);
            return (
              <button key={p} type="button" aria-pressed={choice.provider === p} aria-disabled={!hasKey} title={hasKey ? undefined : `No ${NAMES[p]} key saved`}
                onClick={() => { if (hasKey && p !== choice.provider) { setFilter(""); select({ provider: p, model: settings[p].model }); } }}>
                {NAMES[p]}{!hasKey && <span className="sr"> (no key saved)</span>}
              </button>
            );
          })}
        </div>

        {choice.provider === "openrouter" && (
          <div className="field">
            <label htmlFor="model-filter">Search models</label>
            <input id="model-filter" value={filter} placeholder="For example claude or gemini" autoComplete="off" spellCheck={false} onChange={(e) => setFilter(e.target.value)} />
          </div>
        )}
        <div className="field">
          <label htmlFor="model">Model</label>
          <select id="model" value={choice.model} disabled={!models} onChange={(e) => select({ provider: choice.provider, model: e.target.value })}>
            {!found && <option value={choice.model}>{choice.model}{models ? " (not in the list)" : ""}</option>}
            {shown.map((m) => <option key={m.id} value={m.id}>{m.id} · {priceText(m)}</option>)}
          </select>
          {models && matching.length > SHOWN && <p className="note">Showing the {SHOWN} cheapest of {matching.length}. Type to narrow the list.</p>}
          {models && matching.length === 0 && <p className="note">No model matches “{filter}”.</p>}
        </div>

        <p className={`check ${status}`} role="status">
          {status === "checking" && "Checking the model list"}
          {status === "ok" && <><Icon name="check" />Found in {NAMES[choice.provider]}'s model list. Checked without using any tokens.</>}
          {status === "missing" && <><Icon name="alert" />{choice.model} is not in {NAMES[choice.provider]}'s model list, so asking is turned off. Choose another model.</>}
          {status === "unchecked" && <><Icon name="alert" />{problem}. You can still ask, but the model is not checked.</>}
        </p>
        {(status === "unchecked" || status === "missing") && <button type="button" className="btn sec" onClick={recheck}>Check again</button>}
        <p className="note">
          Prices are US dollars per 1M tokens. {choice.provider === "openai" ? `OpenAI's list has no prices, so these come from its pricing page of ${day(OPENAI_PRICES_AS_OF)}.` : "OpenRouter's prices are read live."} The check shows the model exists. It cannot show that your account has credit left.
        </p>
      </div>
    </details>
  );
}
