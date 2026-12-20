"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import Image from "next/image";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { FolderIcon } from "@solar-icons/react/linear/folder";
import { GalleryIcon } from "@solar-icons/react/linear/gallery";
import { MapPointIcon } from "@solar-icons/react/linear/map-point";
import { MoonIcon } from "@solar-icons/react/linear/moon";
import { ShareIcon } from "@solar-icons/react/linear/share";
import { SunIcon } from "@solar-icons/react/linear/sun";
import { UserIcon } from "@solar-icons/react/linear/user";
import { detectSocialPlatform, SocialIcon } from "@/components/social-icons";

type Project = {
  number: string;
  name: string;
  type: string;
  status: string;
  description: string;
  stack: string[];
  className: string;
  mark: string;
  href?: string;
  imageUrl?: string;
};

type Journey = { date: string; title: string; description: string; type: string; imageUrl?: string };
type Gallery = { number: string; title: string; caption: string; style: string; symbol: string; imageUrl?: string };
type Journal = { title: string; excerpt: string; slug: string; imageUrl?: string };
type Profile = {
  name: string;
  headline: string;
  bio: string;
  email: string;
  github: string;
  location: string;
  avatarUrl?: string;
  coverUrl?: string;
  socials: { label: string; url: string }[];
};

type Props = {
  projects: Project[];
  journey: Journey[];
  gallery: Gallery[];
  journal: Journal[];
  profile: Profile;
};

