import TiptapImage from "@tiptap/extension-image";

const safeAlign = new Set(["left", "center", "right"]);
const safeWidth = /^(?:25|33|50|66|75|100)%$/;

export const BlogImage = TiptapImage.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: "100%",
        parseHTML: (element) => element.getAttribute("data-width") ?? "100%",
        renderHTML: (attributes) => {
          const width = typeof attributes.width === "string" && safeWidth.test(attributes.width)
            ? attributes.width
            : "100%";
          return { "data-width": width, style: `width:${width};height:auto` };
        },
      },
      align: {
        default: "center",
        parseHTML: (element) => element.getAttribute("data-align") ?? "center",
        renderHTML: (attributes) => {
          const align = typeof attributes.align === "string" && safeAlign.has(attributes.align)
            ? attributes.align
            : "center";
          const margin = align === "left" ? "0 auto 0 0" : align === "right" ? "0 0 0 auto" : "0 auto";
          return { "data-align": align, style: `width:var(--blog-image-width, 100%);max-width:100%;height:auto;display:block;margin:${margin}` };
        },
      },
      href: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-href"),
        renderHTML: (attributes) => typeof attributes.href === "string" && attributes.href
          ? { "data-href": attributes.href }
          : {},
      },
      caption: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-caption") ?? "",
        renderHTML: (attributes) => typeof attributes.caption === "string" && attributes.caption
          ? { "data-caption": attributes.caption }
          : {},
      },
    };
  },
});
