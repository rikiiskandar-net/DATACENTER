"use client";

import { TooltipProvider } from "@/components/ui/tooltip";
import type { PropsWithChildren } from "react";

export function AppTooltipProvider({ children }: PropsWithChildren) {
  return <TooltipProvider delayDuration={350} skipDelayDuration={100}>{children}</TooltipProvider>;
}
