"use client";

import { useFormStatus } from "react-dom";

type SubmitButtonProps = {
  label: string;
  pendingLabel?: string;
  className?: string;
};

/** Form submit button with automatic pending state via useFormStatus. */
export function SubmitButton({ label, pendingLabel = "Saving...", className }: SubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <button
      className={className ?? "ui-button ui-button-primary"}
      type="submit"
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
