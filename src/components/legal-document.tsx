import { Fragment, type ReactNode } from "react";

type Block =
  | { type: "heading"; level: 1 | 2; text: string }
  | { type: "paragraph"; lines: string[] }
  | { type: "list"; items: string[] };

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, index) =>
    part.startsWith("**") && part.endsWith("**")
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : <Fragment key={index}>{part}</Fragment>,
  );
}

function blocks(markdown: string): Block[] {
  const result: Block[] = [];
  const lines = markdown.replace(/\r/g, "").split("\n");
  for (let index = 0; index < lines.length;) {
    const line = lines[index].trim();
    if (!line) { index += 1; continue; }
    if (line.startsWith("## ")) { result.push({ type: "heading", level: 2, text: line.slice(3) }); index += 1; continue; }
    if (line.startsWith("# ")) { result.push({ type: "heading", level: 1, text: line.slice(2) }); index += 1; continue; }
    if (line.startsWith("- ")) {
      const items: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith("- ")) items.push(lines[index++].trim().slice(2));
      result.push({ type: "list", items });
      continue;
    }
    const paragraph: string[] = [];
    while (index < lines.length) {
      const next = lines[index].trim();
      if (!next || next.startsWith("# ") || next.startsWith("## ") || next.startsWith("- ")) break;
      paragraph.push(next.replace(/  $/, ""));
      index += 1;
    }
    result.push({ type: "paragraph", lines: paragraph });
  }
  return result;
}

export function LegalDocument({ markdown }: { markdown: string }) {
  return (
    <article className="legal-document">
      {blocks(markdown).map((block, index) => {
        if (block.type === "heading") return block.level === 1
          ? <h1 key={index}>{block.text}</h1>
          : <h2 key={index}>{block.text}</h2>;
        if (block.type === "list") return <ul key={index}>{block.items.map((item) => <li key={item}>{inline(item)}</li>)}</ul>;
        return <p key={index}>{block.lines.map((line, lineIndex) => <Fragment key={lineIndex}>{inline(line)}{lineIndex < block.lines.length - 1 && <br />}</Fragment>)}</p>;
      })}
    </article>
  );
}
