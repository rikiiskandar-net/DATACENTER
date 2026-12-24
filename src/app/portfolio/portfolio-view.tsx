"use client";

import Link from "next/link";

import { useCallback, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { useTheme } from "next-themes";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { LinkIcon } from "@solar-icons/react/linear/link";
import { GalleryIcon } from "@solar-icons/react/linear/gallery";
import { MapPointIcon } from "@solar-icons/react/linear/map-point";
import { MoonIcon } from "@solar-icons/react/linear/moon";
import { ShareIcon } from "@solar-icons/react/linear/share";
import { SunIcon } from "@solar-icons/react/linear/sun";
import { detectSocialPlatform, SocialIcon } from "@/components/social-icons";
import { PortfolioImage } from "./portfolio-image";
import { ProjectDialog } from "./project-dialog";
import type { PortfolioViewModel, Project } from "./portfolio-types";
import { useActiveSection } from "./use-active-section";

const initials = (value: string) =>
  value
    .trim()
    .split(/\s+/)
    .map((part) => part[0] || "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

const pad = (index: number) => String(index + 1).padStart(2, "0");

const PALETTE = [
  "linear-gradient(135deg,#4285f4,#5ac8fa)",
  "linear-gradient(135deg,#ea4335,#ff9500)",
  "linear-gradient(160deg,#34a853,#5ac8fa)",
  "linear-gradient(135deg,#fbbc04,#ff9500)",
  "linear-gradient(135deg,#af52de,#4285f4)",
  "linear-gradient(135deg,#1d1d1f,#4285f4)",
];

/** Sections tracked by the scroll-spy; "top" is the hero cover. */
const SPY_IDS = ["top", "work", "gallery", "about", "journal"] as const;

export default function PortfolioView({ projects, journey, gallery, journal, profile }: PortfolioViewModel) {
  const { resolvedTheme, setTheme } = useTheme();
  const [copied, setCopied] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [activeSection, selectSection] = useActiveSection(SPY_IDS, "top");
  const dialogTrigger = useRef<HTMLElement | null>(null);

  const openProject = useCallback((project: Project, trigger: HTMLElement) => {
    dialogTrigger.current = trigger;
    setSelectedProject(project);
  }, []);

  const closeProject = useCallback(() => {
    setSelectedProject(null);
    dialogTrigger.current?.focus();
  }, []);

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
      // Ignore a dismissed share sheet or a denied clipboard permission.
    }
  }

  const socials = profile.socials;
  const navCurrent = (id: string) => (activeSection === id ? "current" : undefined);
  // At the very top the tab bar keeps "Project" highlighted, as it sits directly above that section.
  const tabSection = activeSection === "top" ? "work" : activeSection;
  const tabState = (id: string) => ({
    className: tabSection === id ? "active" : undefined,
    "aria-current": tabSection === id ? ("location" as const) : undefined,
    onClick: () => selectSection(id),
  });

  return (
    <main className="agent-portfolio" id="home">
      <nav className="agent-nav" aria-label="Navigasi utama">
        <span className="agent-logo" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        <a className={navCurrent("top")} href="#home" aria-current={activeSection === "top" ? "location" : undefined}>
          Beranda
        </a>
        <a className={navCurrent("work")} href="#work" onClick={() => selectSection("work")}>
          Project
        </a>
        <a className={navCurrent("gallery")} href="#gallery" onClick={() => selectSection("gallery")}>
          Galeri
        </a>
        <a className={navCurrent("about")} href="#about" onClick={() => selectSection("about")}>
          Tentang
        </a>
        <Link href="/blog">Blog</Link>
        <button type="button" onClick={() => document.getElementById("contact")?.scrollIntoView({ block: "start" })}>
          Hubungi saya
        </button>
        <button
          type="button"
          className="theme nav-theme-btn"
          aria-label="Ganti tema"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
        >
          <SunIcon size={16} className="icon-sun" />
          <MoonIcon size={16} className="icon-moon" />
        </button>
      </nav>

      <header className="agent-cover" id="top">
        <div className="cover-bg">
          {profile.coverUrl ? (
            <>
              <PortfolioImage src={profile.coverUrl} alt="" fill priority sizes="100vw" className="cover-img" />
              <span className="cover-tint" aria-hidden="true" />
            </>
          ) : null}
          <i />
          <i />
          <i />
        </div>
        <div className="agent-wrap cover-inner">
          <div className="cover-copy">
            <small>
              <i /> Independent builder · {profile.location}
            </small>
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
                {profile.avatarUrl ? (
                  <PortfolioImage src={profile.avatarUrl} alt={profile.name} width={112} height={112} priority />
                ) : (
                  <b>{initials(profile.name)}</b>
                )}
                <i />
              </div>
              <h2>{profile.name}</h2>
              <strong className="role">{profile.headline}</strong>
              <p>{profile.bio}</p>
              <div className="location">
                <span>
                  <MapPointIcon size={14} /> {profile.location}
                </span>
                <span>
                  <CodeIcon size={14} /> {profile.tagline}
                </span>
              </div>
              <div className="stats">
                <div>
                  <b>{projects.length}</b>
                  <small>Project</small>
                </div>
                <div>
                  <b>{gallery.length}</b>
                  <small>Galeri</small>
                </div>
                <div>
                  <b>{journey.length}</b>
                  <small>Catatan</small>
                </div>
              </div>
              <div className="actions">
                <a href={`mailto:${profile.email}`}>
                  Hubungi saya <AltArrowRightIcon size={16} />
                </a>
                <button type="button" onClick={share}>
                  <ShareIcon size={16} />
                  {copied ? "Tautan tersalin" : "Bagikan profil"}
                </button>
              </div>
              <div className="chips">
                {profile.skills.map((skill) => (
                  <span key={skill}>{skill}</span>
                ))}
              </div>
              <div className="socials">
                {socials.map((social) => {
                  const platform = detectSocialPlatform(`${social.label} ${social.url}`);
                  return (
                    <a
                      key={social.url}
                      href={social.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={social.label}
                      title={social.label}
                      data-platform={platform}
                    >
                      <SocialIcon platform={platform} size={20} />
                    </a>
                  );
                })}
              </div>
            </div>
          </aside>

          <section className="agent-content">
            <div className="social-pill-bar" aria-label="Tautan media sosial">
              <button
                type="button"
                className="social-pill-trigger"
                onClick={share}
                aria-label={copied ? "Tautan tersalin" : "Bagikan profil"}
                title={copied ? "Tautan tersalin" : "Bagikan profil"}
              >
                <ShareIcon size={17} />
              </button>
              <div className="social-pill-list">
                {socials.map((s) => {
                  const platform = detectSocialPlatform(`${s.label} ${s.url}`);
                  return (
                    <a
                      key={s.url}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={s.label}
                      title={s.label}
                      data-platform={platform}
                    >
                      <SocialIcon platform={platform} size={18} />
                    </a>
                  );
                })}
                <button
                  type="button"
                  onClick={share}
                  aria-label={copied ? "Tautan tersalin" : "Salin tautan"}
                  title={copied ? "Tautan tersalin" : "Salin tautan"}
                >
                  <LinkIcon size={17} />
                </button>
              </div>
            </div>

            <section className="agent-section" id="work">
              <div className="section-head">
                <h2>Project pilihan</h2>
                <span>{projects.length} karya</span>
              </div>
              <div className="bento">
                {projects.map((project, index) => (
                  <article
                    className={`tile tile-${index}`}
                    key={`${project.number}-${project.name}`}
                    style={{ background: PALETTE[index % PALETTE.length] } as CSSProperties}
                  >
                    {project.imageUrl ? (
                      <PortfolioImage
                        src={project.imageUrl}
                        alt=""
                        fill
                        sizes="(max-width: 680px) 100vw, (max-width: 900px) 50vw, 600px"
                        className="cover-fit"
                      />
                    ) : (
                      <span className="tile-mark" aria-hidden="true">
                        {project.mark}
                      </span>
                    )}
                    <small>{project.number}</small>
                    <button
                      type="button"
                      className="tile-hit"
                      aria-haspopup="dialog"
                      aria-label={`Lihat detail ${project.name}`}
                      onClick={(event) => openProject(project, event.currentTarget)}
                    />
                    {project.href ? (
                      <a className="open" href={project.href} target="_blank" rel="noreferrer" aria-label={`Buka ${project.name}`}>
                        <AltArrowRightIcon size={15} />
                      </a>
                    ) : null}
                    <div>
                      <b>{project.name}</b>
                      <span>
                        {project.type} · {project.status}
                      </span>
                      {project.description ? <p className="tile-description">{project.description}</p> : null}
                      {project.stack.length ? (
                        <div className="tile-stack">
                          {project.stack.slice(0, 4).map((item) => (
                            <small key={item}>{item}</small>
                          ))}
                        </div>
                      ) : null}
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
                {gallery.map((item, index) => (
                  <article key={`${item.number}-${item.title}`} style={{ background: PALETTE[index % PALETTE.length] }}>
                    {item.imageUrl ? (
                      <PortfolioImage
                        src={item.imageUrl}
                        alt={item.title}
                        fill
                        sizes="(max-width: 680px) 145px, (max-width: 900px) 50vw, 33vw"
                        className="cover-fit"
                      />
                    ) : (
                      <i aria-hidden="true">
                        <GalleryIcon size={20} />
                      </i>
                    )}
                    <div>
                      <b>{item.title}</b>
                      <small>{item.caption}</small>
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
                {journey.map((entry, index) => (
                  <article key={`${entry.title}-${index}`}>
                    <b>{pad(index)}</b>
                    <div>
                      <small>
                        {entry.date} · {entry.type}
                      </small>
                      <h3>{entry.title}</h3>
                      <p>{entry.description}</p>
                      {entry.imageUrl ? (
                        <div className="journey-image">
                          <PortfolioImage src={entry.imageUrl} alt={entry.title} fill sizes="120px" className="cover-fit" />
                        </div>
                      ) : null}
                    </div>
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
                  {journal.map((entry) => (
                    <article key={entry.slug}>
                      {entry.imageUrl ? (
                        <div className="journal-image">
                          <PortfolioImage
                            src={entry.imageUrl}
                            alt={entry.title}
                            fill
                            sizes="(max-width: 680px) 100vw, 50vw"
                            className="cover-fit"
                          />
                        </div>
                      ) : null}
                      <b>{entry.title}</b>
                      <p>{entry.excerpt}</p>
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
                    {socials.map((social) => (
                      <a key={social.url} href={social.url} target="_blank" rel="noreferrer" aria-label={social.label} title={social.label}>
                        <SocialIcon platform={detectSocialPlatform(`${social.label} ${social.url}`)} size={18} />
                        <span>{social.label}</span>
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

      <ProjectDialog project={selectedProject} onClose={closeProject} />
    </main>
  );
}
