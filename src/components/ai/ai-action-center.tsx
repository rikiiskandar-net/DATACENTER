"use client";

import { useState } from "react";
import { WorkflowIcon } from "@solar-icons/react/linear/workflow";
import { CodeIcon } from "@solar-icons/react/linear/code";

type Proposal = {
  id: string;
  actionType: "create_project" | "create_document";
  title: string;
  description: string;
  body: string;
  expiresAt: string;
};
type ActionResult = { id: string; title: string; href: string; type: string };

export function AIActionCenter({ locale }: { locale: string }) {
  const isId = locale.toLowerCase().startsWith("id");
  const [prompt, setPrompt] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [busy, setBusy] = useState<"propose" | "execute" | "reject" | null>(null);
  const [error, setError] = useState("");

  function errorMessage(code: string) {
    const messages: Record<string, { id: string; en: string }> = {
      forbidden: { id: "Akses AI Action Center tidak diizinkan.", en: "AI Action Center access is not allowed." },
      no_action_permission: { id: "Akun ini tidak memiliki izin membuat project atau dokumen.", en: "This account cannot create projects or documents." },
      unsupported_action: { id: "Saat ini hanya pembuatan project dan dokumen yang didukung.", en: "Only project and document creation is supported." },
      proposal_rate_limit: { id: "Batas proposal tercapai. Coba lagi nanti.", en: "Proposal limit reached. Try again later." },
      proposal_expired: { id: "Proposal kedaluwarsa. Buat proposal baru.", en: "Proposal expired. Create a new one." },
      action_permission_required: { id: "Izin modul untuk tindakan ini tidak tersedia.", en: "You do not have permission for this module action." },
    };
    return messages[code]?.[isId ? "id" : "en"] ?? (isId ? "Permintaan gagal. Silakan coba lagi." : "Request failed. Please try again.");
  }

  async function createProposal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (prompt.trim().length < 8 || busy) return;
    setBusy("propose"); setError(""); setResult(null); setProposal(null);
    try {
      const response = await fetch("/api/ai/actions/propose", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: prompt.trim() }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.proposal) throw new Error(payload.error ?? "proposal_failed");
      setProposal(payload.proposal as Proposal);
    } catch (cause) {
      setError(errorMessage(cause instanceof Error ? cause.message : "proposal_failed"));
    } finally { setBusy(null); }
  }

  async function confirmProposal() {
    if (!proposal || busy) return;
    setBusy("execute"); setError("");
    try {
      const response = await fetch("/api/ai/actions/execute", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proposalId: proposal.id }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.result) throw new Error(payload.error ?? "execution_failed");
      setResult(payload.result as ActionResult); setProposal(null); setPrompt("");
    } catch (cause) {
      setError(errorMessage(cause instanceof Error ? cause.message : "execution_failed"));
    } finally { setBusy(null); }
  }

  async function cancelProposal() {
    if (!proposal || busy) return;
    setBusy("reject"); setError("");
    try {
      const response = await fetch("/api/ai/actions/reject", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proposalId: proposal.id }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "reject_failed");
      setProposal(null);
    } catch (cause) {
      setError(errorMessage(cause instanceof Error ? cause.message : "reject_failed"));
    } finally { setBusy(null); }
  }

  return (
    <section className="ai-action-center" aria-labelledby="ai-action-center-title">
      <div className="ai-action-intro">
        <div className="ai-welcome-mark"><WorkflowIcon size={23} /></div>
        <div>
          <span className="ai-eyebrow">{isId ? "Eksekusi terkontrol" : "Controlled execution"}</span>
          <h2 id="ai-action-center-title">AI Action Center</h2>
          <p>{isId ? "Minta AI menyiapkan project atau dokumen. Tidak ada data dibuat sebelum kamu menyetujui proposal." : "Ask AI to prepare a project or document. Nothing is created until you approve the proposal."}</p>
        </div>
      </div>

      <form className="ai-action-form" onSubmit={(event) => void createProposal(event)}>
        <label htmlFor="ai-action-prompt">{isId ? "Apa yang ingin dibuat?" : "What would you like to create?"}</label>
        <textarea id="ai-action-prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)}
          maxLength={3000} rows={4} disabled={busy !== null}
          placeholder={isId ? "Contoh: Buat project website untuk katalog produk Dapur Arabella dan jelaskan ruang lingkupnya…" : "Example: Create a website project for a product catalog and describe its scope…"} />
        <div className="ai-action-form-footer">
          <span>{isId ? "Buat project atau dokumen · Maks. 3.000 karakter" : "Create projects or documents · Max 3,000 characters"}</span>
          <button type="submit" className="ai-primary-button" disabled={prompt.trim().length < 8 || busy !== null}>
            <CodeIcon size={16} />
            {busy === "propose" ? (isId ? "Menyusun…" : "Preparing…") : (isId ? "Buat proposal" : "Prepare proposal")}
          </button>
        </div>
      </form>

      {error ? <p className="ai-inline-error" role="alert">{error}</p> : null}

      {proposal ? (
        <div className="ai-action-proposal">
          <div className="ai-action-proposal-head">
            <span>{isId ? "Pratinjau proposal" : "Proposal preview"}</span>
            <small>{isId ? "Belum dieksekusi" : "Not executed yet"}</small>
          </div>
          <div className="ai-action-kind">{proposal.actionType === "create_project" ? (isId ? "Project baru" : "New project") : (isId ? "Dokumen baru" : "New document")}</div>
          <h3>{proposal.title}</h3>
          <p>{proposal.description || proposal.body.slice(0, 900)}</p>
          <div className="ai-action-safety-note">{isId ? "Konfirmasi membuat satu record baru. Proposal berlaku 10 menit." : "Confirmation creates one new record. This proposal expires in 10 minutes."}</div>
          <div className="ai-action-buttons">
            <button type="button" className="ai-text-button" onClick={() => void cancelProposal()} disabled={busy !== null}>
              {busy === "reject" ? (isId ? "Membatalkan…" : "Cancelling…") : (isId ? "Batalkan" : "Cancel")}
            </button>
            <button type="button" className="ai-primary-button" onClick={() => void confirmProposal()} disabled={busy !== null}>
              {busy === "execute" ? (isId ? "Membuat…" : "Creating…") : (isId ? "Konfirmasi & buat" : "Confirm & create")}
            </button>
          </div>
        </div>
      ) : null}

      {result ? (
        <div className="ai-action-success" role="status">
          <strong>{isId ? "Berhasil dibuat" : "Created successfully"}</strong>
          <span>{result.title}</span>
          <a href={result.href}>{isId ? "Buka hasil" : "Open result"} ↗</a>
        </div>
      ) : null}
    </section>
  );
}