const initials = (s: string) =>
  s
    .trim()
    .split(/\s+/)
    .map((x) => x[0] || "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

const palette = [
  "linear-gradient(135deg,#4285f4,#5ac8fa)",
  "linear-gradient(135deg,#ea4335,#ff9500)",
  "linear-gradient(160deg,#34a853,#5ac8fa)",
  "linear-gradient(135deg,#fbbc04,#ff9500)",
  "linear-gradient(135deg,#af52de,#4285f4)",
  "linear-gradient(135deg,#1d1d1f,#4285f4)",
];

export default function PortfolioPage({ projects, journey, gallery, journal, profile }: Props) {
  const [dark, setDark] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState("Project");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);

  useEffect(() => {
    if (!selectedProject) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedProject(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedProject]);

  async function share() {
    try {
      if (navigator.share) {
        await navigator.share({ title: profile.name, url: location.href });
      } else {
        await navigator.clipboard.writeText(location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      }
    } catch {
      // Ignore user-cancelled share sheet
    }
  }

  function go(id: string, label: string) {
    setTab(label);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const socials = profile.socials || [];

  return (
    <main className={dark ? "agent-portfolio dark" : "agent-portfolio"} id="home">
      <nav className="agent-nav" aria-label="Navigasi utama">
        <span className="agent-logo" aria-hidden="true">
          <i /><i /><i /><i />
        </span>
        <a className="current" href="#home">Beranda</a>
        <a href="#work">Project</a>
        <a href="#gallery">Galeri</a>
        <a href="#about">Tentang</a>
        <button type="button" onClick={() => go("contact", "Kontak")}>
          Ajak kerja sama
        </button>
      </nav>

      <header className="agent-cover">
        <div
          className="cover-bg"
          style={
            profile.coverUrl
              ? {
                  backgroundImage: `linear-gradient(115deg,rgba(26,115,232,.85),rgba(66,133,244,.8),rgba(90,200,250,.8),rgba(52,168,83,.8)),url(${profile.coverUrl})`,
                }
              : undefined
          }
        >
          <i /><i /><i />
        </div>
        <div className="agent-wrap cover-inner">
          <div className="cover-copy">
            <small><i /> Independent builder · {profile.location}</small>
            <h1>{profile.name}</h1>
            <p>{profile.headline}</p>
          </div>
        </div>
      </header>

      <div className="agent-wrap">
        <div className="agent-layout">
          <aside className="agent-side">
            <div className="profile-card">
              <div className="avatar">
                {profile.avatarUrl ? <Image src={profile.avatarUrl} alt={profile.name} width={112} height={112} unoptimized /> : <b>{initials(profile.name)}</b>}
                <i />
              </div>
              <h2>{profile.name}</h2>
              <strong className="role">{profile.headline}</strong>
              <p>{profile.bio}</p>
              <div className="location">
                <span><MapPointIcon size={14} /> {profile.location}</span>
                <span><CodeIcon size={14} /> Terus berkarya</span>
              </div>
              <div className="stats">
                <div><b>{projects.length}</b><small>Project</small></div>
                <div><b>{gallery.length}</b><small>Galeri</small></div>
                <div><b>{journey.length}</b><small>Catatan</small></div>
              </div>
              <div className="actions">
                <a href={`mailto:${profile.email}`}>
                  Ajak kerja sama <AltArrowRightIcon size={16} />
                </a>
                <button type="button" onClick={share}>
                  <ShareIcon size={16} />
                  {copied ? "Tautan tersalin" : "Bagikan profil"}
                </button>
              </div>
              <div className="chips">
                <span>Web Development</span>
                <span>Produk Digital</span>
                <span>AI Workflow</span>
                <span>Eksperimen</span>
              </div>
              <div className="socials">
                {socials.map((s) => (
                  <a key={s.url} href={s.url} target="_blank" rel="noreferrer" aria-label={s.label} title={s.label}>
                    <SocialIcon platform={detectSocialPlatform(`${s.label} ${s.url}`)} size={18} />
                  </a>
                ))}
              </div>
            </div>
          </aside>

          <section className="agent-content">
            <nav className="tabs" aria-label="Navigasi bagian portfolio">
              <a href="#work" className={tab === "Project" ? "active" : ""} onClick={() => setTab("Project")}>
                <FolderIcon size={15} /> Project
              </a>
              <a href="#gallery" className={tab === "Galeri" ? "active" : ""} onClick={() => setTab("Galeri")}>
                <GalleryIcon size={15} /> Galeri
              </a>
              <a href="#about" className={tab === "Tentang" ? "active" : ""} onClick={() => setTab("Tentang")}>
                <UserIcon size={15} /> Tentang
              </a>
              <a href="#journal" className={tab === "Jurnal" ? "active" : ""} onClick={() => setTab("Jurnal")}>
                <DocumentTextIcon size={15} /> Jurnal
              </a>
              <button type="button" className="theme" aria-label="Ganti tema" onClick={() => setDark(!dark)}>
                {dark ? <SunIcon size={17} /> : <MoonIcon size={17} />}
              </button>
            </nav>

            <section className="agent-section" id="work">
              <div className="section-head">
                <h2>Project pilihan</h2>
                <span>{projects.length} karya</span>
              </div>
              <div className="bento">
                {projects.map((p, i) => (
                  <article
                    className={`tile tile-${i}`}
                    key={p.name}
                    style={{ background: palette[i % palette.length], cursor: "pointer" } as CSSProperties}
                    onClick={() => setSelectedProject(p)}
                  >
                    {p.imageUrl ? <Image src={p.imageUrl} alt={p.name} fill unoptimized style={{ objectFit: "cover" }} /> : <span className="tile-mark">{p.mark}</span>}
                    <small>{p.number}</small>
                    {p.href ? (
                      <a
                        className="open"
                        href={p.href}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Buka ${p.name}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <AltArrowRightIcon size={15} />
                      </a>
                    ) : null}
                    <div>
                      <b>{p.name}</b>
                      <span>{p.type} · {p.status}</span>
                      {p.description ? <p className="tile-description">{p.description}</p> : null}
                      {p.stack.length ? <div className="tile-stack">{p.stack.slice(0, 4).map((item) => <small key={item}>{item}</small>)}</div> : null}
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="agent-section" id="gallery">
              <div className="section-head">
                <h2>Galeri</h2>
                <span>Catatan visual</span>
              </div>
              <div className="reel">
                {gallery.map((g, i) => (
                  <article key={g.number} style={{ background: palette[i % palette.length] }}>
                    {g.imageUrl ? <Image src={g.imageUrl} alt={g.title} fill unoptimized style={{ objectFit: "cover" }} /> : <i><GalleryIcon size={20} /></i>}
                    <div>
                      <b>{g.title}</b>
                      <small>{g.caption}</small>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="agent-section" id="journey">
              <div className="section-head">
                <h2>Perjalanan berkarya</h2>
                <span>Belajar sambil membangun</span>
              </div>
              <div className="journey">
                {journey.map((j, i) => (
                  <article key={j.title}>
                    <b>0{i + 1}</b>
                    <div>
                      <small>{j.date} · {j.type}</small>
                      <h3>{j.title}</h3>
                      <p>{j.description}</p>
                      {j.imageUrl ? <img className="journey-image" src={j.imageUrl} alt={j.title} loading="lazy" /> : null}
                    </div>
                    <AltArrowRightIcon size={18} />
                  </article>
                ))}
              </div>
            </section>

            <section className="agent-section about" id="about">
              <div>
                <small>TENTANG SAYA</small>
                <h2>Rasa ingin tahu adalah titik awal.</h2>
              </div>
              <p>{profile.bio}</p>
            </section>

            <section className="agent-section" id="journal">
              <div className="section-head">
                <h2>Catatan &amp; jurnal</h2>
                <span>Ide dan proses</span>
              </div>
              {journal.length ? (
                <div className="journal">
                  {journal.map((j) => (
                    <article key={j.slug}>
                      {j.imageUrl ? <img className="journal-image" src={j.imageUrl} alt={j.title} loading="lazy" /> : null}
                      <b>{j.title}</b>
                      <p>{j.excerpt}</p>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="empty">
                  <b>Ruang jurnal sedang disiapkan</b>
                  <p>Catatan, ide, dan hal-hal yang dipelajari akan muncul di sini.</p>
                </div>
              )}
            </section>

            <section className="agent-section contact" id="contact">
              <div>
                <small>ADA IDE ATAU PROYEK?</small>
                <h2>Mari buat sesuatu yang bermanfaat.</h2>
                {socials.length > 0 ? (
                  <div className="contact-socials">
                    {socials.map((s) => (
                      <a key={s.url} href={s.url} target="_blank" rel="noreferrer" aria-label={s.label} title={s.label}>
                        <SocialIcon platform={detectSocialPlatform(`${s.label} ${s.url}`)} size={18} />
                        <span>{s.label}</span>
                      </a>
                    ))}
                  </div>
                ) : null}
              </div>
              <a className="contact-cta" href={`mailto:${profile.email}`}>
                Hubungi saya <AltArrowRightIcon size={16} />
              </a>
            </section>

            <footer className="agent-footer">
              <b>{initials(profile.name)}.</b>
              <span>Dibuat dengan rasa ingin tahu oleh {profile.name}.</span>
              <a href="#home">Kembali ke atas</a>
            </footer>
          </section>
        </div>
      </div>

      {selectedProject ? (
        <div
          className="project-modal-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedProject(null);
          }}
        >
          <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="project-modal-title">
            <header className="project-modal-head">
              <div>
                <span className="project-modal-meta">
                  {selectedProject.number} · {selectedProject.type} · {selectedProject.status}
                </span>
                <h2 id="project-modal-title">{selectedProject.name}</h2>
              </div>
              <button type="button" onClick={() => setSelectedProject(null)} aria-label="Tutup detail project">
                ×
              </button>
            </header>
            {selectedProject.imageUrl ? (
              <div className="project-modal-media">
                <Image src={selectedProject.imageUrl} alt={selectedProject.name} fill unoptimized style={{ objectFit: "cover" }} />
              </div>
            ) : null}
            <p className="project-modal-desc">{selectedProject.description}</p>
            {selectedProject.stack.length > 0 ? (
              <div className="project-modal-stack">
                {selectedProject.stack.map((tech) => (
                  <span key={tech}>{tech}</span>
                ))}
              </div>
            ) : null}
            <footer className="project-modal-foot">
              <button type="button" className="project-modal-close" onClick={() => setSelectedProject(null)}>
                Tutup
              </button>
              {selectedProject.href ? (
                <a className="project-modal-link" href={selectedProject.href} target="_blank" rel="noreferrer">
                  Buka Project <AltArrowRightIcon size={16} />
                </a>
              ) : null}
            </footer>
          </section>
        </div>
      ) : null}
    </main>
  );
}
