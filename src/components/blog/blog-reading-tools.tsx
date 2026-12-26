"use client";

import { useEffect, useState } from "react";

export function BlogReadingTools({ title }: { title: string }) {
  const [progress, setProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const [shareMessage, setShareMessage] = useState("");

  useEffect(() => {
    let frame = 0;

    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const articleBody = document.querySelector<HTMLElement>(".blog-article-body");
        if (!articleBody) {
          setProgress(0);
          return;
        }

        const rect = articleBody.getBoundingClientRect();
        const nextProgress = rect.height > 0
          ? ((window.innerHeight - rect.top) / rect.height) * 100
          : 0;
        setProgress(Math.min(100, Math.max(0, nextProgress)));
      });
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setShareMessage("Tautan berhasil disalin.");
      window.setTimeout(() => setCopied(false), 2200);
      window.setTimeout(() => setShareMessage(""), 2600);
    } catch {
      setShareMessage("Browser tidak mengizinkan penyalinan tautan.");
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title, url: window.location.href });
      } catch {
        // User cancellation is expected and should not be shown as an error.
      }
      return;
    }
    await copyLink();
  }

  return (
    <>
      <div className="blog-reading-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${progress / 100})` }} />
      </div>
      <div className="blog-reading-tools" aria-label="Aksi artikel">
        <span aria-live="off">{Math.round(progress)}% dibaca</span>
        <div>
          <button type="button" onClick={share}>Bagikan</button>
          <button type="button" onClick={copyLink}>{copied ? "Tersalin" : "Salin tautan"}</button>
        </div>
        <span className="blog-reading-tools-status" role="status" aria-live="polite">
          {shareMessage}
        </span>
      </div>
    </>
  );
}
