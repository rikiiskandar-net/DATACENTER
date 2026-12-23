"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Device = {
  id: string;
  device_name: string;
  platform: string;
  architecture: string;
  agent_version: string;
  status: "active" | "revoked";
  last_seen_at: string | null;
  created_at: string;
};

type PairingCode = { code: string; expiresAt: string };

export function DeviceManager({
  devices,
  locale,
  loadFailed,
}: {
  devices: Device[];
  locale: string;
  loadFailed: boolean;
}) {
  const router = useRouter();
  const isId = locale === "id";
  const [pairingCode, setPairingCode] = useState<PairingCode | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [checkedAt, setCheckedAt] = useState<number | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => setCheckedAt(Date.now()), 0);
    return () => window.clearTimeout(timeout);
  }, []);

  async function createPairingCode() {
    setBusy(true);
    setError("");
    setNotice("");
    setPairingCode(null);
    try {
      const response = await fetch("/api/desktop-agent/pairing-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || typeof payload?.code !== "string" || typeof payload?.expiresAt !== "string") {
        throw new Error(isId ? "Kode pairing gagal dibuat." : "Could not create a pairing code.");
      }
      setPairingCode({ code: payload.code, expiresAt: payload.expiresAt });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : (isId ? "Terjadi kesalahan." : "Something went wrong."));
    } finally {
      setBusy(false);
    }
  }

  async function copyCode() {
    if (!pairingCode) return;
    try {
      await navigator.clipboard.writeText(pairingCode.code);
      setNotice(isId ? "Kode pairing disalin." : "Pairing code copied.");
    } catch {
      setNotice(isId ? "Clipboard tidak tersedia. Salin kode secara manual." : "Clipboard unavailable. Copy the code manually.");
    }
  }

  async function revokeDevice(deviceId: string) {
    const confirmed = window.confirm(
      isId
        ? "Putuskan akses perangkat ini? Agent tidak akan dapat terhubung lagi."
        : "Revoke this device? Its agent will no longer be able to connect.",
    );
    if (!confirmed) return;

    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/desktop-agent/devices/" + encodeURIComponent(deviceId) + "/revoke", { method: "POST" });
      if (!response.ok) throw new Error(isId ? "Akses perangkat gagal dicabut." : "Could not revoke the device.");
      setNotice(isId ? "Akses perangkat berhasil dicabut." : "Device access revoked.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : (isId ? "Terjadi kesalahan." : "Something went wrong."));
    }
  }

  function formatDate(value: string | null) {
    if (!value) return isId ? "Belum terhubung" : "Never connected";
    return new Intl.DateTimeFormat(isId ? "id-ID" : "en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  }

  return (
    <div className="desktop-agent-page">
      <section className="desktop-agent-intro">
        <div>
          <span className="desktop-agent-kicker">{isId ? "KONEKSI PERANGKAT LOKAL" : "LOCAL DEVICE CONNECTION"}</span>
          <h2>{isId ? "Hubungkan komputer ke DATACENTER" : "Connect a computer to DATACENTER"}</h2>
          <p>
            {isId
              ? "Tahap awal hanya mengirim heartbeat dan informasi perangkat. Agent belum memiliki akses ke file, terminal, atau aplikasi."
              : "The initial agent only reports its heartbeat and device metadata. It cannot access files, terminals, or applications yet."}
          </p>
        </div>
        <button className="ui-button ui-button-primary ui-button-md" type="button" onClick={() => void createPairingCode()} disabled={busy}>
          {busy ? (isId ? "Membuat kode…" : "Generating…") : (isId ? "Hubungkan perangkat" : "Pair a device")}
        </button>
      </section>

      {pairingCode && (
        <section className="desktop-agent-pair-card">
          <div>
            <span className="desktop-agent-kicker">{isId ? "KODE SEKALI PAKAI" : "ONE-TIME PAIRING CODE"}</span>
            <p>{isId ? "Masukkan kode ini saat menjalankan perintah pair di Ubuntu. Kode berlaku 10 menit." : "Enter this code when running the pair command on Ubuntu. It expires in 10 minutes."}</p>
            <code className="desktop-agent-pair-code">{pairingCode.code}</code>
            <small>{isId ? "Kedaluwarsa" : "Expires"}: {formatDate(pairingCode.expiresAt)}</small>
          </div>
          <button className="ui-button ui-button-outline ui-button-md" type="button" onClick={() => void copyCode()}>
            {isId ? "Salin kode" : "Copy code"}
          </button>
          <div className="desktop-agent-command">
            <span>{isId ? "Jalankan dari folder apps/desktop-agent:" : "Run from apps/desktop-agent:"}</span>
            <code>go run ./cmd/datacenter-agent pair</code>
            <span>{isId ? "Agent akan meminta kode pairing secara interaktif." : "The agent will prompt for the pairing code interactively."}</span>
          </div>
        </section>
      )}

      {error && <p className="desktop-agent-message is-error" role="alert">{error}</p>}
      {notice && <p className="desktop-agent-message" role="status">{notice}</p>}
      {loadFailed && (
        <p className="desktop-agent-message is-warning">
          {isId
            ? "Data perangkat belum tersedia. Pastikan migrasi Desktop Agent sudah diterapkan."
            : "Device data is unavailable. Confirm that the Desktop Agent migration has been applied."}
        </p>
      )}

      <div className="desktop-agent-section-heading">
        <div>
          <h2>{isId ? "Perangkat terdaftar" : "Registered devices"}</h2>
          <p>{isId ? "Perangkat yang dipasangkan dengan akun DATACENTER ini." : "Devices paired with this DATACENTER account."}</p>
        </div>
        <span className="desktop-agent-count">{devices.length}</span>
      </div>

      {devices.length === 0 ? (
        <div className="desktop-agent-empty">
          <strong>{isId ? "Belum ada perangkat" : "No devices yet"}</strong>
          <span>{isId ? "Buat kode pairing untuk menghubungkan Ubuntu." : "Generate a pairing code to connect Ubuntu."}</span>
        </div>
      ) : (
        <div className="desktop-agent-device-grid">
          {devices.map((device) => {
            const online = checkedAt !== null
              && device.status === "active"
              && Boolean(device.last_seen_at)
              && new Date(device.last_seen_at as string).getTime() > checkedAt - 120_000;
            return (
              <article className="desktop-agent-device-card" key={device.id}>
                <div className="desktop-agent-device-top">
                  <span className={"desktop-agent-status " + (device.status !== "active" ? "is-revoked" : online ? "is-online" : "is-offline")}>
                    <span />
                    {device.status !== "active" ? (isId ? "Dicabut" : "Revoked") : checkedAt === null ? (isId ? "Memeriksa…" : "Checking…") : online ? "Online" : "Offline"}
                  </span>
                  <span className="desktop-agent-platform">{device.platform} · {device.architecture}</span>
                </div>
                <h3>{device.device_name}</h3>
                <p>{isId ? "Versi Agent" : "Agent version"}: {device.agent_version}</p>
                <small>{isId ? "Terakhir terlihat" : "Last seen"}: {formatDate(device.last_seen_at)}</small>
                {device.status === "active" && (
                  <button className="ui-button ui-button-outline ui-button-sm" type="button" onClick={() => void revokeDevice(device.id)}>
                    {isId ? "Cabut akses" : "Revoke access"}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
