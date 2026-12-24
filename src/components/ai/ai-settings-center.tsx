"use client";

import { useEffect, useState } from "react";

type ModelOption = { provider: "groq" | "google" | "bazaarlink" | "bazaarlink"; providerLabel: string; model: string; label: string };

export function AISettingsCenter({ locale, onSaved }: { locale: string; onSaved?: (provider: "groq" | "google" | "bazaarlink" | "bazaarlink", model: string) => void }) {
  const isId = locale.toLowerCase().startsWith("id");
  const [models, setModels] = useState<ModelOption[]>([]);
  const [provider, setProvider] = useState<"groq" | "google" | "bazaarlink">("groq");
  const [model, setModel] = useState("openai/gpt-oss-120b");
  const [temperature, setTemperature] = useState(0.4);
  const [maxOutputTokens, setMaxOutputTokens] = useState(1200);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/ai/providers", { cache: "no-store" }).then((response) => { if (!response.ok) throw new Error("providers"); return response.json(); }),
      fetch("/api/ai/settings", { cache: "no-store" }).then((response) => { if (!response.ok) throw new Error("settings"); return response.json(); }),
    ]).then(([providerPayload, settingsPayload]) => {
      if (!active) return;
      const options = (providerPayload.models ?? []) as ModelOption[];
      setModels(options);
      const settings = settingsPayload.settings;
      if (settings) {
        setProvider(settings.defaultProvider);
        setModel(settings.defaultModel);
        setTemperature(settings.temperature);
        setMaxOutputTokens(settings.maxOutputTokens);
      } else if (options[0]) {
        setProvider(options[0].provider);
        setModel(options[0].model);
      }
    }).catch(() => {
      if (active) setMessage(isId ? "Pengaturan gagal dimuat." : "Settings could not be loaded.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isId]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/ai/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ defaultProvider: provider, defaultModel: model, temperature, maxOutputTokens }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error("save");
      setMessage(isId ? "Pengaturan berhasil disimpan." : "Settings saved successfully.");
      onSaved?.(provider, model);
      if (payload.settings) {
        setProvider(payload.settings.defaultProvider);
        setModel(payload.settings.defaultModel);
      }
    } catch {
      setMessage(isId ? "Pengaturan gagal disimpan." : "Settings could not be saved.");
    } finally { setSaving(false); }
  }

  const providerModels = models.filter((item) => item.provider === provider);

  return (
    <section className="ai-memory-center ai-settings-center">
      <div className="ai-action-intro">
        <div className="ai-welcome-mark">⚙</div>
        <div>
          <span className="ai-eyebrow">AI CONFIGURATION</span>
          <h2>{isId ? "Pengaturan AI" : "AI Settings"}</h2>
          <p>{isId ? "Atur model default dan parameter generasi untuk percakapan baru." : "Configure the default model and generation parameters for new conversations."}</p>
        </div>
      </div>
      {loading ? <p>{isId ? "Memuat pengaturan…" : "Loading settings…"}</p> : (
        <form className="ai-action-form" onSubmit={(event) => void save(event)}>
          <label htmlFor="ai-default-provider">{isId ? "Provider default" : "Default provider"}</label>
          <select id="ai-default-provider" value={provider} onChange={(event) => {
            const next = event.target.value as "groq" | "google" | "bazaarlink" | "bazaarlink";
            setProvider(next);
            const first = models.find((item) => item.provider === next);
            if (first) setModel(first.model);
          }}>
            {[...new Map(models.map((item) => [item.provider, item.providerLabel])).entries()].map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
          <label htmlFor="ai-default-model">{isId ? "Model default" : "Default model"}</label>
          <select id="ai-default-model" value={model} onChange={(event) => setModel(event.target.value)}>
            {providerModels.map((item) => <option key={item.model} value={item.model}>{item.label}</option>)}
          </select>
          <div className="ai-settings-range">
            <label htmlFor="ai-temperature">{isId ? "Temperature" : "Temperature"} · {temperature.toFixed(2)}</label>
            <input id="ai-temperature" type="range" min="0" max="1" step="0.05" value={temperature} onChange={(event) => setTemperature(Number(event.target.value))} />
            <small>{isId ? "Lebih rendah = konsisten dan terarah. Lebih tinggi = lebih variatif." : "Lower = more deterministic. Higher = more creative."}</small>
          </div>
          <div className="ai-settings-range">
            <label htmlFor="ai-max-tokens">{isId ? "Batas output token" : "Output token limit"} · {maxOutputTokens.toLocaleString()}</label>
            <input id="ai-max-tokens" type="range" min="256" max="4096" step="256" value={maxOutputTokens} onChange={(event) => setMaxOutputTokens(Number(event.target.value))} />
            <small>{isId ? "Batas panjang jawaban AI untuk setiap pesan." : "Maximum response length for each message."}</small>
          </div>
          <div className="ai-action-form-footer">
            <span>{message}</span>
            <button type="submit" className="ai-primary-button" disabled={saving || !models.length}>{saving ? "…" : (isId ? "Simpan pengaturan" : "Save settings")}</button>
          </div>
        </form>
      )}
    </section>
  );
}
