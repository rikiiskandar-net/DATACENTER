"use client";

import { useEffect, useState } from "react";
import type { BlogHeading } from "@/lib/blog/content-renderer";

export function BlogTableOfContents({ headings }: { headings: BlogHeading[] }) {
  const [activeId, setActiveId] = useState(headings[0]?.id ?? "");
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    const compactViewport = window.matchMedia("(max-width: 900px)");
    const syncViewport = () => setExpanded(!compactViewport.matches);
    syncViewport();
    compactViewport.addEventListener("change", syncViewport);

    const targets = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((element): element is HTMLElement => element instanceof HTMLElement);

    const observer = typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver((entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          if (visible[0]) setActiveId(visible[0].target.id);
        }, { rootMargin: "-18% 0px -68% 0px", threshold: 0 });

    targets.forEach((target) => observer?.observe(target));

    return () => {
      compactViewport.removeEventListener("change", syncViewport);
      observer?.disconnect();
    };
  }, [headings]);

  return (
    <aside className={`blog-toc${expanded ? " is-expanded" : " is-collapsed"}`}>
      <button
        className="blog-toc-toggle"
        type="button"
        aria-expanded={expanded}
        aria-controls="blog-article-toc-list"
        onClick={() => setExpanded((current) => !current)}
      >
        <span>Di artikel ini</span>
        <small>{headings.length} bagian</small>
        <i aria-hidden="true">{expanded ? "−" : "+"}</i>
      </button>
      {expanded ? (
        <nav id="blog-article-toc-list" aria-label="Daftar isi artikel">
          {headings.map((heading) => {
            const isActive = activeId === heading.id;
            return (
              <a
                key={heading.id}
                href={`#${heading.id}`}
                className={`blog-toc-level-${heading.level}${isActive ? " is-active" : ""}`}
                aria-current={isActive ? "location" : undefined}
                onClick={() => {
                  setActiveId(heading.id);
                  if (window.matchMedia("(max-width: 900px)").matches) setExpanded(false);
                }}
              >
                {heading.text}
              </a>
            );
          })}
        </nav>
      ) : null}
    </aside>
  );
}
