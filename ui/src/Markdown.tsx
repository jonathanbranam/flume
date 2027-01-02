import { type ComponentProps, memo } from "react";
import ReactMarkdown, { type Components, type ExtraProps } from "react-markdown";
import { type Context, resolveLink, resolveWiki, type Target } from "./links.ts";
import { type Lines, rehypeHeadingIds, rehypeOwnFootnotes, remarkPlugins } from "./plugins.ts";

type AnchorProps = ComponentProps<"a"> & ExtraProps & { "data-wiki"?: string };

function Linked({ to, children, ...props }: ComponentProps<"a"> & { to: Target }) {
  if (to.type === "missing") return <span className="missing">{children}</span>;
  if (to.type === "external") {
    return (
      <a {...props} href={to.href} rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  // An image is left to the browser; the router follows the others.
  return (
    <a {...props} href={to.href} data-full={to.type === "image" || undefined}>
      {children}
    </a>
  );
}

function components(context: Context): Components {
  return {
    a({ node, href, "data-wiki": wiki, ...props }: AnchorProps) {
      // A footnote's links stay on the page, whatever a link to a heading does.
      if ("data-footnote-ref" in props || "data-footnote-backref" in props) {
        return <a {...props} href={href} />;
      }
      const target =
        wiki === undefined ? resolveLink(href ?? "", context) : resolveWiki(wiki, context);
      return <Linked {...props} to={target} />;
    },
    img({ src, alt, title }) {
      const target = resolveLink(typeof src === "string" ? src : "", context);
      if (target.type === "image") return <img src={target.href} alt={alt ?? ""} title={title} />;
      const text = alt || "image";
      // The pages load nothing from other sites, so an image from one is a link to it.
      return <Linked to={target.type === "external" ? target : { type: "missing" }}>{text}</Linked>;
    },
    table({ node, ...props }) {
      return (
        <div className="scroll">
          <table {...props} />
        </div>
      );
    },
  };
}

type MarkdownProps = {
  text: string;
  context: Context;
  /** Shows only these parts of the text. */
  parts?: Lines[];
  /** For one of several texts on a page: its ids begin with this, and its headings have none. */
  prefix?: string;
};

/** The whole text of a document, parsed once and never cut up (bridle-ui's bug). */
export const Markdown = memo(function Markdown({ text, context, parts, prefix }: MarkdownProps) {
  return (
    <ReactMarkdown
      remarkPlugins={remarkPlugins(parts)}
      remarkRehypeOptions={prefix === undefined ? {} : { clobberPrefix: prefix }}
      rehypePlugins={prefix === undefined ? [rehypeHeadingIds] : [[rehypeOwnFootnotes, prefix]]}
      components={components(context)}
    >
      {text}
    </ReactMarkdown>
  );
});
