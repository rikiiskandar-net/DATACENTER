"use client";

import { useState } from "react";

export function BlogCodeCopy({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setFailed(false);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setFailed(true);
      setCopied(false);
      window.setTimeout(() => setFailed(false), 2400);
    }
  }

  return (
    <button type="button" className="blog-code-copy" onClick={copyCode}>
      {copied ? "Tersalin" : failed ? "Gagal menyalin" : "Salin kode"}
    </button>
  );
}
