import React from "react";
import { href, isExternal } from "./api";

/** "Click here" / "here" / a bare URL is not descriptive: label it from the target (file name or host). */
function linkLabel(text: string, url: string): string {
  if (!/^(click here|here|link|more|read more|https?:\/\/\S+)[.!:]*$/i.test(text.trim())) return text;
  try {
    const u = new URL(url, "http://x");
    const file = decodeURIComponent(u.pathname.split("/").filter(Boolean).pop() ?? "").replace(/\.[A-Za-z0-9]{2,5}$/, "").replace(/[_-]+/g, " ").trim();
    return file ? `Open: ${file}` : `Open: ${u.hostname === "x" ? "details" : u.hostname.replace(/^www\./, "")}`;
  } catch { return "Open the linked page"; }
}

/** Tiny, safe Markdown subset (paragraphs, "- " bullets, tables, [text](url), ![alt](img), **bold**). Output is escaped React nodes.
 *  E-mail addresses and phone numbers are already masked by the API. */
function inline(text: string, key: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /!\[([^\]]*)\]\(([^)]+)\)|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[2] !== undefined) out.push(<img key={`${key}${i++}`} src={href(m[2])} alt={m[1] || "Illustration from the event page"} loading="lazy" />);
    else if (m[4] !== undefined) {
      const ext = isExternal(m[4]);
      out.push(<a key={`${key}${i++}`} href={href(m[4])} {...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{linkLabel(m[3], m[4])}</a>);
    } else out.push(<strong key={`${key}${i++}`}>{m[5]}</strong>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ source }: { source: string }) {
  const lines = source.split("\n");
  const nodes: React.ReactNode[] = [];
  let i = 0, k = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    if (/^- /.test(l)) {
      const items: string[] = [];
      while (i < lines.length && /^- /.test(lines[i])) items.push(lines[i++].slice(2));
      nodes.push(<ul key={k++}>{items.map((t, j) => <li key={j}>{inline(t, `l${k}${j}`)}</li>)}</ul>);
    } else if (/^\|/.test(l)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\|/.test(lines[i])) {
        const cells = lines[i++].replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        if (!cells.every((c) => /^-+$/.test(c))) rows.push(cells);
      }
      nodes.push(
        <div className="table-wrap" key={k++} role="region" aria-label="Table" tabIndex={0}>
          <table><tbody>{rows.map((r, a) => <tr key={a}>{r.map((c, b) => (a === 0 ? <th key={b} scope="col">{inline(c, `t${a}${b}`)}</th> : <td key={b}>{inline(c, `t${a}${b}`)}</td>))}</tr>)}</tbody></table>
        </div>
      );
    } else { nodes.push(<p key={k++}>{inline(l, `p${k}`)}</p>); i++; }
  }
  return <div className="md">{nodes}</div>;
}
