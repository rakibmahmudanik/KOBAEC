import { cn, slugify } from "@/lib/utils";

/**
 * Extracts level-2 headings (##) from policy text to build a section index.
 */
export function extractPolicySections(source: string): { id: string; title: string }[] {
  const seen = new Map<string, number>();
  const sections: { id: string; title: string }[] = [];

  for (const raw of source.replace(/\r\n/g, "\n").split("\n")) {
    const match = raw.trim().match(/^##\s+(.*)$/);
    if (!match) continue;
    const title = match[1].trim();
    const base = slugify(title) || "section";
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    sections.push({ id: count === 1 ? base : `${base}-${count}`, title });
  }

  return sections;
}

/**
 * Renders stored policy and announcement text.
 *
 * Content is authored in a deliberately small Markdown subset (## headings,
 * lists, **bold**, paragraphs) and rendered by walking the source rather than
 * injecting HTML. Policy text is written by admins, but "trusted author" is
 * not a security model — nothing here reaches `dangerouslySetInnerHTML`.
 */
export function PolicyContent({
  content,
  className,
}: {
  content: string;
  className?: string;
}) {
  const blocks = parseBlocks(content);
  const seenHeadingIds = new Map<string, number>();

  const nextHeadingId = (title: string) => {
    const base = slugify(title) || "section";
    const count = (seenHeadingIds.get(base) ?? 0) + 1;
    seenHeadingIds.set(base, count);
    return count === 1 ? base : `${base}-${count}`;
  };

  return (
    <div className={cn("prose-kobaec", className)}>
      {blocks.map((block, i) => {
        switch (block.type) {
          case "h2":
            return (
              <h2 key={i} id={nextHeadingId(block.text)} className="scroll-mt-24">
                {renderInline(block.text)}
              </h2>
            );
          case "h3":
            return <h3 key={i}>{renderInline(block.text)}</h3>;
          case "ul":
            return (
              <ul key={i}>
                {block.items.map((item, j) => (
                  <li key={j}>{renderInline(item)}</li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={i}>
                {block.items.map((item, j) => (
                  <li key={j}>{renderInline(item)}</li>
                ))}
              </ol>
            );
          default:
            return <p key={i}>{renderInline(block.text)}</p>;
        }
      })}
    </div>
  );
}

type Block =
  | { type: "h2" | "h3" | "p"; text: string }
  | { type: "ul" | "ol"; items: string[] };

function parseBlocks(source: string): Block[] {
  const blocks: Block[] = [];
  const lines = source.replace(/\r\n/g, "\n").split("\n");

  let listItems: string[] = [];
  let listType: "ul" | "ol" | null = null;
  let paragraph: string[] = [];

  function flushList() {
    if (listType && listItems.length > 0) {
      blocks.push({ type: listType, items: listItems });
    }
    listItems = [];
    listType = null;
  }

  function flushParagraph() {
    if (paragraph.length > 0) {
      blocks.push({ type: "p", text: paragraph.join(" ") });
      paragraph = [];
    }
  }

  for (const raw of lines) {
    const line = raw.trim();

    if (line === "") {
      flushParagraph();
      flushList();
      continue;
    }

    const h3 = line.match(/^###\s+(.*)$/);
    if (h3) {
      flushParagraph();
      flushList();
      blocks.push({ type: "h3", text: h3[1] });
      continue;
    }

    const h2 = line.match(/^##\s+(.*)$/);
    if (h2) {
      flushParagraph();
      flushList();
      blocks.push({ type: "h2", text: h2[1] });
      continue;
    }

    const bullet = line.match(/^[-–—*]\s+(.*)$/);
    if (bullet) {
      flushParagraph();
      if (listType === "ol") flushList();
      listType = "ul";
      listItems.push(bullet[1]);
      continue;
    }

    const numbered = line.match(/^\d+\.\s+(.*)$/);
    if (numbered) {
      flushParagraph();
      if (listType === "ul") flushList();
      listType = "ol";
      listItems.push(numbered[1]);
      continue;
    }

    flushList();
    paragraph.push(line);
  }

  flushParagraph();
  flushList();

  return blocks;
}

/** Handles **bold** only; everything else stays literal text. */
function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) return <strong key={i}>{bold[1]}</strong>;
    return <span key={i}>{part}</span>;
  });
}
