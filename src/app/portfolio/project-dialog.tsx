"use client";

import { useEffect, useRef } from "react";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { PortfolioImage } from "./portfolio-image";
import type { Project } from "./portfolio-types";

type Props = {
  project: Project | null;
  /** Called after the dialog has closed (Escape, backdrop click, or a close button). */
  onClose: () => void;
};

/**
 * Project details in a native modal <dialog>: the browser provides the focus trap, Escape handling,
 * inert background and top-layer stacking. Scroll locking lives in portfolio.css.
 */
export function ProjectDialog({ project, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (project && dialog && !dialog.open) dialog.showModal();
  }, [project]);

  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      className="project-modal"
      aria-labelledby="project-modal-title"
      onClose={onClose}
      onClick={(event) => {
        // Only the ::backdrop (outside the padded body) targets the dialog element itself.
        if (event.target === event.currentTarget) close();
      }}
    >
      {project ? (
        <div className="project-modal-body">
          <header className="project-modal-head">
            <div>
              <span className="project-modal-meta">
                {project.number} · {project.type} · {project.status}
              </span>
              <h2 id="project-modal-title">{project.name}</h2>
            </div>
            <button type="button" onClick={close} aria-label="Tutup detail project">
              ×
            </button>
          </header>

          {project.imageUrl ? (
            <div className="project-modal-media">
              <PortfolioImage
                src={project.imageUrl}
                alt={project.name}
                fill
                sizes="(max-width: 600px) 100vw, 560px"
                className="cover-fit"
              />
            </div>
          ) : null}

          <p className="project-modal-desc">{project.description}</p>

          {project.stack.length > 0 ? (
            <ul className="project-modal-stack" aria-label="Teknologi">
              {project.stack.map((tech) => (
                <li key={tech}>{tech}</li>
              ))}
            </ul>
          ) : null}

          <footer className="project-modal-foot">
            <button type="button" className="project-modal-close" onClick={close}>
              Tutup
            </button>
            {project.href ? (
              <a className="project-modal-link" href={project.href} target="_blank" rel="noreferrer">
                Buka Project <AltArrowRightIcon size={16} />
              </a>
            ) : null}
          </footer>
        </div>
      ) : null}
    </dialog>
  );
}
