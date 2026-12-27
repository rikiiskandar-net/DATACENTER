import { Node, mergeAttributes } from "@tiptap/core";

const variants = new Set(["info", "tip", "success", "warning", "danger"]);

export const BlogCallout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  isolating: true,

  addAttributes() {
    return {
      variant: {
        default: "info",
        parseHTML: (element) => element.getAttribute("data-variant") ?? "info",
      },
      title: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-title") ?? "",
      },
    };
  },

  parseHTML() {
    return [{
      tag: "aside[data-blog-callout]",
      contentElement: (element) => element.querySelector(".blog-editor-callout-content") ?? element,
    }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const variant = typeof node.attrs.variant === "string" && variants.has(node.attrs.variant)
      ? node.attrs.variant
      : "info";
    const title = typeof node.attrs.title === "string" ? node.attrs.title : "";

    return [
      "aside",
      mergeAttributes(HTMLAttributes, {
        "data-blog-callout": "",
        "data-variant": variant,
        "data-title": title,
        class: `blog-editor-callout blog-editor-callout--${variant}`,
      }),
      ...(title ? [["strong", { class: "blog-editor-callout-title", contenteditable: "false" }, title]] : []),
      ["div", { class: "blog-editor-callout-content" }, 0],
    ];
  },
});
