"use client";

import { useMemo, useState } from "react";
import { AltArrowRightIcon as ArrowUpRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { FolderIcon as BriefcaseIcon } from "@solar-icons/react/linear/folder";
import { ChatRoundIcon } from "@solar-icons/react/linear/chat-round";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { GalleryIcon } from "@solar-icons/react/linear/gallery";
import { HeartIcon } from "@solar-icons/react/linear/heart";
import { LinkIcon } from "@solar-icons/react/linear/link";
import { MapPointIcon } from "@solar-icons/react/linear/map-point";
import { MoonIcon } from "@solar-icons/react/linear/moon";
import { ShareIcon } from "@solar-icons/react/linear/share";
import { SunIcon } from "@solar-icons/react/linear/sun";
import { UserIcon } from "@solar-icons/react/linear/user";

type Tab = "Overview" | "About" | "Projects" | "Activity" | "Journal" | "Gallery";
const tabs: { label: Tab; icon: React.ElementType<{ size?: number }> }[] = [
  { label: "Overview", icon: UserIcon }, { label: "About", icon: DocumentTextIcon },
  { label: "Projects", icon: BriefcaseIcon }, { label: "Activity", icon: CodeIcon },
  { label: "Journal", icon: DocumentTextIcon }, { label: "Gallery", icon: GalleryIcon },
];
const posts = [
  { id: 1, type: "BUILD LOG", date: "Today · 10:42 AM", title: "Building a calmer workspace for the things that matter.", body: "A small update from the workshop: bringing documents, personal tools, and system visibility into one focused digital workspace. The goal is simple — fewer scattered tools, more room to think and build.", tags: ["DATACENTER", "Product Design"], art: "art-blue", likes: 18, comments: 4 },
  { id: 2, type: "PROJECT UPDATE", date: "Dec 14, 2026", title: "Dapur Arabella is getting its digital home.", body: "Exploring a simpler way to help a small home business present its products, receive orders, and build trust online. Good products deserve a good digital experience, too.", tags: ["Dapur Arabella", "E-commerce"], art: "art-peach", likes: 12, comments: 2 },
  { id: 3, type: "EXPERIMENT", date: "Dec 09, 2026", title: "Learning by making, one experiment at a time.", body: "Trying ideas, testing tools, breaking things safely, and keeping the lessons. Not every experiment becomes a product — but every experiment should teach something.", tags: ["AI", "Experiments"], art: "art-violet", likes: 9, comments: 3 },
];
const projects = [
  { name: "DATACENTER", category: "Digital Workspace Platform", status: "In development", tone: "project-blue", description: "A central workspace for personal productivity, digital tools, and system operations." },
  { name: "Dapur Arabella", category: "Small Business Platform", status: "Active", tone: "project-orange", description: "A digital storefront concept supporting a growing home-food business." },
  { name: "AI Experiments", category: "Research & Prototypes", status: "Ongoing", tone: "project-purple", description: "A collection of practical experiments with AI-assisted workflows and automation." },
];
const galleryItems = [
  { title: "Workspace concept", category: "Design", tone: "gallery-one" }, { title: "Interface explorations", category: "UI / UX", tone: "gallery-two" },
  { title: "Building in public", category: "Process", tone: "gallery-three" }, { title: "Color studies", category: "Experiment", tone: "gallery-four" },
  { title: "Digital systems", category: "Technology", tone: "gallery-five" }, { title: "Ideas in progress", category: "Notes", tone: "gallery-six" },
];
function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return <div className="section-heading"><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{description && <p>{description}</p>}</div>;
}
function Avatar({ large = false }: { large?: boolean }) {
  return <div className={large ? "avatar avatar-large" : "avatar"} aria-label="Riki Iskandar profile placeholder"><span>RI</span><i /></div>;
}
export default function HomePage() {
  const [activeTab, setActiveTab] = useState<Tab>("Overview");
  const [dark, setDark] = useState(false);
  const [liked, setLiked] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const visiblePosts = useMemo(() => posts.filter((post) => `${post.title} ${post.body} ${post.tags.join(" ")}`.toLowerCase().includes(search.toLowerCase())), [search]);
  return (
    <main className={dark ? "portfolio-root site-shell theme-dark" : "portfolio-root site-shell"}>
      <header className="topbar">
        <a className="wordmark" href="#" aria-label="Riki Iskandar home"><span className="wordmark-mark">ri</span><span>riki<span className="wordmark-muted">iskandar</span><small>PERSONAL SPACE</small></span></a>
        <nav className="top-links" aria-label="Main navigation"><a className="top-link active" href="#profile">Profile</a><a className="top-link" href="#projects" onClick={() => setActiveTab("Projects")}>Projects</a><a className="top-link" href="#journal" onClick={() => setActiveTab("Journal")}>Journal</a></nav>
        <div className="top-actions"><label className="search-field"><span className="search-symbol">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search this space..." aria-label="Search this space" /><kbd>/</kbd></label><button className="icon-button theme-button" onClick={() => setDark(!dark)} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>{dark ? <SunIcon size={19} /> : <MoonIcon size={19} />}</button><a className="contact-button" href="mailto:hello@rikiiskandar.my.id">Say hello <ArrowUpRightIcon size={16} /></a></div>
      </header>
      <div className="page-wrap" id="profile">
        <section className="profile-cover"><div className="cover-orbit cover-orbit-a" /><div className="cover-orbit cover-orbit-b" /><div className="cover-glow" /><div className="cover-caption"><span className="live-dot" /> DIGITAL SPACE <span className="cover-divider">/</span> PERSONAL JOURNEY</div><div className="cover-bottom"><span>Curiosity in motion.</span><span className="cover-coordinate">BUILD · LEARN · REPEAT</span></div></section>
        <section className="identity-row">
          <div className="identity-main"><Avatar large /><div className="identity-copy"><div className="name-line"><h1>Riki Iskandar</h1><span className="verified-mark">✓</span></div><p className="identity-role">Independent Developer <span>·</span> Digital Product Builder</p><p className="identity-bio">Building useful things with code, curiosity, and a little help from AI.</p><div className="identity-meta"><span><MapPointIcon size={15} /> Indonesia</span><span><LinkIcon size={15} /> rikiiskandar.my.id</span><span className="availability"><i /> Open to interesting ideas</span></div></div></div>
          <div className="identity-actions"><a className="button-primary" href="mailto:hello@rikiiskandar.my.id">Contact me <ArrowUpRightIcon size={16} /></a><button className="button-secondary" onClick={() => navigator.clipboard?.writeText(window.location.href)}><ShareIcon size={16} /> Share profile</button></div>
        </section>
        <div className="profile-tabs" role="tablist" aria-label="Profile sections">{tabs.map(({ label, icon: Icon }) => <button key={label} className={activeTab === label ? "profile-tab active" : "profile-tab"} onClick={() => setActiveTab(label)} role="tab" aria-selected={activeTab === label}><Icon size={17} /><span>{label}</span></button>)}</div>
        <div className="content-grid">
          <aside className="left-column">
            <section className="panel intro-panel"><div className="panel-title-row"><h2>About me</h2><span className="panel-kicker">INTRO</span></div><p className="intro-text">I enjoy turning ideas into practical digital products. Currently exploring full-stack development, thoughtful interfaces, and AI-powered workflows.</p><div className="detail-list"><div><span className="detail-icon"><MapPointIcon size={16} /></span><span>Based in <strong>Indonesia</strong></span></div><div><span className="detail-icon"><CodeIcon size={16} /></span><span>Focused on <strong>Building digital products</strong></span></div><div><span className="detail-icon"><BriefcaseIcon size={16} /></span><span>Working style <strong>Independent</strong></span></div></div><div className="panel-divider" /><h3 className="small-heading">Find me around the web</h3><div className="social-list"><a href="https://github.com/rikiiskandar-net" target="_blank" rel="noreferrer"><span className="social-icon social-github">GH</span>GitHub <ArrowUpRightIcon size={14} /></a><a href="https://www.instagram.com/" target="_blank" rel="noreferrer"><span className="social-icon social-instagram">IG</span>Instagram <ArrowUpRightIcon size={14} /></a><a href="https://www.linkedin.com/" target="_blank" rel="noreferrer"><span className="social-icon social-linkedin">in</span>LinkedIn <ArrowUpRightIcon size={14} /></a></div></section>
            <section className="panel skills-panel"><div className="panel-title-row"><h2>Areas I explore</h2><span className="panel-kicker">TOOLKIT</span></div><div className="skill-cloud"><span>TypeScript</span><span>Next.js</span><span>React</span><span>Supabase</span><span>AI Tools</span><span>UI / UX</span><span>Automation</span><span>Product Thinking</span></div></section>
          </aside>
          <section className="center-column">
            {activeTab === "Overview" && <><div className="feed-toolbar"><div><span className="eyebrow">THE LATEST</span><h2>Activity & updates</h2></div><span className="feed-count">03 POSTS</span></div>{visiblePosts.map((post) => <article className="panel post-card" key={post.id}><div className="post-head"><Avatar /><div className="post-author"><strong>Riki Iskandar</strong><span>{post.date}</span></div><span className="post-type">{post.type}</span></div><h3 className="post-title">{post.title}</h3><p className="post-body">{post.body}</p><div className={`post-art ${post.art}`}><div className="art-glass art-glass-one" /><div className="art-glass art-glass-two" /><span className="art-caption">{post.tags[0]} <b>—</b> {post.tags[1]}</span><span className="art-index">0{post.id}</span></div><div className="post-tags">{post.tags.map((tag) => <span key={tag}>#{tag.replaceAll(" ", "")}</span>)}</div><div className="post-footer"><div className="post-reactions"><button className={liked.includes(post.id) ? "reaction-button liked" : "reaction-button"} onClick={() => setLiked((current) => current.includes(post.id) ? current.filter((id) => id !== post.id) : [...current, post.id])}><HeartIcon size={17} /> {post.likes + (liked.includes(post.id) ? 1 : 0)}</button><span><ChatRoundIcon size={17} /> {post.comments}</span></div><button className="share-post" onClick={() => navigator.clipboard?.writeText(window.location.href + "#post-" + post.id)}><ShareIcon size={16} /> Share</button></div></article>)}{visiblePosts.length === 0 && <div className="panel empty-state"><span>⌕</span><strong>No matching updates</strong><p>Try another keyword to explore this profile.</p></div>}</>}
            {activeTab === "About" && <section className="panel tab-panel"><SectionHeading eyebrow="A LITTLE CONTEXT" title="The person behind the projects" description="A work in progress, just like the things I build." /><div className="about-copy"><p>I’m an independent builder who enjoys exploring how technology can solve everyday problems. My path is shaped by curiosity, hands-on experiments, and the belief that useful products are made one thoughtful iteration at a time.</p><p>I’m especially interested in full-stack web development, product experience, automation, and practical applications of AI. I value clarity, maintainability, and making technology feel approachable.</p></div><div className="about-highlights"><div><span>01</span><strong>Learn by building</strong><p>Turn concepts into working experiments.</p></div><div><span>02</span><strong>Keep it useful</strong><p>Prioritize real needs over unnecessary complexity.</p></div><div><span>03</span><strong>Improve continuously</strong><p>Small iterations compound into better products.</p></div></div></section>}
            {activeTab === "Projects" && <section className="tab-section"><SectionHeading eyebrow="SELECTED WORK" title="Projects & creations" description="A few things taking shape in my digital workshop." />{projects.map((project, index) => <article className="panel project-card" key={project.name}><div className={`project-art ${project.tone}`}><span>0{index + 1}</span><strong>{project.name === "Dapur Arabella" ? "DA" : project.name.slice(0, 2)}</strong></div><div className="project-content"><div className="project-meta"><span>{project.category}</span><i>{project.status}</i></div><h3>{project.name}</h3><p>{project.description}</p><a href="#profile" onClick={(event) => event.preventDefault()}>Explore project <ArrowUpRightIcon size={15} /></a></div></article>)}</section>}
            {activeTab === "Activity" && <section className="panel tab-panel"><SectionHeading eyebrow="IN THE WORKSHOP" title="Recent activity" description="A lightweight log of experiments, progress, and discoveries." /><div className="timeline">{posts.map((post) => <div className="timeline-item" key={post.id}><span className="timeline-dot" /><div><span className="timeline-date">{post.date}</span><strong>{post.title}</strong><p>{post.body}</p></div></div>)}</div></section>}
            {activeTab === "Journal" && <section className="panel tab-panel"><SectionHeading eyebrow="NOTES & PERSPECTIVES" title="Journal" description="Thoughts from the process of learning, building, and figuring things out." /><div className="journal-list"><article><span>DEC 18, 2026 · 4 MIN READ</span><h3>Build small, but build with intention.</h3><p>Why a clear problem and a thoughtful first version matter more than a long feature list.</p><a href="#profile">Read note <ArrowUpRightIcon size={14} /></a></article><article><span>DEC 12, 2026 · 6 MIN READ</span><h3>Learning through the work itself.</h3><p>Keeping curiosity practical: turning new ideas into experiments that can be tested.</p><a href="#profile">Read note <ArrowUpRightIcon size={14} /></a></article></div></section>}
            {activeTab === "Gallery" && <section className="tab-section"><SectionHeading eyebrow="VISUAL SCRAPBOOK" title="Gallery" description="A collection of placeholder visuals for concepts, interfaces, and experiments." /><div className="gallery-grid">{galleryItems.map((item, index) => <article className="panel gallery-card" key={item.title}><div className={`gallery-art ${item.tone}`}><span>0{index + 1}</span><i /><b>{item.category}</b></div><div className="gallery-caption"><strong>{item.title}</strong><span>{item.category}</span></div></article>)}</div></section>}
          </section>
          <aside className="right-column">
            <section className="panel building-panel"><div className="panel-title-row"><h2>Currently building</h2><span className="status-live"><i /> LIVE</span></div><div className="building-project-icon"><CodeIcon size={21} /></div><span className="building-label">MAIN FOCUS · 2026</span><h3>DATACENTER</h3><p>A digital workspace bringing everyday tools and system visibility into one place.</p><div className="progress-meta"><span>Development progress</span><strong>In progress</strong></div><div className="progress-track"><span /></div><a href="#projects" onClick={() => setActiveTab("Projects")}>View project <ArrowUpRightIcon size={15} /></a></section>
            <section className="panel featured-panel"><div className="panel-title-row"><h2>Featured projects</h2><button onClick={() => setActiveTab("Projects")}>View all</button></div>{projects.slice(0, 2).map((project) => <div className="featured-project" key={project.name}><span className={`featured-mark ${project.tone}`}>{project.name.slice(0, 2)}</span><div><strong>{project.name}</strong><span>{project.category}</span></div><ArrowUpRightIcon size={14} /></div>)}</section>
            <section className="panel now-panel"><div className="panel-title-row"><h2>A little now</h2><span className="panel-kicker">PERSONAL</span></div><div className="now-row"><span className="now-indicator" /><p><strong>Learning</strong> — exploring better ways to build with AI.</p></div><div className="now-row"><span className="now-indicator now-yellow" /><p><strong>Creating</strong> — turning ideas into useful digital products.</p></div><div className="now-row"><span className="now-indicator now-purple" /><p><strong>Improving</strong> — one thoughtful iteration at a time.</p></div></section>
            <footer className="side-footer"><span>© 2026 Riki Iskandar</span><span>Made with curiosity <b>✳</b></span></footer>
          </aside>
        </div>
      </div>
    </main>
  );
}
