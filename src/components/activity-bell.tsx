"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BellIcon } from "@solar-icons/react/linear/bell";
import { getRecentActivity, type ActivityItem } from "@/app/actions/activity";

const LAST_SEEN_KEY = "datacenter.notifications.lastSeenAt";

function formatAction(action: string) {
  return action.replaceAll(".", " · ").replaceAll("_", " ");
}

function formatTime(iso: string) {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ActivityBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [hasUnread, setHasUnread] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    getRecentActivity().then((rows) => {
      if (!active) return;
      setItems(rows);
      setLoaded(true);
      if (rows.length > 0) {
        const lastSeen = window.localStorage.getItem(LAST_SEEN_KEY);
        if (!lastSeen || new Date(rows[0].created_at).getTime() > new Date(lastSeen).getTime()) {
          setHasUnread(true);
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next && items.length > 0) {
      window.localStorage.setItem(LAST_SEEN_KEY, items[0].created_at);
      setHasUnread(false);
    }
  }

  return (
    <div className="activity-bell-wrap" ref={wrapRef}>
      <button
        type="button"
        className="icon-button activity-bell-btn"
        onClick={toggleOpen}
        aria-label="Aktivitas terbaru"
        aria-expanded={open}
        title="Aktivitas terbaru"
      >
        <BellIcon size={18} />
        {hasUnread ? <span className="activity-bell-dot" aria-hidden="true" /> : null}
      </button>

      {open ? (
        <div className="activity-popover" role="dialog" aria-label="Aktivitas terbaru">
          <div className="activity-popover-head">
            <strong>Aktivitas Terbaru</strong>
            <Link href="/audit-logs" onClick={() => setOpen(false)}>
              Lihat semua
            </Link>
          </div>
          <div className="activity-popover-list">
            {!loaded ? (
              <p className="activity-popover-empty">Memuat aktivitas…</p>
            ) : items.length === 0 ? (
              <p className="activity-popover-empty">Belum ada aktivitas tercatat.</p>
            ) : (
              items.map((item) => (
                <div className="activity-popover-item" key={item.id}>
                  <span
                    className={`activity-outcome ${item.outcome === "success" ? "is-success" : "is-error"}`}
                    aria-hidden="true"
                  />
                  <div className="activity-popover-copy">
                    <strong>{formatAction(item.action)}</strong>
                    <span>
                      {item.resource_type} · {formatTime(item.created_at)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
