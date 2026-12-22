import { useEffect, useState } from "react";
import { Icon } from "../shared/Icon";
import { send } from "../shared/messages";
import { DEFAULT_SETTINGS } from "../shared/schema";
import { loadSettings, saveSettings } from "../shared/settings";
import type { ProviderName, Settings } from "../shared/types";

type Result = { ok: boolean; message: string } | "testing" | null;

function Provider({ name, title, hint, placeholder, settings, save }: {
  name: ProviderName; title: string; hint: string; placeholder: string; settings: Settings; save: (s: Settings) => Promise<void>;
}) {
  const [draft, setDraft] = useState("");
  const [model, setModel] = useState(settings[name].model);
  const [result, setResult] = useState<Result>(null);
  const saved = settings[name].apiKey;

  const store = async (apiKey: string) => {
    await save({ ...settings, [name]: { apiKey, model: model.trim() || DEFAULT_SETTINGS[name].model } });
    setDraft("");
    setResult(null);
  };
  const test = async () => {
    setResult("testing");
    setResult((await send({ type: "llm/test", provider: name })) ?? { ok: false, message: "Test failed" });
  };
  return (
    <section>
      <h2>{title}</h2>
      <p className="hint">{hint}</p>
      <form onSubmit={(e) => { e.preventDefault(); void store(draft.trim() || saved); }}>
        <div className="field">
          <label htmlFor={`${name}-key`}>API key</label>
          {/* The saved key is never put back into the page, only its last characters. */}
          <input id={`${name}-key`} type="password" autoComplete="off" spellCheck={false} value={draft} onChange={(e) => setDraft(e.target.value)}
            placeholder={saved ? `Saved, ends in ${saved.slice(-4)}` : placeholder} />
          <span className="h">Stored on this device only.</span>
        </div>
        <div className="field">
          <label htmlFor={`${name}-model`}>Model</label>
          <input id={`${name}-model`} value={model} spellCheck={false} onChange={(e) => setModel(e.target.value)} />
        </div>
        <div className="inl">
          <button className="btn" type="submit" disabled={!draft.trim() && model === settings[name].model}>Save</button>
          <button className="btn sec" type="button" disabled={!saved || result === "testing"} onClick={() => void test()}>Test key</button>
          {saved && <button className="btn sec" type="button" onClick={() => void store("")}>Remove key</button>}
          <span role="status" className={`status ${result === "testing" || !result ? "no" : result.ok ? "" : "bad"}`}>
            {result === "testing" ? "Testing…" : result ? <><Icon name={result.ok ? "check" : "alert"} />{result.message}</> : saved ? "Key saved" : "No key"}
          </span>
        </div>
      </form>
    </section>
  );
}

export function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [cached, setCached] = useState(0);
  useEffect(() => {
    void loadSettings().then(setSettings);
    void send({ type: "cache/count" }).then(setCached);
  }, []);
  if (!settings) return null;
  const save = async (next: Settings) => {
    await saveSettings(next);
    setSettings(next);
  };
  return (
    <div className="pl opts"><div className="wrap">
      <h1>PermissionLens settings</h1>
      <p className="lead">PermissionLens uses an AI model only to read a site’s privacy policy. It uses your own key, and your browsing history is never sent. Tracker, cookie and permission checks work without a key.</p>
      <Provider name="openai" title="OpenAI" placeholder="sk-…" settings={settings} save={save}
        hint="Used first. The text of one privacy policy, and the links on that page, are sent when you open the popup on a site." />
      <Provider name="openrouter" title="OpenRouter (backup)" placeholder="sk-or-…" settings={settings} save={save}
        hint="Used if OpenAI is rate limited, unavailable, or has no key." />
      <section>
        <h2>Saved results</h2>
        <p className="hint">Policy summaries are saved for 7 days so repeat visits are instant.</p>
        <div className="inl">
          <button className="btn sec" disabled={!cached} onClick={() => void send({ type: "cache/clear" }).then(setCached)}>Clear saved results</button>
          <span className="status no">{cached} {cached === 1 ? "site" : "sites"} saved</span>
        </div>
      </section>
    </div></div>
  );
}
