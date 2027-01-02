import type { ReactNode } from "react";
import Image from "next/image";
import { codeToHtml, type BundledLanguage } from "shiki";
import { BlogCodeCopy } from "@/components/blog/blog-code-copy";
import { BlogImageLightbox } from "@/components/blog/blog-image-lightbox";
import { isOptimizableBlogImage } from "./public-data";

type Node = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type?: string; attrs?: Record<string, unknown> }[];
  content?: Node[];
};

export type BlogHeading = { id: string; level: number; text: string };

const allowedLanguages = new Set([
  "bash", "shell", "sh", "json", "javascript", "js", "typescript", "ts", "tsx",
  "jsx", "html", "css", "scss", "sql", "python", "py", "php", "go", "rust",
  "java", "c", "cpp", "yaml", "yml", "markdown", "md", "diff", "dockerfile",
]);

const languageAliases: Record<string, string> = {
  js: "javascript",
  ts: "typescript",
  sh: "bash",
  shell: "bash",
  py: "python",
  yml: "yaml",
  md: "markdown",
};

function safeImage(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function safeLink(value: unknown) {
  if (typeof value !== "string") return null;
  let href = value.trim();
  if (!href || /[\u0000-\u001f\u007f\\]/.test(href)) return null;

  if (/^(?:www\.)?[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}(?::\d{1,5})?(?:[/?#][^\s]*)?$/i.test(href)) {
    href = "https://" + href;
  }

  if (href.startsWith("#")) return href.length > 1 ? href : null;
  if (href.startsWith("/") && !href.startsWith("//")) {
    try {
      return new URL(href, "https://rikiiskandar.my.id").origin === "https://rikiiskandar.my.id"
        ? href
        : null;
    } catch {
      return null;
    }
  }
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+(?:\?[^\s]*)?$/i.test(href)) return href;
  if (/^tel:\+?[0-9().\-\s]{5,}$/i.test(href)) return href;

  try {
    const url = new URL(href);
    return ["https:", "http:"].includes(url.protocol) && url.hostname &&
      !url.username && !url.password ? url.toString() : null;
  } catch {
    return null;
  }
}

function nodeText(node: Node): string {
  if (node.type === "text") return node.text ?? "";
  return (node.content ?? []).map(nodeText).join("");
}

export function getBlogHeadings(content: Record<string, unknown>): BlogHeading[] {
  const headings: BlogHeading[] = [];
  const visit = (nodes: Node[]) => {
    for (const node of nodes) {
      if (node.type === "heading") {
        const text = nodeText(node).trim();
        if (text) {
          headings.push({
            id: `bagian-${headings.length + 1}`,
            level: Math.min(4, Math.max(2, Number(node.attrs?.level) || 2)),
            text,
          });
        }
      }
      if (node.content?.length) visit(node.content);
    }
  };

  if (Array.isArray(content.content)) visit(content.content as Node[]);
  return headings.filter((heading) => heading.text.length > 0);
}

function renderText(node: Node, key: string): ReactNode {
  let output: ReactNode = node.text ?? "";
  for (const mark of node.marks ?? []) {
    if (mark.type === "bold") output = <strong key={key}>{output}</strong>;
    else if (mark.type === "italic") output = <em key={key}>{output}</em>;
    else if (mark.type === "underline") output = <u key={key}>{output}</u>;
    else if (mark.type === "strike") output = <s key={key}>{output}</s>;
    else if (mark.type === "code") output = <code key={key}>{output}</code>;
    else if (mark.type === "link") {
      const href = safeLink(mark.attrs?.href);
      if (href) {
        const opensExternalWebPage = /^https?:\/\//i.test(href);
        output = (
          <a
            key={key}
            href={href}
            target={opensExternalWebPage ? "_blank" : undefined}
            rel={opensExternalWebPage ? "noopener noreferrer" : undefined}
          >
            {output}
          </a>
        );
      }
    }
  }
  return output;
}

async function renderCodeBlock(node: Node, key: string): Promise<ReactNode> {
  const code = (node.content ?? []).map(nodeText).join("");
  const rawLanguage = typeof node.attrs?.language === "string"
    ? node.attrs.language.toLowerCase().trim()
    : "";
  const displayLanguage = allowedLanguages.has(rawLanguage) ? rawLanguage : "text";
  const language = (allowedLanguages.has(rawLanguage)
    ? languageAliases[rawLanguage] ?? rawLanguage
    : "plaintext") as BundledLanguage;

  try {
    const html = await codeToHtml(code, { lang: language, theme: "github-dark" });
    return (
      <section className="blog-code-block" key={key} aria-label={`Contoh kode ${displayLanguage}`}>
        <div className="blog-code-toolbar">
          <span>{displayLanguage === "text" ? "Kode" : displayLanguage}</span>
          <BlogCodeCopy code={code} />
        </div>
        <div className="blog-code-content" dangerouslySetInnerHTML={{ __html: html }} />
      </section>
    );
  } catch {
    return (
      <section className="blog-code-block" key={key}>
        <div className="blog-code-toolbar">
          <span>{displayLanguage === "text" ? "Kode" : displayLanguage}</span>
          <BlogCodeCopy code={code} />
        </div>
        <pre><code>{code}</code></pre>
      </section>
    );
  }
}

async function renderNode(
  node: Node,
  index: number,
  headingCounter: { value: number },
): Promise<ReactNode> {
  const key = `${node.type ?? "node"}-${index}`;
  const headingId = node.type === "heading" && nodeText(node).trim()
    ? `bagian-${++headingCounter.value}`
    : undefined;
  const children = await Promise.all(
    (node.content ?? []).map((child, childIndex) =>
      renderNode(child, childIndex, headingCounter),
    ),
  );

  switch (node.type) {
    case "text":
      return renderText(node, key);
    case "paragraph": {
      const align = ["left", "center", "right", "justify"].includes(String(node.attrs?.textAlign))
        ? node.attrs?.textAlign as "left" | "center" | "right" | "justify"
        : undefined;
      return <p key={key} style={align ? { textAlign: align } : undefined}>{children}</p>;
    }
    case "heading": {
      const level = Math.min(4, Math.max(2, Number(node.attrs?.level) || 2));
      const align = ["left", "center", "right", "justify"].includes(String(node.attrs?.textAlign))
        ? node.attrs?.textAlign as "left" | "center" | "right" | "justify"
        : undefined;
      const style = align ? { textAlign: align } : undefined;
      if (level === 2) return <h2 id={headingId} key={key} style={style}>{children}</h2>;
      if (level === 3) return <h3 id={headingId} key={key} style={style}>{children}</h3>;
      return <h4 id={headingId} key={key} style={style}>{children}</h4>;
    }
    case "bulletList":
      return <ul key={key}>{children}</ul>;
    case "orderedList":
      return <ol key={key}>{children}</ol>;
    case "taskList":
      return <ul key={key} className="blog-task-list">{children}</ul>;
    case "taskItem":
      return (
        <li key={key} className="blog-task-item">
          <input type="checkbox" checked={Boolean(node.attrs?.checked)} readOnly aria-label="Item checklist" />
          <div>{children}</div>
        </li>
      );
    case "listItem":
      return <li key={key}>{children}</li>;
    case "table":
      return <div key={key} className="blog-table-wrap"><table><tbody>{children}</tbody></table></div>;
    case "tableRow":
      return <tr key={key}>{children}</tr>;
    case "tableHeader":
      return <th key={key}>{children}</th>;
    case "tableCell":
      return <td key={key}>{children}</td>;
    case "blockquote":
      return <blockquote key={key}>{children}</blockquote>;
    case "callout":
    case "calloutBlock": {
      const rawVariant = typeof node.attrs?.variant === "string"
        ? node.attrs.variant.toLowerCase()
        : "info";
      const variant = ["info", "tip", "success", "warning", "danger"].includes(rawVariant)
        ? rawVariant
        : "info";
      const title = typeof node.attrs?.title === "string" ? node.attrs.title : "";
      return (
        <aside
          key={key}
          className={`blog-callout blog-callout--${variant}`}
          role={variant === "danger" || variant === "warning" ? "alert" : "note"}
        >
          {title ? <strong className="blog-callout-title">{title}</strong> : null}
          <div>{children}</div>
        </aside>
      );
    }
    case "codeBlock":
      return renderCodeBlock(node, key);
    case "horizontalRule":
      return <hr key={key} />;
    case "hardBreak":
      return <br key={key} />;
    case "image": {
      const src = safeImage(node.attrs?.src);
      if (!src) return null;
      const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "";
      const width = typeof node.attrs?.width === "string" &&
        /^(?:25|33|50|66|75|100)%$/.test(node.attrs.width)
        ? node.attrs.width
        : "100%";
      const align = ["left", "center", "right"].includes(String(node.attrs?.align))
        ? String(node.attrs?.align) as "left" | "center" | "right"
        : "center";
      const caption = typeof node.attrs?.caption === "string"
        ? node.attrs.caption.slice(0, 240)
        : "";
      const candidateHref = safeLink(node.attrs?.href);
      const href = candidateHref && /^https?:\/\//i.test(candidateHref)
        ? candidateHref
        : null;
      const figureStyle = {
        width,
        maxWidth: "100%",
        marginLeft: align === "right" ? "auto" : align === "center" ? "auto" : "0",
        marginRight: align === "left" ? "auto" : align === "center" ? "auto" : "0",
      };
      return (
        <figure key={key} className={`blog-inline-image blog-inline-image--${align}`} style={figureStyle}>
          {href ? (
            <a href={href} target="_blank" rel="noopener noreferrer" className="blog-inline-image-link">
              <Image
                src={src}
                alt={alt}
                width={1200}
                height={675}
                unoptimized={!isOptimizableBlogImage(src)}
                sizes="(max-width: 760px) 100vw, 760px"
              />
            </a>
          ) : (
            <BlogImageLightbox
              src={src}
              alt={alt}
              width={1200}
              height={675}
              unoptimized={!isOptimizableBlogImage(src)}
              sizes="(max-width: 760px) 100vw, 760px"
            />
          )}
          {caption || alt ? <figcaption>{caption || alt}</figcaption> : null}
        </figure>
      );
    }
    default:
      return <span key={key}>{children}</span>;
  }
}

export async function BlogContent({ content }: { content: Record<string, unknown> }) {
  const nodes = Array.isArray(content.content) ? content.content as Node[] : [];
  const headingCounter = { value: 0 };
  const rendered = await Promise.all(
    nodes.map((node, index) => renderNode(node, index, headingCounter)),
  );
  return <div className="blog-prose">{rendered}</div>;
}
