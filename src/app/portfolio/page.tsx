"use client";

import { useState } from "react";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { ArrowUpRightIcon } from "@solar-icons/react/linear/arrow-up-right";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { GithubIcon } from "@solar-icons/react/linear/github";
import { MoonIcon } from "@solar-icons/react/linear/moon";
import { ShareIcon } from "@solar-icons/react/linear/share";
import { SunIcon } from "@solar-icons/react/linear/sun";
import { WidgetIcon } from "@solar-icons/react/linear/widget";

const projects = [
  { number: "01", name: "DATACENTER", type: "Digital workspace platform", status: "In development", description: "A personal operations hub bringing digital tools, documents, and everyday workflows into one connected workspace.", stack: ["Next.js", "TypeScript", "Supabase"], className: "project-featured", mark: "DC", href: "https://datacenter.rikiiskandar.my.id" },
  { number: "02", name: "Dapur Arabella", type: "Digital business platform", status: "Active project", description: "Building a practical digital storefront and online presence for a growing home-food business.", stack: ["E-commerce", "Web", "Business"], className: "", mark: "DA" },
  { number: "03", name: "AI Experiments", type: "Research & prototypes", status: "Ongoing exploration", description: "Small experiments with AI-assisted development, automation, and tools that solve practical problems.", stack: ["AI", "Automation", "Prototyping"], className: "", mark: "AI" },
];

const journey = [
  { date: "NOW", title: "Building DATACENTER", description: "Developing a connected workspace with a focus on useful tools, reliable foundations, and thoughtful interface design.", type: "Building" },
  { date: "ONGOING", title: "Growing a digital business", description: "Exploring how a small home-food business can use a better digital presence, clear information, and simple online workflows.", type: "Business" },
  { date: "ALWAYS", title: "Learning by making", description: "Turning curiosity into small experiments, testing ideas, and learning through real projects.", type: "Learning" },
];

const gallery = [
  { number: "01", title: "Interface studies", caption: "Exploring calm, useful layouts.", style: "gallery-blue", symbol: "⌘" },
  { number: "02", title: "Systems thinking", caption: "Making complex workflows clearer.", style: "gallery-green", symbol: "◫" },
  { number: "03", title: "Small experiments", caption: "Ideas become prototypes.", style: "gallery-yellow", symbol: "✳" },
  { number: "04", title: "Product details", caption: "The little things matter.", style: "gallery-lilac", symbol: "＋" },
];

