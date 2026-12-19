"use client";

import { useState } from "react";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { MoonIcon } from "@solar-icons/react/linear/moon";
import { ShareIcon } from "@solar-icons/react/linear/share";
import { SunIcon } from "@solar-icons/react/linear/sun";
import { WidgetIcon } from "@solar-icons/react/linear/widget";

type PortfolioProject = { number:string; name:string; type:string; status:string; description:string; stack:string[]; className:string; mark:string; href?:string; imageUrl?:string };
type PortfolioJourney = { date:string; title:string; description:string; type:string };
type PortfolioGallery = { number:string; title:string; caption:string; style:string; symbol:string; imageUrl?:string };
type PortfolioJournal = { title:string; excerpt:string; slug:string };
type PortfolioProfile = { name:string; headline:string; bio:string; email:string; github:string; location:string; avatarUrl?:string; coverUrl?:string; socials:{label:string;url:string}[] };
type PortfolioViewProps = { projects:PortfolioProject[]; journey:PortfolioJourney[]; gallery:PortfolioGallery[]; journal:PortfolioJournal[]; profile:PortfolioProfile };

export default function PortfolioPage({ projects, journey, gallery, journal, profile }: PortfolioViewProps) {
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
          <a className="brand" href="#home" aria-label="Riki Iskandar, beranda">
            <span className="brand-monogram">{profile.name.split(" ").map(part=>part[0]??"").join("").slice(0,2).toUpperCase()}</span>
            <span>rikiiskandar<span className="brand-period">.</span></span>
          </a>
          <nav className="main-nav" aria-label="Navigasi utama">
            <a href="#work">Karya</a><a href="#journey">Perjalanan</a><a href="#about">Tentang</a><a href="#journal">Catatan</a>
          </nav>
          <div className="header-actions">
            <button className="theme-toggle" type="button" onClick={() => setDark((value) => !value)} aria-label={dark ? "Gunakan tema terang" : "Gunakan tema gelap"}>
              {dark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
            </button>
            <a className="header-contact" href={`mailto:${profile.email}`}>Hubungi saya <AltArrowRightIcon size={16} /></a>
          </div>
        </div>
      </header>

      <div className="portfolio-container" id="home">
        <section className="intro-section" aria-labelledby="intro-title">
          <div className="intro-copy">
            <div className="intro-kicker"><span className="availability-dot" /><span>Independent builder · Indonesia</span></div>
            <p className="intro-overline">SEDIKIT TENTANG SAYA</p>
            <h1 id="intro-title">Saya mengubah ide menjadi <span>hal digital yang bermanfaat.</span></h1>
            <p className="intro-description">{profile.bio}</p>
            <div className="intro-actions">
              <a className="button-primary" href="#work">Lihat karya saya <AltArrowRightIcon size={17} /></a>
              <button className="button-quiet" type="button" onClick={handleShare}><ShareIcon size={16} /> {copied ? "Tautan tersalin" : "Bagikan profil"}</button>
            </div>
            <div className="intro-footnote"><span>Fokus saat ini</span><strong>Membangun · Belajar · Bereksperimen</strong></div>
          </div>
          <aside className="profile-note" aria-label="Ringkasan profil">
            <div className="profile-note-top"><span className="profile-label">RUANG PERSONAL <span>✳</span></span><span className="profile-index">01 / 04</span></div>
            <div className="profile-art" aria-hidden="true" style={profile.coverUrl ? { backgroundImage: `linear-gradient(145deg, rgba(20,30,50,.18), rgba(20,30,50,.3)), url("${profile.coverUrl}")`, backgroundSize:"cover", backgroundPosition:"center" } : undefined}>
              <div className="profile-orbit orbit-one" /><div className="profile-orbit orbit-two" />
              {profile.avatarUrl ? <img className="profile-avatar-image" src={profile.avatarUrl} alt="" /> : <div className="profile-initials">{profile.name.split(" ").map(part=>part[0]??"").join("").slice(0,2).toUpperCase()}</div>}<span className="profile-spark spark-one">✳</span><span className="profile-spark spark-two">＋</span>
            </div>
            <div className="profile-note-bottom"><div><strong>{profile.name}</strong><span>{profile.headline}</span></div><span className="profile-location">{profile.location}</span></div>
          </aside>
        </section>

        <div className="section-divider"><span>KARYA PILIHAN & MINAT SAAT INI</span><span>GULIR UNTUK MENJELAJAH ↓</span></div>

        <section className="content-section work-section" id="work">
          <div className="section-heading">
            <div><span className="section-eyebrow">01 — KARYA PILIHAN</span><h2>Hal-hal yang sedang <span>saya bangun.</span></h2></div>
            <p>Beberapa proyek, ide, dan eksperimen yang sedang berkembang. Semuanya berawal dari masalah nyata yang ingin dicarikan solusinya.</p>
          </div>
          <div className="projects-layout">
            {projects.map((project) => (
              <article className={`work-card ${project.className}`} key={project.name}>
                <div className="work-card-visual" style={project.imageUrl ? { backgroundImage: `linear-gradient(135deg, rgba(20,30,50,.12), rgba(20,30,50,.28)), url("${project.imageUrl}")`, backgroundSize:"cover", backgroundPosition:"center" } : undefined}><div className="work-visual-grid" /><span className="work-number">{project.number}</span><span className="work-monogram">{project.mark}</span>
                  {project.href ? <a className="work-open" href={project.href} target="_blank" rel="noreferrer" aria-label={`Open ${project.name}`}><AltArrowRightIcon size={19} /></a> : <span className="work-open work-open-static"><WidgetIcon size={18} /></span>}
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
            <div><span className="section-eyebrow">02 — PROSES BERKARYA</span><h2>Proses, bukan <span>kesempurnaan.</span></h2></div>
            <p>Sekilas tentang hal-hal yang membuat saya terus penasaran. Bukan soal pencapaian, melainkan proses dan langkah kecil yang terus berjalan.</p>
          </div>
          <div className="journey-list">
            {journey.map((item, index) => (
              <article className="journey-item" key={item.title}>
                <div className="journey-marker"><span>0{index + 1}</span></div>
                <div className="journey-content"><span className="journey-date">{item.date} <i /> {item.type}</span><h3>{item.title}</h3><p>{item.description}</p></div>
                <AltArrowRightIcon className="journey-arrow" size={19} />
              </article>
            ))}
          </div>
        </section>

        <section className="content-section about-section" id="about">
          <div className="about-heading"><span className="section-eyebrow">03 — TENTANG SAYA</span><h2>Rasa ingin tahu adalah <span>titik awal.</span></h2></div>
          <div className="about-columns">
            <div className="about-lead"><p>Saya menikmati proses mengubah pertanyaan “bagaimana kalau?” menjadi sesuatu yang benar-benar bisa digunakan.</p></div>
            <div className="about-detail">
              <p>Minat saya meliputi full-stack web development, desain antarmuka, dan workflow berbantuan AI. Saya paling banyak belajar dengan membangun sesuatu secara langsung, menemukan kekurangannya, lalu memperbaiki versi berikutnya.</p>
              <div className="interest-list"><span><CodeIcon size={15} /> Web development</span><span><WidgetIcon size={15} /> Produk digital</span><span><DocumentTextIcon size={15} /> Berbagi proses belajar</span></div>
              <a className="text-link" href="mailto:hello@rikiiskandar.my.id">Punya ide? Mari ngobrol <AltArrowRightIcon size={16} /></a>
            </div>
          </div>
        </section>

        <section className="content-section gallery-section" id="gallery">
          <div className="section-heading">
            <div><span className="section-eyebrow">04 — CATATAN VISUAL</span><h2>Sebuah proses yang <span>terus berkembang.</span></h2></div>
            <p>Potongan eksplorasi visual seputar antarmuka, sistem, dan eksperimen.</p>
          </div>
          <div className="editorial-gallery">
            {gallery.map((item) => (
              <article className={`gallery-piece ${item.style}`} key={item.number}>
                <div className="gallery-art" style={item.imageUrl ? { backgroundImage: `linear-gradient(135deg, rgba(20,30,50,.12), rgba(20,30,50,.28)), url("${item.imageUrl}")`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}><span className="gallery-art-index">{item.number}</span><span className="gallery-art-symbol">{item.symbol}</span><span className="gallery-art-caption">NOTES / RI</span></div>
                <div className="gallery-piece-meta"><strong>{item.title}</strong><span>{item.caption}</span></div>
              </article>
            ))}
          </div>
        </section>

        <section className="journal-section" id="journal">
          <div className="section-heading"><div><span className="section-eyebrow">05 — CATATAN & JURNAL</span><h2>Menuangkan pikiran, <span>seiring proses berjalan.</span></h2></div><p>Ide, pelajaran, dan catatan dari proses membangun sesuatu.</p></div>
          <div className="journal-entries">{journal.length ? journal.map((item) => <article className="journal-entry" key={item.slug}><span className="section-eyebrow">JOURNAL / RI</span><h3>{item.title}</h3><p>{item.excerpt}</p></article>) : <div className="journal-callout"><div className="journal-icon"><DocumentTextIcon size={22}/></div><div className="journal-copy"><span className="section-eyebrow">05 — CATATAN & JURNAL</span><h2>Menuangkan pikiran, <span>seiring proses berjalan.</span></h2><p>Ide, pelajaran, dan catatan dari proses membangun sesuatu. Ruang jurnal sedang disiapkan — akan ada lebih banyak cerita ke depannya.</p></div><span className="journal-status">SEDANG DISIAPKAN</span></div>}</div>
        </section>

        <footer className="site-footer">
          <a className="footer-brand" href="#home">RI<span>.</span></a><span>Dibuat dengan rasa ingin tahu oleh {profile.name}.</span>
          <div className="footer-socials">{profile.socials.map((social)=><a key={social.label} href={social.url} target="_blank" rel="noreferrer">{social.label}</a>)}<a href={`mailto:${profile.email}`} aria-label="Email"><AltArrowRightIcon size={17} /></a></div>
          <a className="back-top" href="#home">Kembali ke atas ↑</a>
        </footer>
      </div>
    </main>
  );
}
