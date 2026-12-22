import { useEffect, useRef, useState } from "react";
import { Confirm } from "../shared/Confirm";
import { HOSTED_URL } from "../shared/hosted";
import { Icon } from "../shared/Icon";
import { send } from "../shared/messages";
import { DEFAULT_SETTINGS } from "../shared/schema";
import { loadSettings, saveSettings } from "../shared/settings";
import type { ProviderName, Settings } from "../shared/types";

type Result = { ok: boolean; message: string } | "testing" | null;

function Provider({ order, name, title, hint, keysUrl, placeholder, settings, save }: {
  order: number; name: ProviderName; title: string; hint: string; keysUrl: string; placeholder: string; settings: Settings; save: (s: Settings) => Promise<void>;
}) {
  const [draft, setDraft] = useState("");
  const [model, setModel] = useState(settings[name].model);
  const [result, setResult] = useState<Result>(null);
  const input = useRef<HTMLInputElement>(null);
  const saved = settings[name].apiKey;

  const test = async () => {
    setResult("testing");
    setResult((await send({ type: "llm/test", provider: name })) ?? { ok: false, message: "Test failed" });
  };
  /** A saved key is tried at once, so a wrong one is not discovered later on some website. */
  const store = async (apiKey: string) => {
    const used = model.trim() || DEFAULT_SETTINGS[name].model;
    await save({ ...settings, [name]: { apiKey, model: used } });
    setModel(used);
    setDraft("");
    setResult(null);
    if (apiKey) await test();
    else input.current?.focus();
  };
  const dirty = Boolean(draft.trim()) || model.trim() !== settings[name].model;
  const failed = result && result !== "testing" && !result.ok ? result.message : null;
  const [state, label] = !saved ? ["", "No key"]
    : result === "testing" ? ["", "Checking key"]
    : !result ? ["", "Key saved"]
    : result.ok ? ["on", "Key works"] : ["bad", "Key not working"];
  return (
    <section className="card">
      <div className="top">
        <span className="num" aria-hidden="true">{order}</span><h2>{title}</h2>
        <span role="status" className={`pill ${state}`}>{state && <Icon name={state === "on" ? "check" : "alert"} />}{label}</span>
      </div>
      <p className="hint">{hint}</p>
      {/* Buttons stay focusable while they have nothing to do, so the keyboard position is kept. */}
      <form aria-label={title} onSubmit={(e) => { e.preventDefault(); if (dirty) void store(draft.trim() || saved); else input.current?.focus(); }}>
        <div className="field">
          <div className="above">
            <label htmlFor={`${name}-key`}>{title} API key</label>
            <a className="link" href={keysUrl} target="_blank" rel="noreferrer">Get a key from {title}</a>
          </div>
          {/* The saved key is never put back into the page, only its last characters. */}
          <input ref={input} id={`${name}-key`} type="password" autoComplete="off" spellCheck={false} value={draft} onChange={(e) => setDraft(e.target.value)}
            placeholder={saved ? `Saved, ends in ${saved.slice(-4)}` : placeholder} aria-invalid={failed ? true : undefined} aria-describedby={`${name}-status`} />
        </div>
        <details className="adv">
          <summary><Icon name="chev" className="chev" />Advanced</summary>
          <div className="field">
            <label htmlFor={`${name}-model`}>Model</label>
            <input id={`${name}-model`} value={model} spellCheck={false} onChange={(e) => setModel(e.target.value)} aria-describedby={`${name}-default`} />
            <span className="h" id={`${name}-default`}>Leave empty for the default, {DEFAULT_SETTINGS[name].model}.</span>
          </div>
        </details>
        <div className="inl">
          <button className="btn" type="submit" aria-disabled={!dirty}>Save</button>
          {saved && <button className="btn sec" type="button" aria-disabled={result === "testing"} onClick={() => { if (result !== "testing") void test(); }}>Test key</button>}
          {saved && <Confirm label="Remove key" question="Remove this key?" yes="Remove" run={() => void store("")} />}
          <span role="status" className="status bad" id={`${name}-status`}>
            {failed && <><Icon name="alert" />{failed}</>}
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
    <div className="pl opts">
      <header className="hero"><div className="wrap">
        <p className="brand"><Icon name="lens" />PermissionLens</p>
        <h1>Settings</h1>
        <p className="lead">PermissionLens already checks trackers, cookies and permissions. {HOSTED_URL ? "It also reads privacy policies and answers questions through a shared AI service, so you do not need a key." : "Add an AI key if you also want it to read privacy policies and compare them with what each site does."}</p>
      </div></header>
      <main className="wrap">
      <ul className="card points">
        <li><Icon name="check" /><span><b>Optional.</b> {HOSTED_URL ? "Everything works without a key. Add one to use your own account instead of the shared service." : "Every other check works without a key."}</span></li>
        <li><Icon name="key" /><span><b>Your own account.</b> A key is like a password for an AI account. It is stored on this device only, and the AI company bills you for what it reads. One key is enough.</span></li>
        <li><Icon name="lock" /><span><b>What is sent.</b> When you open the popup on a site, the policy’s text and links. When you use the Ask tab, your question, recent chat, and parts of the report and policy.{HOSTED_URL && " Without your own key, this goes through the PermissionLens server, which does not store it."} The AI company can tell whose policy it is, but never gets your browsing history.</span></li>
      </ul>
      <Provider order={1} name="openai" title="OpenAI" placeholder="sk-…" settings={settings} save={save}
        hint="Used first." keysUrl="https://platform.openai.com/api-keys" />
      <Provider order={2} name="openrouter" title="OpenRouter" placeholder="sk-or-…" settings={settings} save={save}
        hint="Used when OpenAI is busy, unavailable or has no key." keysUrl="https://openrouter.ai/keys" />
      <section className="card">
        <h2>Saved results</h2>
        <p className="hint">Policy summaries are saved for 7 days so repeat visits are instant.</p>
        <div className="inl">
          <button className="btn sec" aria-disabled={!cached} onClick={() => { if (cached) void send({ type: "cache/clear" }).then(setCached); }}>Clear saved results</button>
          <span role="status" className="status no">{cached} {cached === 1 ? "site" : "sites"} saved</span>
        </div>
      </section>
      </main>
    </div>
  );
}