export default function PortfolioPage() {
  const [dark, setDark] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    try {
      if (navigator.share) await navigator.share({ title: "Riki Iskandar", url: window.location.href });
      else {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      }
    } catch {
      // Sharing can be dismissed by the visitor.
    }
  }

  return (
    <main className={dark ? "portfolio-root theme-dark" : "portfolio-root"}>
      <header className="site-header">
        <div className="header-inner">
          <a className="brand" href="#home" aria-label="Riki Iskandar, home">
            <span className="brand-monogram">RI</span>
            <span>rikiiskandar<span className="brand-period">.</span></span>
          </a>
          <nav className="main-nav" aria-label="Main navigation">
            <a href="#work">Work</a><a href="#journey">Journey</a><a href="#about">About</a><a href="#journal">Journal</a>
          </nav>
          <div className="header-actions">
            <button className="theme-toggle" type="button" onClick={() => setDark((value) => !value)} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}>
              {dark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
            </button>
            <a className="header-contact" href="mailto:hello@rikiiskandar.my.id">Get in touch <ArrowUpRightIcon size={16} /></a>
          </div>
        </div>
      </header>

      <div className="portfolio-container" id="home">
        <section className="intro-section" aria-labelledby="intro-title">
          <div className="intro-copy">
            <div className="intro-kicker"><span className="availability-dot" /><span>Independent builder · Indonesia</span></div>
            <p className="intro-overline">A LITTLE ABOUT WHAT I DO</p>
            <h1 id="intro-title">I turn ideas into <span>useful digital things.</span></h1>
            <p className="intro-description">I’m Riki — a curious builder exploring web development, digital products, and practical ways to use technology. This is my corner of the internet to share what I’m making and learning along the way.</p>
            <div className="intro-actions">
              <a className="button-primary" href="#work">Explore my work <AltArrowRightIcon size={17} /></a>
              <button className="button-quiet" type="button" onClick={handleShare}><ShareIcon size={16} /> {copied ? "Link copied" : "Share profile"}</button>
            </div>
            <div className="intro-footnote"><span>Currently focused on</span><strong>Building · Learning · Experimenting</strong></div>
          </div>
          <aside className="profile-note" aria-label="Profile snapshot">
            <div className="profile-note-top"><span className="profile-label">PERSONAL SPACE <span>✳</span></span><span className="profile-index">01 / 04</span></div>
            <div className="profile-art" aria-hidden="true">
              <div className="profile-orbit orbit-one" /><div className="profile-orbit orbit-two" />
              <div className="profile-initials">RI</div><span className="profile-spark spark-one">✳</span><span className="profile-spark spark-two">＋</span>
            </div>
            <div className="profile-note-bottom"><div><strong>Riki Iskandar</strong><span>Digital product enthusiast</span></div><span className="profile-location">IDN</span></div>
          </aside>
        </section>

        <div className="section-divider"><span>SELECTED WORK & CURRENT INTERESTS</span><span>SCROLL TO EXPLORE ↓</span></div>

        <section className="content-section work-section" id="work">
          <div className="section-heading">
            <div><span className="section-eyebrow">01 — SELECTED WORK</span><h2>Things I’m <span>building.</span></h2></div>
            <p>A few projects, ideas, and experiments taking shape. Each one starts with a problem worth solving.</p>
          </div>
          <div className="projects-layout">
            {projects.map((project) => (
              <article className={`work-card ${project.className}`} key={project.name}>
                <div className="work-card-visual"><div className="work-visual-grid" /><span className="work-number">{project.number}</span><span className="work-monogram">{project.mark}</span>
                  {project.href ? <a className="work-open" href={project.href} target="_blank" rel="noreferrer" aria-label={`Open ${project.name}`}><ArrowUpRightIcon size={19} /></a> : <span className="work-open work-open-static"><WidgetIcon size={18} /></span>}
                </div>
                <div className="work-card-body">
                  <div className="work-meta"><span>{project.type}</span><span className="work-status">{project.status}</span></div>
                  <h3>{project.name}</h3><p>{project.description}</p>
                  <div className="work-tags">{project.stack.map((tag) => <span key={tag}>{tag}</span>)}</div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="content-section journey-section" id="journey">
          <div className="section-heading">
            <div><span className="section-eyebrow">02 — THE PROCESS</span><h2>Progress, not <span>perfection.</span></h2></div>
            <p>A living snapshot of what keeps me curious. Not a scoreboard — just the work, one step at a time.</p>
          </div>
          <div className="journey-list">
            {journey.map((item, index) => (
              <article className="journey-item" key={item.title}>
                <div className="journey-marker"><span>0{index + 1}</span></div>
                <div className="journey-content"><span className="journey-date">{item.date} <i /> {item.type}</span><h3>{item.title}</h3><p>{item.description}</p></div>
                <ArrowUpRightIcon className="journey-arrow" size={19} />
              </article>
            ))}
          </div>
        </section>

        <section className="content-section about-section" id="about">
          <div className="about-heading"><span className="section-eyebrow">03 — A BIT MORE</span><h2>Curiosity is the <span>starting point.</span></h2></div>
          <div className="about-columns">
            <div className="about-lead"><p>I enjoy the process of taking something from “what if?” to something people can actually use.</p></div>
            <div className="about-detail">
              <p>My interests sit around full-stack web development, interface design, and AI-assisted workflows. I learn best by building real things, finding what doesn’t work, and improving the next version.</p>
              <div className="interest-list"><span><CodeIcon size={15} /> Web development</span><span><WidgetIcon size={15} /> Digital products</span><span><DocumentTextIcon size={15} /> Learning in public</span></div>
              <a className="text-link" href="mailto:hello@rikiiskandar.my.id">Have an idea? Let’s talk <ArrowUpRightIcon size={16} /></a>
            </div>
          </div>
        </section>

        <section className="content-section gallery-section" id="gallery">
          <div className="section-heading">
            <div><span className="section-eyebrow">04 — VISUAL NOTES</span><h2>A work in <span>progress.</span></h2></div>
            <p>Small visual fragments from the world of interfaces, systems, and experiments.</p>
          </div>
          <div className="editorial-gallery">
            {gallery.map((item) => (
              <article className={`gallery-piece ${item.style}`} key={item.number}>
                <div className="gallery-art"><span className="gallery-art-index">{item.number}</span><span className="gallery-art-symbol">{item.symbol}</span><span className="gallery-art-caption">NOTES / RI</span></div>
                <div className="gallery-piece-meta"><strong>{item.title}</strong><span>{item.caption}</span></div>
              </article>
            ))}
          </div>
        </section>

        <section className="journal-callout" id="journal">
          <div className="journal-icon"><DocumentTextIcon size={22} /></div>
          <div className="journal-copy"><span className="section-eyebrow">05 — NOTES & JOURNAL</span><h2>Thinking out loud, <span>as I go.</span></h2><p>Ideas, lessons, and notes from building things. A journal space is taking shape — more to share soon.</p></div>
          <span className="journal-status">COMING INTO FOCUS</span>
        </section>

        <footer className="site-footer">
          <a className="footer-brand" href="#home">RI<span>.</span></a><span>Made with curiosity by Riki Iskandar.</span>
          <div className="footer-socials"><a href="https://github.com/rikiiskandar-net" target="_blank" rel="noreferrer" aria-label="GitHub"><GithubIcon size={17} /></a><a href="mailto:hello@rikiiskandar.my.id" aria-label="Email"><ArrowUpRightIcon size={17} /></a></div>
          <a className="back-top" href="#home">Back to top ↑</a>
        </footer>
      </div>
    </main>
  );
}
