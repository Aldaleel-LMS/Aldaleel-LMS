import { Fragment } from "react";
import { parseRichText, type Inline } from "@/lib/content/rich-text";

function Inlines({ nodes }: { nodes: Inline[] }) {
  return (
    <>
      {nodes.map((n, i) => {
        switch (n.kind) {
          case "text":
            return <Fragment key={i}>{n.text}</Fragment>;
          case "br":
            return <br key={i} />;
          case "bold":
            return (
              <strong key={i} className="font-bold text-ink">
                <Inlines nodes={n.children} />
              </strong>
            );
          case "italic":
            return (
              <em key={i}>
                <Inlines nodes={n.children} />
              </em>
            );
          case "link":
            return (
              <a key={i} href={n.href} target="_blank" rel="noopener noreferrer" className="underline">
                <Inlines nodes={n.children} />
              </a>
            );
        }
      })}
    </>
  );
}

/**
 * Renders staff-written lesson or article text with light formatting (see
 * lib/content/rich-text). No HTML is interpreted. Text direction follows the
 * text itself, so Arabic reads right to left and English left to right.
 */
export function RichText({ text, className = "" }: { text: string | null | undefined; className?: string }) {
  const blocks = parseRichText(text);
  if (blocks.length === 0) return null;
  return (
    <div dir="auto" className={`flex max-w-3xl flex-col gap-4 leading-8 ${className}`}>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case "heading": {
            const cls =
              b.level === 2
                ? "mt-4 text-2xl font-bold leading-snug text-brand-deep first:mt-0"
                : b.level === 3
                  ? "mt-3 text-xl font-bold leading-snug text-brand first:mt-0"
                  : "mt-2 text-lg font-semibold leading-snug text-ink first:mt-0";
            const Tag = `h${b.level}` as "h2" | "h3" | "h4";
            return (
              <Tag key={i} dir="auto" className={cls}>
                <Inlines nodes={b.children} />
              </Tag>
            );
          }
          case "paragraph":
            return (
              <p key={i} dir="auto">
                <Inlines nodes={b.children} />
              </p>
            );
          case "list": {
            const cls = `flex flex-col gap-1.5 ps-6 ${b.ordered ? "list-decimal" : "list-disc"} marker:text-brand-2`;
            const items = b.items.map((it, j) => (
              <li key={j} className="ps-1">
                <Inlines nodes={it} />
              </li>
            ));
            return b.ordered ? (
              <ol key={i} dir="auto" start={b.start} className={cls}>
                {items}
              </ol>
            ) : (
              <ul key={i} dir="auto" className={cls}>
                {items}
              </ul>
            );
          }
          case "quote":
            return (
              <blockquote
                key={i}
                dir="auto"
                className="rounded-e-lg border-s-4 border-teal bg-teal-light px-4 py-3 text-ink"
              >
                <Inlines nodes={b.children} />
              </blockquote>
            );
          case "rule":
            return <hr key={i} className="my-2 border-line" />;
        }
      })}
    </div>
  );
}
