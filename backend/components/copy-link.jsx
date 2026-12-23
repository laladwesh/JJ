import React, { useState } from "react";
import { Box, Button } from "@adminjs/design-system";

/** Link cell with a Copy button. A site-relative link (/files/...) is copied as a full URL using the configured public site URL. */
const CopyLink = ({ record, property, where }) => {
  const url = record?.params?.[property.path] ?? "";
  const site = (property?.custom?.siteUrl ?? "").replace(/\/$/, "");
  const full = /^https?:/i.test(url) ? url : site + url;
  const [done, setDone] = useState(false);
  const copy = async (e) => {
    e.preventDefault(); e.stopPropagation();
    try { await navigator.clipboard.writeText(full); }
    catch { const t = document.createElement("textarea"); t.value = full; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); }
    setDone(true); setTimeout(() => setDone(false), 1500);
  };
  if (!url) return null;
  return (
    <Box flex flexDirection="row" alignItems="center" style={{ gap: 8 }}>
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: where === "list" ? 260 : 600 }} title={full}>{url}</span>
      <Button type="button" size="sm" variant="outlined" onClick={copy} aria-label={`Copy link ${full}`}>{done ? "Copied" : "Copy"}</Button>
    </Box>
  );
};
export default CopyLink;
