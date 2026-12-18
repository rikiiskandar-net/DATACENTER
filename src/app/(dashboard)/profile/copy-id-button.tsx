"use client";

import { useState } from "react";
import { CheckCircleIcon } from "@solar-icons/react/bold/check-circle";
import { CopyIcon } from "@solar-icons/react/linear/copy";
import { toast } from "sonner";

type CopyIdButtonProps = {
  value: string;
  className?: string;
};

/** One-click copy button for the administrator account ID. */
export function CopyIdButton({ value, className }: CopyIdButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success("Account ID copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy Account ID");
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={className}
      title="Copy full Account ID"
      aria-label="Copy full Account ID"
    >
      {copied ? <CheckCircleIcon size={14} /> : <CopyIcon size={14} />}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}
