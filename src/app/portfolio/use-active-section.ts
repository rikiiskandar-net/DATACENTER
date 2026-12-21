"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Distance from the viewport top (px) below the floating nav where a section counts as "current". */
const ACTIVATION_OFFSET = 160;
/** How long (ms) without scroll events before a programmatic jump counts as finished. */
const SETTLE_DELAY = 150;
/** Scrolling further than this (px) after a jump hands control back to the scroll-spy. */
const RELEASE_DISTANCE = 48;

/**
 * Scroll-spy: the active section is the last one (in document order) whose top edge has reached
 * the activation line, or the last section when the page is scrolled to the very bottom.
 * `ids` must be listed in document order.
 *
 * `select(id)` highlights a section the visitor explicitly chose (tab or nav click). The choice is
 * kept while the page scrolls there — even if short trailing sections stop it from reaching the
 * activation line — and released as soon as the visitor scrolls away on their own.
 */
export function useActiveSection(ids: readonly string[], initial: string) {
  const [active, setActive] = useState(initial);
  const pinned = useRef<{ settledY: number | null } | null>(null);
  const settleTimer = useRef(0);

  const armSettle = useCallback(() => {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => {
      if (pinned.current) pinned.current.settledY = window.scrollY;
    }, SETTLE_DELAY);
  }, []);

  const select = useCallback(
    (id: string) => {
      setActive(id);
      pinned.current = { settledY: null };
      armSettle();
    },
    [armSettle],
  );

  useEffect(() => {
    const compute = () => {
      const atPageBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      let current = atPageBottom ? ids[ids.length - 1] : ids[0];
      if (!atPageBottom) {
        for (const id of ids) {
          const element = document.getElementById(id);
          if (element && element.getBoundingClientRect().top <= ACTIVATION_OFFSET) current = id;
        }
      }
      setActive(current);
    };

    let frame = 0;
    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        compute();
      });
    };

    const onScroll = () => {
      const pin = pinned.current;
      if (pin) {
        if (pin.settledY === null) {
          armSettle(); // still travelling to the chosen section
          return;
        }
        if (Math.abs(window.scrollY - pin.settledY) < RELEASE_DISTANCE) return;
        pinned.current = null;
      }
      schedule();
    };

    schedule(); // pick up a restored scroll position on load
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", schedule);
      window.clearTimeout(settleTimer.current);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ids, armSettle]);

  return [active, select] as const;
}
