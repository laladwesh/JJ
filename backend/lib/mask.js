// Public-output privacy helpers: addresses stay plain in MongoDB but are never sent to the browser as-is.
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
export const obfuscateEmail = (e) => String(e ?? "").replace("@", " [at] ").replace(/\./g, " [dot] ");
export function maskContacts(s) {
  if (typeof s !== "string") return s;
  return s
    .replace(EMAIL, (m) => obfuscateEmail(m))
    .replace(/(?<![\w/.-])(\+91[\s-]?)?\d{10}(?![\w])/g, "[number withheld]")
    .replace(/\(0361\)\s*\d{3}-\d{4}/g, "[number withheld]");
}
/** Markdown body: mask text, but never touch link targets; mailto links become plain (masked) text. */
export function maskBody(md) {
  if (typeof md !== "string") return md;
  const noMail = md.replace(/\[([^\]]*)\]\(mailto:[^)]*\)/gi, "$1");
  return noMail.split(/(\]\([^)]*\))/g).map((part) => (part.startsWith("](") ? part : maskContacts(part))).join("");
}
