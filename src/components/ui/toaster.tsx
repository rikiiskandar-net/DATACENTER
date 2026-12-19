"use client";

import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      closeButton
      richColors
      toastOptions={{
        classNames: {
          toast: "ui-toast",
          title: "ui-toast-title",
          description: "ui-toast-description",
        },
      }}
    />
  );
}
