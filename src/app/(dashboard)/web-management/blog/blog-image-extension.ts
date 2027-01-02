import TiptapImage from "@tiptap/extension-image";

const safeAlign = new Set(["left", "center", "right"]);
const safeWidth = /^(?:25|33|50|66|75|100)%$/;

export const BlogImage = TiptapImage.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: "100%",
        parseHTML: (element) => {
          const value = element.getAttribute("data-width");
          return value && safeWidth.test(value) ? value : "100%";
        },
        renderHTML: (attributes) => {
          const width = typeof attributes.width === "string" && safeWidth.test(attributes.width)
            ? attributes.width
            : "100%";
          return { "data-width": width, style: `width:${width};height:auto;max-width:100%` };
        },
      },
      align: {
        default: "center",
        parseHTML: (element) => {
          const value = element.getAttribute("data-align");
          return value && safeAlign.has(value) ? value : "center";
        },
        renderHTML: (attributes) => {
          const align = typeof attributes.align === "string" && safeAlign.has(attributes.align)
            ? attributes.align
            : "center";
          const margin = align === "left" ? "0 auto 0 0" : align === "right" ? "0 0 0 auto" : "0 auto";
          return { "data-align": align, style: `display:block;max-width:100%;height:auto;margin:${margin}` };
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
