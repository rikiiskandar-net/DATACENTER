"use client";

import { useEffect } from "react";
import { toast } from "sonner";

type ProfileToastProps = {
  noticeMessage?: string | null;
  errorMessage?: string | null;
};

/** Triggers a Sonner toast notification for profile server action feedback. */
export function ProfileToast({ noticeMessage, errorMessage }: ProfileToastProps) {
  useEffect(() => {
    if (noticeMessage) {
      toast.success(noticeMessage);
    }
  }, [noticeMessage]);

  useEffect(() => {
    if (errorMessage) {
      toast.error(errorMessage);
    }
  }, [errorMessage]);

  return null;
}
