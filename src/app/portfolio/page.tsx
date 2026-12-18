"use client";

import { useState } from "react";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { CodeIcon } from "@solar-icons/react/linear/code";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { MoonIcon } from "@solar-icons/react/linear/moon";
import { ShareIcon } from "@solar-icons/react/linear/share";
import { SunIcon } from "@solar-icons/react/linear/sun";
import { WidgetIcon } from "@solar-icons/react/linear/widget";

const projects = [
  { number: "01", name: "DATACENTER", type: "Platform ruang kerja digital", status: "Dalam pengembangan", description: "Membangun ruang kerja digital yang menyatukan berbagai tools, dokumen, dan aktivitas sehari-hari dalam satu tempat.", stack: ["Next.js", "TypeScript", "Supabase"], className: "project-featured", mark: "DC", href: "https://datacenter.rikiiskandar.my.id" },
  { number: "02", name: "Dapur Arabella", type: "Platform bisnis digital", status: "Proyek aktif", description: "Mengembangkan etalase digital dan kehadiran online untuk usaha makanan rumahan.", stack: ["E-commerce", "Web", "Business"], className: "", mark: "DA" },
  { number: "03", name: "AI Experiments", type: "Riset & prototipe", status: "Eksplorasi berkelanjutan", description: "Eksperimen kecil seputar pengembangan berbantuan AI, otomasi, dan tools untuk menyelesaikan masalah nyata.", stack: ["AI", "Automation", "Prototyping"], className: "", mark: "AI" },
];

const journey = [
  { date: "NOW", title: "Mengembangkan DATACENTER", description: "Membangun ruang kerja digital dengan fokus pada tools yang bermanfaat, fondasi yang andal, dan desain antarmuka yang matang.", type: "Building" },
  { date: "ONGOING", title: "Mengembangkan bisnis digital", description: "Mengeksplorasi cara usaha makanan rumahan memanfaatkan kehadiran digital, informasi yang jelas, dan alur kerja online yang sederhana.", type: "Business" },
  { date: "ALWAYS", title: "Belajar lewat berkarya", description: "Mengubah rasa ingin tahu menjadi eksperimen, menguji ide, dan belajar melalui proyek nyata.", type: "Learning" },
];

const gallery = [
  { number: "01", title: "Eksplorasi antarmuka", caption: "Mengeksplorasi tampilan yang rapi dan fungsional.", style: "gallery-blue", symbol: "⌘" },
  { number: "02", title: "Berpikir sistematis", caption: "Menyederhanakan alur kerja yang kompleks.", style: "gallery-green", symbol: "◫" },
  { number: "03", title: "Eksperimen kecil", caption: "Mengubah ide menjadi prototipe.", style: "gallery-yellow", symbol: "✳" },
  { number: "04", title: "Detail produk", caption: "Hal kecil juga berarti.", style: "gallery-lilac", symbol: "＋" },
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
          <a className="brand" href="#home" aria-label="Riki Iskandar, beranda">
            <span className="brand-monogram">RI</span>
            <span>rikiiskandar<span className="brand-period">.</span></span>
          </a>
          <nav className="main-nav" aria-label="Navigasi utama">
            <a href="#work">Karya</a><a href="#journey">Perjalanan</a><a href="#about">Tentang</a><a href="#journal">Catatan</a>
          </nav>
          <div className="header-actions">
            <button className="theme-toggle" type="button" onClick={() => setDark((value) => !value)} aria-label={dark ? "Gunakan tema terang" : "Gunakan tema gelap"}>
              {dark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
            </button>
            <a className="header-contact" href="mailto:hello@rikiiskandar.my.id">Hubungi saya <AltArrowRightIcon size={16} /></a>
          </div>
        </div>
      </header>

      <div className="portfolio-container" id="home">
        <section className="intro-section" aria-labelledby="intro-title">
          <div className="intro-copy">
            <div className="intro-kicker"><span className="availability-dot" /><span>Independent builder · Indonesia</span></div>
            <p className="intro-overline">SEDIKIT TENTANG SAYA</p>
            <h1 id="intro-title">Saya mengubah ide menjadi <span>hal digital yang bermanfaat.</span></h1>
            <p className="intro-description">Saya Riki — senang mengeksplorasi web development, produk digital, dan pemanfaatan teknologi untuk hal-hal praktis. Di sini saya berbagi proyek yang sedang dibangun, hal yang dipelajari, dan proses di baliknya.</p>
            <div className="intro-actions">
              <a className="button-primary" href="#work">Lihat karya saya <AltArrowRightIcon size={17} /></a>
              <button className="button-quiet" type="button" onClick={handleShare}><ShareIcon size={16} /> {copied ? "Tautan tersalin" : "Bagikan profil"}</button>
            </div>
            <div className="intro-footnote"><span>Fokus saat ini</span><strong>Membangun · Belajar · Bereksperimen</strong></div>
          </div>
          <aside className="profile-note" aria-label="Ringkasan profil">
            <div className="profile-note-top"><span className="profile-label">RUANG PERSONAL <span>✳</span></span><span className="profile-index">01 / 04</span></div>
            <div className="profile-art" aria-hidden="true">
              <div className="profile-orbit orbit-one" /><div className="profile-orbit orbit-two" />
              <div className="profile-initials">RI</div><span className="profile-spark spark-one">✳</span><span className="profile-spark spark-two">＋</span>
            </div>
            <div className="profile-note-bottom"><div><strong>Riki Iskandar</strong><span>Penggemar produk digital</span></div><span className="profile-location">IDN</span></div>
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
                <div className="work-card-visual"><div className="work-visual-grid" /><span className="work-number">{project.number}</span><span className="work-monogram">{project.mark}</span>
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
                <div className="gallery-art"><span className="gallery-art-index">{item.number}</span><span className="gallery-art-symbol">{item.symbol}</span><span className="gallery-art-caption">NOTES / RI</span></div>
                <div className="gallery-piece-meta"><strong>{item.title}</strong><span>{item.caption}</span></div>
              </article>
            ))}
          </div>
        </section>

        <section className="journal-callout" id="journal">
          <div className="journal-icon"><DocumentTextIcon size={22} /></div>
          <div className="journal-copy"><span className="section-eyebrow">05 — CATATAN & JURNAL</span><h2>Menuangkan pikiran, <span>seiring proses berjalan.</span></h2><p>Ide, pelajaran, dan catatan dari proses membangun sesuatu. Ruang jurnal sedang disiapkan — akan ada lebih banyak cerita ke depannya.</p></div>
          <span className="journal-status">SEDANG DISIAPKAN</span>
        </section>

        <footer className="site-footer">
          <a className="footer-brand" href="#home">RI<span>.</span></a><span>Dibuat dengan rasa ingin tahu oleh Riki Iskandar.</span>
          <div className="footer-socials"><a href="https://github.com/rikiiskandar-net" target="_blank" rel="noreferrer" aria-label="GitHub">GitHub</a><a href="mailto:hello@rikiiskandar.my.id" aria-label="Email"><AltArrowRightIcon size={17} /></a></div>
          <a className="back-top" href="#home">Kembali ke atas ↑</a>
        </footer>
      </div>
    </main>
  );
}
