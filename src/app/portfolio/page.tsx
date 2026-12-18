"use client";

import { useRef, useState } from "react";
import { AltArrowLeftIcon } from "@solar-icons/react/linear/alt-arrow-left";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { FolderIcon } from "@solar-icons/react/linear/folder";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { GalleryIcon } from "@solar-icons/react/linear/gallery";
import { LinkIcon } from "@solar-icons/react/linear/link";
import { MapPointIcon } from "@solar-icons/react/linear/map-point";
import { MoonIcon } from "@solar-icons/react/linear/moon";
import { ShareIcon } from "@solar-icons/react/linear/share";
import { SunIcon } from "@solar-icons/react/linear/sun";
import { WidgetIcon } from "@solar-icons/react/linear/widget";

const projects = [
  {
    index: "01",
    name: "DATACENTER",
    category: "Digital Workspace Platform",
    status: "In development",
    tone: "blue",
    description: "A central workspace for personal productivity, digital tools, and system operations.",
    tags: ["Next.js", "Supabase", "TypeScript"],
  },
  {
    index: "02",
    name: "Dapur Arabella",
    category: "Small Business Platform",
    status: "Active",
    tone: "orange",
    description: "A digital storefront concept supporting a growing home-food business.",
    tags: ["Storefront", "UI/UX", "Web"],
  },
  {
    index: "03",
    name: "AI Experiments",
    category: "Research & Prototypes",
    status: "Ongoing",
    tone: "purple",
    description: "A collection of practical experiments with AI-assisted workflows and automation.",
    tags: ["AI", "Automation", "Prototypes"],
  },
];

const galleryRowOne = [
  { id: 1, title: "Workspace UI", tag: "Design", tone: "tone-blue" },
  { id: 2, title: "System Grid", tag: "Layout", tone: "tone-purple" },
  { id: 3, title: "Flat Icons", tag: "System", tone: "tone-green" },
  { id: 4, title: "Dark Mode", tag: "Theme", tone: "tone-slate" },
  { id: 5, title: "Typography", tag: "Scale", tone: "tone-orange" },
];

const galleryRowTwo = [
  { id: 6, title: "Vault Flow", tag: "Security", tone: "tone-green" },
  { id: 7, title: "Bento Cards", tag: "UI / UX", tone: "tone-blue" },
  { id: 8, title: "Mobile Nav", tag: "Responsive", tone: "tone-orange" },
  { id: 9, title: "Data Charts", tag: "Analytics", tone: "tone-purple" },
  { id: 10, title: "Micro Notes", tag: "Journal", tone: "tone-slate" },
];

const activityBars = [
  { day: "Mon", value: 64 },
  { day: "Tue", value: 82 },
  { day: "Wed", value: 55 },
  { day: "Thu", value: 94 },
  { day: "Fri", value: 76 },
  { day: "Sat", value: 48 },
  { day: "Sun", value: 70 },
];

const notes = [
  {
    date: "DEC 18, 2026",
    readTime: "4 MIN READ",
    title: "Build small, but build with intention.",
    summary: "Why a clear problem and a thoughtful first version matter more than a long feature list.",
  },
  {
    date: "DEC 12, 2026",
    readTime: "6 MIN READ",
    title: "Learning through the work itself.",
    summary: "Keeping curiosity practical: turning new ideas into experiments that can be tested.",
  },
];

