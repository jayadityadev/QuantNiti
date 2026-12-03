import React from "react";

/**
 * Renders the small markdown subset NitiBot replies use: paragraphs, bullet and numbered lists,
 * headings (shown as bold lines), bold, italics, inline code and links.
 *
 * It builds React elements only, so raw HTML in a reply stays text. Links open only for http(s)
 * and mailto targets; any other target (javascript:, data:, ...) leaves the label as plain text.
 */

const BULLET = /^\s*[-*•]\s+(.*)$/;
const NUMBERED = /^\s*(\d+)[.)]\s+(.*)$/;
const HEADING = /^\s*#{1,6}\s+(.*)$/;

// One alternative per inline form; the first match wins, left to right
const INLINE = new RegExp(
  [
    "`([^`\\n]+)`", // 1: code
    "\\*\\*(?!\\s)([^*\\n]+?)(?<!\\s)\\*\\*", // 2: bold
    "(?<![\\w])__(?!\\s)([^_\\n]+?)(?<!\\s)__(?![\\w])", // 3: bold
    "\\[([^\\]\\n]+)\\]\\(([^)\\s]+)\\)", // 4, 5: link
    "\\*(?!\\s)([^*\\n]+?)(?<!\\s)\\*", // 6: italics
    "(?<![\\w])_(?!\\s)([^_\\n]+?)(?<!\\s)_(?![\\w])", // 7: italics
  ].join("|"),
  "g"
);

const SAFE_HREF = /^(https?:\/\/|mailto:)/i;

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(INLINE)) {
    const start = m.index ?? 0;
    if (start > last) out.push(text.slice(last, start));
    const key = `${keyPrefix}-${n++}`;
    if (m[1] !== undefined) {
      out.push(
        <code key={key} className="font-mono text-[11px] px-1 py-px rounded bg-paper-3">
          {m[1]}
        </code>
      );
    } else if (m[2] !== undefined || m[3] !== undefined) {
      out.push(
        <strong key={key} className="font-semibold">
          {renderInline(m[2] ?? m[3], key)}
        </strong>
      );
    } else if (m[4] !== undefined) {
      const href = m[5];
      out.push(
        SAFE_HREF.test(href) ? (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="text-accent underline">
            {renderInline(m[4], key)}
          </a>
        ) : (
          <React.Fragment key={key}>{m[4]}</React.Fragment>
        )
      );
    } else {
      out.push(<em key={key}>{renderInline(m[6] ?? m[7], key)}</em>);
    }
    last = start + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

type Block =
  | { kind: "p"; lines: string[] }
  | { kind: "h"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; start: number; items: string[] };

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    const prev = blocks[blocks.length - 1];
    const bullet = BULLET.exec(line);
    const numbered = NUMBERED.exec(line);
    const heading = HEADING.exec(line);
    if (line.trim() === "") {
      blocks.push({ kind: "p", lines: [] }); // a blank line ends the current block
    } else if (bullet) {
      if (prev?.kind === "ul") prev.items.push(bullet[1]);
      else blocks.push({ kind: "ul", items: [bullet[1]] });
    } else if (numbered) {
      if (prev?.kind === "ol") prev.items.push(numbered[2]);
      else blocks.push({ kind: "ol", start: Number(numbered[1]), items: [numbered[2]] });
    } else if (heading) {
      blocks.push({ kind: "h", text: heading[1] });
    } else if (prev?.kind === "p" && prev.lines.length > 0) {
      prev.lines.push(line);
    } else {
      blocks.push({ kind: "p", lines: [line] });
    }
  }
  return blocks.filter((b) => b.kind !== "p" || b.lines.length > 0);
}

export const ChatMarkdown: React.FC<{ text: string }> = ({ text }) => (
  <div className="flex flex-col gap-2 break-words">
    {parseBlocks(text).map((block, i) => {
      const key = `b${i}`;
      switch (block.kind) {
        case "h":
          return (
            <p key={key} className="font-semibold">
              {renderInline(block.text, key)}
            </p>
          );
        case "ul":
          return (
            <ul key={key} className="list-disc pl-4 flex flex-col gap-1">
              {block.items.map((item, j) => (
                <li key={j}>{renderInline(item, `${key}-${j}`)}</li>
              ))}
            </ul>
          );
        case "ol":
          return (
            <ol key={key} start={block.start} className="list-decimal pl-4 flex flex-col gap-1">
              {block.items.map((item, j) => (
                <li key={j}>{renderInline(item, `${key}-${j}`)}</li>
              ))}
            </ol>
          );
        default:
          return (
            <p key={key}>
              {block.lines.map((line, j) => (
                <React.Fragment key={j}>
                  {j > 0 && <br />}
                  {renderInline(line, `${key}-${j}`)}
                </React.Fragment>
              ))}
            </p>
          );
      }
    })}
  </div>
);
