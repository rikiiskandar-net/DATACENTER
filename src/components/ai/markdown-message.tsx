"use client";

import { Fragment, createElement, type ReactNode } from "react";

type InlineToken = {
  type: "text" | "code" | "strong" | "em" | "link";
  value: string;
  href?: string;
};

function parseInline(source: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*|_([^_]+)_/g;
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(source)) !== null) {
    if (match.index > cursor) tokens.push({ type: "text", value: source.slice(cursor, match.index) });
    if (match[1] && match[2]) tokens.push({ type: "link", value: match[1], href: match[2] });
    else if (match[3]) tokens.push({ type: "code", value: match[3] });
    else if (match[4] || match[5]) tokens.push({ type: "strong", value: match[4] ?? match[5] ?? "" });
    else if (match[6] || match[7]) tokens.push({ type: "em", value: match[6] ?? match[7] ?? "" });
    cursor = pattern.lastIndex;
  }

  if (cursor < source.length) tokens.push({ type: "text", value: source.slice(cursor) });
  return tokens;
}

function renderInline(source: string, keyPrefix: string): ReactNode[] {
  return parseInline(source).map((token, index) => {
    const key = keyPrefix + "-" + index;
    if (token.type === "code") return createElement("code", { className: "ai-md-inline-code", key }, token.value);
    if (token.type === "strong") return createElement("strong", { key }, token.value);
    if (token.type === "em") return createElement("em", { key }, token.value);
    if (token.type === "link" && token.href) {
      return createElement("a", { href: token.href, key, target: "_blank", rel: "noopener noreferrer" }, token.value);
    }
    return createElement(Fragment, { key }, token.value);
  });
}

function splitTableRow(row: string): string[] {
  return row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
}

function isTableDivider(line: string): boolean {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

export function MarkdownMessage({ content }: { content: string }) {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }

    const fence = line.match(/^\s*```([\w+-]*)\s*$/);
    if (fence) {
      const language = fence[1] || "text";
      index += 1;
      const code: string[] = [];
      while (index < lines.length && !/^\s*```\s*$/.test(lines[index])) {
        code.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(createElement("pre", { className: "ai-md-code-block", key: "code-" + index },
        createElement("code", { "data-language": language }, code.join("\n")),
      ));
      continue;
    }

    if (index + 1 < lines.length && line.includes("|") && isTableDivider(lines[index + 1])) {
      const headers = splitTableRow(line);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].includes("|") && lines[index].trim()) {
        rows.push(splitTableRow(lines[index]));
        index += 1;
      }
      blocks.push(createElement("div", { className: "ai-md-table-wrap", key: "table-" + index },
        createElement("table", { className: "ai-md-table" },
          createElement("thead", null, createElement("tr", null, headers.map((cell, cellIndex) =>
            createElement("th", { key: cellIndex }, renderInline(cell, "th-" + index + "-" + cellIndex)),
          ))),
          createElement("tbody", null, rows.map((row, rowIndex) =>
            createElement("tr", { key: rowIndex }, headers.map((_, cellIndex) =>
              createElement("td", { key: cellIndex }, renderInline(row[cellIndex] ?? "", "td-" + index + "-" + rowIndex + "-" + cellIndex)),
            )),
          )),
        ),
      ));
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      blocks.push(createElement("h" + level, { className: "ai-md-heading", key: "heading-" + index }, renderInline(heading[2], "heading-" + index)));
      index += 1;
      continue;
    }

    if (/^\s*(---+|___+|\*\*\*+)\s*$/.test(line)) {
      blocks.push(createElement("hr", { className: "ai-md-rule", key: "hr-" + index }));
      index += 1;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) {
        quote.push(lines[index].replace(/^\s*>\s?/, ""));
        index += 1;
      }
      blocks.push(createElement("blockquote", { className: "ai-md-quote", key: "quote-" + index },
        quote.map((item, quoteIndex) => createElement("p", { key: quoteIndex }, renderInline(item, "quote-" + index + "-" + quoteIndex))),
      ));
      continue;
    }

    if (/^\s*[-*+]\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]\s+/.test(line);
      const items: ReactNode[] = [];
      while (index < lines.length) {
        const item = lines[index].match(ordered ? /^\s*\d+[.)]\s+(.+)$/ : /^\s*[-*+]\s+(.+)$/);
        if (!item) break;
        items.push(createElement("li", { key: items.length }, renderInline(item[1], "list-" + index)));
        index += 1;
      }
      blocks.push(createElement(ordered ? "ol" : "ul", { className: "ai-md-list", key: "list-" + index }, items));
      continue;
    }

    const paragraph: string[] = [line];
    index += 1;
    while (index < lines.length && lines[index].trim() &&
      !/^\s*```/.test(lines[index]) &&
      !/^#{1,4}\s+/.test(lines[index]) &&
      !/^\s*>/.test(lines[index]) &&
      !/^\s*[-*+]\s+/.test(lines[index]) &&
      !/^\s*\d+[.)]\s+/.test(lines[index]) &&
      !/^\s*(---+|___+|\*\*\*+)\s*$/.test(lines[index])) {
      if (index + 1 < lines.length && lines[index].includes("|") && isTableDivider(lines[index + 1])) break;
      paragraph.push(lines[index]);
      index += 1;
    }
    blocks.push(createElement("p", { className: "ai-md-paragraph", key: "paragraph-" + index },
      paragraph.map((part, partIndex) => createElement(Fragment, { key: partIndex },
        partIndex > 0 ? createElement("br") : null,
        ...renderInline(part, "paragraph-" + index + "-" + partIndex),
      )),
    ));
  }

  return createElement("div", { className: "ai-markdown" }, blocks);
}
