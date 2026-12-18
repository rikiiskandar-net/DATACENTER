"use client";

import Image from "next/image";
import { useRef, useState, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

const MAX_FILE_SIZE = 2 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const CROP_SIZE = 320;

type ImageDimensions = { width: number; height: number };

export function AvatarUpload({
  currentUrl,
  fallback,
  avatarClassName,
}: {
  currentUrl: string | null;
  fallback: string;
  avatarClassName: string;
}) {
  const t = useTranslations("Profile");
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const dragOrigin = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const [preview, setPreview] = useState<string | null>(currentUrl);
  const [source, setSource] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<ImageDimensions | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const baseScale = dimensions
    ? Math.max(CROP_SIZE / dimensions.width, CROP_SIZE / dimensions.height)
    : 1;
  const renderedWidth = dimensions ? dimensions.width * baseScale * zoom : CROP_SIZE;
  const renderedHeight = dimensions ? dimensions.height * baseScale * zoom : CROP_SIZE;

  function chooseFile(file?: File) {
    if (!file) return;
    setError("");
    if (!ACCEPTED_TYPES.has(file.type) || file.size > MAX_FILE_SIZE) {
      setError(t("avatarInvalid"));
      if (input.current) input.current.value = "";
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const image = new window.Image();
    image.onload = () => {
      if (image.naturalWidth < 64 || image.naturalHeight < 64 || image.naturalWidth > 4096 || image.naturalHeight > 4096) {
        URL.revokeObjectURL(objectUrl);
        setError(t("avatarInvalid"));
        return;
      }
      setDimensions({ width: image.naturalWidth, height: image.naturalHeight });
      setSource(objectUrl);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setError(t("avatarInvalid"));
    };
    image.src = objectUrl;
  }

  function onDragStart(event: PointerEvent<HTMLDivElement>) {
    if (!source || busy) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragOrigin.current = { x: event.clientX, y: event.clientY, offsetX: offset.x, offsetY: offset.y };
  }

  function onDragMove(event: PointerEvent<HTMLDivElement>) {
    if (!dragOrigin.current || !dimensions) return;
    const nextX = dragOrigin.current.offsetX + event.clientX - dragOrigin.current.x;
    const nextY = dragOrigin.current.offsetY + event.clientY - dragOrigin.current.y;
    const maxX = Math.max(0, (renderedWidth - CROP_SIZE) / 2);
    const maxY = Math.max(0, (renderedHeight - CROP_SIZE) / 2);
    setOffset({ x: Math.max(-maxX, Math.min(maxX, nextX)), y: Math.max(-maxY, Math.min(maxY, nextY)) });
  }

  function onDragEnd() {
    dragOrigin.current = null;
  }

  async function saveCrop() {
    if (!source || !dimensions || !imageRef.current) return;
    setBusy(true);
    setError("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable");

      const scale = baseScale * zoom;
      const drawWidth = dimensions.width * scale;
      const drawHeight = dimensions.height * scale;
      const left = (CROP_SIZE - drawWidth) / 2 + offset.x;
      const top = (CROP_SIZE - drawHeight) / 2 + offset.y;
      const sourceX = Math.max(0, -left / scale);
      const sourceY = Math.max(0, -top / scale);
      const sourceWidth = Math.min(dimensions.width - sourceX, CROP_SIZE / scale);
      const sourceHeight = Math.min(dimensions.height - sourceY, CROP_SIZE / scale);
      context.drawImage(
        imageRef.current,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        0,
        512,
        512,
      );

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Crop failed")), "image/jpeg", 0.9),
      );
      const supabase = createBrowserSupabaseClient();
      const { data, error: authError } = await supabase.auth.getUser();
      if (authError || !data.user) throw new Error("Authentication required");

      const path = `${data.user.id}/avatar.jpg`;
      const { error: uploadError } = await supabase.storage
        .from("profile-avatars")
        .upload(path, blob, { upsert: true, contentType: "image/jpeg", cacheControl: "3600" });
      if (uploadError) throw uploadError;

      const { error: profileError } = await supabase
        .from("user_profiles")
        .update({ avatar_url: path })
        .eq("id", data.user.id);
      if (profileError) throw profileError;

      const publicUrl = supabase.storage.from("profile-avatars").getPublicUrl(path).data.publicUrl;
      setPreview(`${publicUrl}?v=${Date.now()}`);
      closeCrop();
      router.refresh();
    } catch {
      setError(t("avatarFailed"));
    } finally {
      setBusy(false);
    }
  }

  function closeCrop() {
    if (source) URL.revokeObjectURL(source);
    setSource(null);
    setDimensions(null);
    if (input.current) input.current.value = "";
  }

  async function remove() {
    setBusy(true);
    setError("");
    try {
      const supabase = createBrowserSupabaseClient();
      const { data, error: authError } = await supabase.auth.getUser();
      if (authError || !data.user) throw new Error("Authentication required");
      const path = `${data.user.id}/avatar.jpg`;
      const { error: profileError } = await supabase.from("user_profiles").update({ avatar_url: null }).eq("id", data.user.id);
      if (profileError) throw profileError;
      const { error: removeError } = await supabase.storage.from("profile-avatars").remove([path]);
      if (removeError) throw removeError;
      setPreview(null);
      router.refresh();
    } catch {
      setError(t("avatarFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid justify-items-center gap-2">
      <input
        ref={input}
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label={t("avatarChoose")}
        onChange={(event) => chooseFile(event.currentTarget.files?.[0])}
      />
      <button
        type="button"
        className={`${avatarClassName} group relative cursor-pointer overflow-hidden rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--primary)]`}
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label={t("avatarChoose")}
        title={t("avatarChoose")}
      >
        {preview ? (
          <Image src={preview} alt={t("avatarAlt")} width={164} height={164} unoptimized priority className="h-full w-full rounded-full object-cover" />
        ) : (
          <span>{fallback}</span>
        )}
        <span className="absolute inset-0 grid place-items-center rounded-full bg-black/0 text-white opacity-0 transition-all duration-200 group-hover:bg-black/40 group-hover:opacity-100 group-focus-visible:bg-black/40 group-focus-visible:opacity-100">
          <span className="rounded-full bg-black/45 px-3 py-1.5 text-[11px] font-semibold">{t("avatarChange")}</span>
        </span>
        <span className="absolute bottom-0 right-0 grid h-9 w-9 place-items-center rounded-full border-[3px] border-[var(--surface)] bg-[var(--primary)] text-white shadow-lg" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="1.8"><path d="M4 8.5h3l1.5-2h7L17 8.5h3v10H4z" strokeLinejoin="round"/><circle cx="12" cy="13.5" r="3.2"/></svg>
        </span>
      </button>
      {busy ? <p className="text-xs text-[var(--muted)]">{t("avatarUploading")}</p> : null}
      {preview && !busy ? <button className="text-xs font-medium text-[var(--muted)] underline-offset-4 hover:text-[var(--danger)] hover:underline" type="button" onClick={() => void remove()}>{t("avatarRemove")}</button> : null}
      {error ? <p className="max-w-48 text-center text-xs text-[var(--danger)]" role="alert">{error}</p> : null}

      {source && dimensions ? (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/65 p-4 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) closeCrop(); }}>
          <section className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl sm:p-6" role="dialog" aria-modal="true" aria-labelledby="avatar-crop-title">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div><h2 id="avatar-crop-title" className="text-base font-bold text-[var(--foreground)]">{t("avatarCropTitle")}</h2><p className="mt-1 text-xs text-[var(--muted)]">{t("avatarCropDescription")}</p></div>
              <button type="button" className="rounded-full p-2 text-[var(--muted)] hover:bg-[var(--surface-muted)]" onClick={closeCrop} disabled={busy} aria-label={t("avatarCancel")}>✕</button>
            </div>
            <div
              className="mx-auto h-72 w-72 max-w-full touch-none cursor-grab overflow-hidden rounded-full bg-black active:cursor-grabbing"
              onPointerDown={onDragStart}
              onPointerMove={onDragMove}
              onPointerUp={onDragEnd}
              onPointerCancel={onDragEnd}
            >
              <img
                ref={imageRef}
                src={source}
                alt={t("avatarCropPreview")}
                draggable={false}
                className="pointer-events-none max-w-none select-none"
                style={{ width: renderedWidth, height: renderedHeight, transform: `translate(${(CROP_SIZE - renderedWidth) / 2 + offset.x}px, ${(CROP_SIZE - renderedHeight) / 2 + offset.y}px)` }}
              />
            </div>
            <div className="mx-auto mt-5 max-w-xs">
              <div className="mb-2 flex justify-between text-xs text-[var(--muted)]"><label htmlFor="avatar-zoom">{t("avatarZoom")}</label><span>{zoom.toFixed(1)}×</span></div>
              <input id="avatar-zoom" className="w-full accent-[var(--primary)]" type="range" min="1" max="3" step="0.05" value={zoom} onChange={(event) => { setZoom(Number(event.target.value)); setOffset({ x: 0, y: 0 }); }} />
              <p className="mt-2 text-center text-[11px] text-[var(--muted)]">{t("avatarDragHint")}</p>
            </div>
            <div className="mt-6 flex gap-2">
              <button type="button" className="ui-button ui-button-secondary flex-1" onClick={closeCrop} disabled={busy}>{t("avatarCancel")}</button>
              <button type="button" className="ui-button ui-button-primary flex-1" onClick={() => void saveCrop()} disabled={busy}>{busy ? t("avatarUploading") : t("avatarSaveCrop")}</button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