export default function PortfolioPage() {
  const [dark, setDark] = useState(false);
  const [copied, setCopied] = useState(false);
  const galleryRef = useRef<HTMLDivElement>(null);

  function handleShare() {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function scrollGallery(direction: "prev" | "next") {
    if (!galleryRef.current) return;
    const offset = direction === "next" ? 320 : -320;
    galleryRef.current.scrollBy({ left: offset, behavior: "smooth" });
  }

  return (
    <main className={dark ? "portfolio-root theme-dark" : "portfolio-root"}>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="wordmark" href="#top" aria-label="Riki Iskandar home">
            <span className="wordmark-mark">RI</span>
            <span>
              riki<span className="wordmark-muted">iskandar</span>
            </span>
          </a>

          <nav className="top-links" aria-label="Main navigation">
            <a href="#projects">Projects</a>
            <a href="#gallery">Gallery</a>
            <a href="#about">About</a>
            <a href="#notes">Notes</a>
          </nav>

          <div className="top-actions">
            <button
              className="icon-btn"
              type="button"
              onClick={() => setDark((prev) => !prev)}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {dark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
            </button>
            <a className="btn-primary" href="mailto:hello@rikiiskandar.my.id">
              Say hello <AltArrowRightIcon size={16} />
            </a>
          </div>
        </div>
      </header>

      <div className="page-wrap" id="top">
        <section className="hero">
          <div className="hero-badges">
            <span className="availability-pill">
              <i /> Open to interesting ideas
            </span>
            <span className="meta-pill">
              <MapPointIcon size={14} /> Indonesia
            </span>
            <span className="meta-pill">
              <LinkIcon size={14} /> rikiiskandar.my.id
            </span>
          </div>

          <h1>
            Riki Iskandar — Independent Developer &amp; Digital Product Builder.
          </h1>
          <p className="hero-lead">
            Building calm, useful digital products with code, curiosity, and a little help from AI.
          </p>

          <div className="hero-actions">
            <a className="btn-primary" href="mailto:hello@rikiiskandar.my.id">
              Contact me <AltArrowRightIcon size={16} />
            </a>
            <a className="btn-secondary" href="#projects">
              Explore Projects
            </a>
            <button className="btn-secondary" type="button" onClick={handleShare}>
              <ShareIcon size={16} /> {copied ? "Link copied" : "Share"}
            </button>
          </div>
        </section>

        <section className="section" id="projects">
          <div className="section-head">
            <div>
              <span className="eyebrow">SELECTED WORK</span>
              <h2>Projects &amp; Creations</h2>
            </div>
            <span className="section-count">03 PROJECTS</span>
          </div>

          <div className="projects-grid">
            {projects.map((project) => (
              <article className="bento-card project-card" key={project.name}>
                <div className="project-top">
                  <span className={`flat-icon ${project.tone}`}>
                    <FolderIcon size={20} />
                  </span>
                  <span className="status-pill">{project.status}</span>
                </div>
                <span className="project-cat">{project.category}</span>
                <h3>{project.name}</h3>
                <p>{project.description}</p>
                <div className="tag-row">
                  {project.tags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="section" id="about">
          <div className="section-head">
            <div>
              <span className="eyebrow">BENTO OVERVIEW</span>
              <h2>About &amp; Workshop</h2>
            </div>
          </div>

          <div className="bento-grid">
            <article className="bento-card about-card">
              <div className="card-head">
                <span className="flat-icon blue">
                  <CodeIcon size={20} />
                </span>
                <div>
                  <h3>About me</h3>
                  <span>Independent Builder · Indonesia</span>
                </div>
              </div>
              <p className="about-copy">
                I enjoy turning ideas into practical digital products. Currently exploring full-stack web development, clean macOS-inspired interfaces, and AI-powered workflows.
              </p>
              <div className="toolkit-block">
                <span className="toolkit-label">TOOLKIT</span>
                <div className="tag-row">
                  <span>TypeScript</span>
                  <span>Next.js</span>
                  <span>React</span>
                  <span>Supabase</span>
                  <span>Tailwind CSS</span>
                  <span>AI Workflows</span>
                </div>
              </div>
            </article>

            <div className="bento-side">
              <article className="bento-card">
                <div className="card-head">
                  <span className="flat-icon green">
                    <WidgetIcon size={20} />
                  </span>
                  <div>
                    <h3>Currently Building</h3>
                    <span>DATACENTER · 2026</span>
                  </div>
                  <span className="live-pill">LIVE</span>
                </div>
                <div className="progress-wrap">
                  <div className="progress-label">
                    <span>Development progress</span>
                    <strong>74%</strong>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: "74%" }} />
                  </div>
                </div>
              </article>

              <article className="bento-card">
                <div className="card-head">
                  <span className="flat-icon purple">
                    <GalleryIcon size={20} />
                  </span>
                  <div>
                    <h3>Weekly Build Activity</h3>
                    <span>macOS Flat Chart</span>
                  </div>
                </div>
                <div className="macos-chart" aria-label="Weekly build activity chart">
                  {activityBars.map((bar) => (
                    <div className="chart-col" key={bar.day}>
                      <div className="chart-bar-bg">
                        <div className="chart-bar-fill" style={{ height: `${bar.value}%` }} />
                      </div>
                      <span>{bar.day}</span>
                    </div>
                  ))}
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="section" id="gallery">
          <div className="section-head">
            <div>
              <span className="eyebrow">VISUAL SCRAPBOOK</span>
              <h2>Minimalist Zigzag Gallery</h2>
            </div>
            <div className="gallery-controls">
              <button
                type="button"
                className="icon-btn"
                onClick={() => scrollGallery("prev")}
                aria-label="Scroll gallery left"
              >
                <AltArrowLeftIcon size={18} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => scrollGallery("next")}
                aria-label="Scroll gallery right"
              >
                <AltArrowRightIcon size={18} />
              </button>
            </div>
          </div>

          <div className="gallery-slider" ref={galleryRef}>
            <div className="gallery-row">
              {galleryRowOne.map((item) => (
                <article className="gallery-tile" key={item.id}>
                  <div className={`gallery-thumb ${item.tone}`}>
                    <span>0{item.id}</span>
                  </div>
                  <div className="gallery-meta">
                    <strong>{item.title}</strong>
                    <span>{item.tag}</span>
                  </div>
                </article>
              ))}
            </div>
            <div className="gallery-row gallery-row-zigzag">
              {galleryRowTwo.map((item) => (
                <article className="gallery-tile" key={item.id}>
                  <div className={`gallery-thumb ${item.tone}`}>
                    <span>{item.id === 10 ? "10" : `0${item.id}`}</span>
                  </div>
                  <div className="gallery-meta">
                    <strong>{item.title}</strong>
                    <span>{item.tag}</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="notes">
          <div className="section-head">
            <div>
              <span className="eyebrow">JOURNAL</span>
              <h2>Notes &amp; Perspectives</h2>
            </div>
          </div>

          <div className="notes-grid">
            {notes.map((note) => (
              <article className="bento-card note-card" key={note.title}>
                <div className="note-meta">
                  <DocumentTextIcon size={16} />
                  <span>{note.date} · {note.readTime}</span>
                </div>
                <h3>{note.title}</h3>
                <p>{note.summary}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="portfolio-footer">
          <span>© 2026 Riki Iskandar</span>
          <div className="footer-links">
            <a href="https://github.com/rikiiskandar-net" target="_blank" rel="noreferrer">GitHub</a>
            <a href="mailto:hello@rikiiskandar.my.id">Email</a>
          </div>
        </footer>
      </div>
    </main>
  );
}
