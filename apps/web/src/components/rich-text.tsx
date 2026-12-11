/**
 * Saathi's replies use a little Markdown: **bold**, *italic*, and lines starting with "-", "*", "•" or "1.".
 * This draws them as bold words, paragraphs and lists, so nobody sees stray stars. Nothing else is interpreted,
 * and no HTML from the text is ever rendered.
 */
export function RichText({ text, className = "" }: { text: string; className?: string }) {
  const blocks: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];

  const flushPara = () => {
    if (para.length) blocks.push(<p key={blocks.length}>{inline(para.join("\n"))}</p>);
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    blocks.push(
      <Tag key={blocks.length} className={`flex flex-col gap-1 pl-5 ${list.ordered ? "list-decimal" : "list-disc"} marker:text-brand/70`}>
        {list.items.map((item, i) => (
          <li key={i}>{inline(item)}</li>
        ))}
      </Tag>,
    );
    list = null;
  };

  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    const bullet = /^\s*(?:[-*•])\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      flushPara();
      const ordered = !!numbered;
      if (list && list.ordered !== ordered) flushList();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? numbered)![1]);
    } else if (!line.trim()) {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();

  return <div className={`flex flex-col gap-2.5 ${className}`}>{blocks}</div>;
}

/** **bold** and *italic* inside one line or paragraph; everything else stays plain text. */
function inline(text: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const pattern = /\*\*(.+?)\*\*|(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])/g;
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(m[1] !== undefined ? <strong key={m.index} className="font-semibold">{m[1]}</strong> : <em key={m.index}>{m[2]}</em>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  // Keep single line breaks inside a paragraph.
  return out.flatMap((part, i): React.ReactNode[] =>
    typeof part === "string" ? part.split("\n").flatMap((piece, j) => (j ? [<br key={`${i}-${j}`} />, piece] : [piece])) : [part],
  );
}

/** The text without Markdown marks, for reading aloud. */
export function plainText(text: string) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])/g, "$1")
    .replace(/^\s*[-*•]\s+/gm, "");
}
