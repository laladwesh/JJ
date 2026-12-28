import React, { useEffect, useRef, useState } from "react";
import { Box, Button, Label, Text } from "@adminjs/design-system";
import { ApiClient } from "adminjs";

const api = new ApiClient();
const field = { font: "inherit", padding: "8px 10px", border: "1px solid #c0c0ca", borderRadius: 4, background: "#fff", width: "100%", boxSizing: "border-box" };
const nameFromUrl = (u) => (u.split("/").pop() || "").replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();

/**
 * Edit control for a link to an Asset. Search the existing assets, or press "Add new asset" to register a file
 * right here (title + link) and link it in one go. Only an OWNER can create assets (the server enforces this).
 * Configure per property with custom: { kind: "image" | "pdf", group: "people" | ... }.
 */
export default function AssetPicker({ property, record, onChange }) {
  const kind = property.custom?.kind ?? "image";
  const group = property.custom?.group ?? "other";
  const id = record.params?.[property.path] || "";
  const [title, setTitle] = useState(record.populated?.[property.path]?.title ?? "");
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ title: "", url: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const seq = useRef(0);

  useEffect(() => {
    if (!open) return;
    const n = ++seq.current;
    const t = setTimeout(() => {
      api.searchRecords({ resourceId: "Asset", query: q }).then((rs) => {
        if (n !== seq.current) return;
        const list = (rs ?? []).map((r) => ({ id: r.id, title: r.title, kind: r.params?.kind, url: r.params?.url }));
        setResults(list.filter((r) => !r.kind || r.kind === kind));
      }).catch(() => setResults([]));
    }, 200);
    return () => clearTimeout(t);
  }, [q, open, kind]);

  const choose = (r) => { onChange(property.path, r.id); setTitle(r.title); setOpen(false); setQ(""); setMsg(null); };
  const clear = () => { onChange(property.path, null); setTitle(""); };

  const create = async () => {
    const url = form.url.trim(); const t = (form.title.trim() || nameFromUrl(url));
    if (!url || !t) { setMsg({ error: true, text: "Enter the file link, e.g. /files/Images/Name.jpg" }); return; }
    setBusy(true); setMsg(null);
    try {
      const res = await api.resourceAction({ resourceId: "Asset", actionName: "new", method: "post", data: { title: t, url, kind, group, isPublic: true } });
      const rec = res.data?.record;
      const errs = rec?.errors ? Object.values(rec.errors).map((e) => e.message).filter(Boolean) : [];
      if (!rec?.id || errs.length) {
        setMsg({ error: true, text: errs.join(" ") || res.data?.notice?.message || "Could not add the asset. Only an owner can add assets." });
      } else {
        onChange(property.path, rec.id); setTitle(t); setAdding(false); setForm({ title: "", url: "" });
        setMsg({ error: false, text: "Asset added and linked. Press Save to keep the change." });
      }
    } catch (e) {
      setMsg({ error: true, text: "Could not add the asset. Only an owner can add assets." });
    }
    setBusy(false);
  };

  return (
    <Box mb="xl">
      <Label>{property.label}</Label>
      <Box style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <Text style={{ flex: "1 1 200px" }}>{id ? <strong>{title || "Linked asset"}</strong> : <span style={{ color: "#888" }}>None</span>}</Text>
        <Button type="button" size="sm" variant="outlined" onClick={() => setOpen((o) => !o)}>{id ? "Change" : "Choose existing"}</Button>
        <Button type="button" size="sm" onClick={() => { setAdding((a) => !a); setMsg(null); }}>+ Add new asset</Button>
        {id ? <Button type="button" size="sm" variant="text" onClick={clear}>Remove</Button> : null}
      </Box>

      {open && (
        <Box mt="default" p="default" style={{ border: "1px solid #dcdce4", borderRadius: 4, background: "#fafafc" }}>
          <input style={field} placeholder={`Search ${kind} assets by title…`} value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
          <Box mt="sm" style={{ maxHeight: 220, overflowY: "auto" }}>
            {results.length === 0 ? <Text style={{ color: "#888" }}>No matching {kind} assets. Use “+ Add new asset”.</Text> : results.map((r) => (
              <div key={r.id} onClick={() => choose(r)} style={{ padding: "6px 8px", cursor: "pointer", borderBottom: "1px solid #eee" }}>
                <strong>{r.title}</strong> <span style={{ color: "#888", fontSize: 12 }}>{r.url}</span>
              </div>
            ))}
          </Box>
        </Box>
      )}

      {adding && (
        <Box mt="default" p="default" style={{ border: "1px solid #dcdce4", borderRadius: 4, background: "#fafafc" }}>
          <Text mb="sm">The file must also be copied to the server’s <code>files</code> folder (the link below is where it will be).</Text>
          <Box mb="sm"><Label>File link</Label><input style={field} placeholder="/files/Images/Name.jpg" value={form.url} onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))} /></Box>
          <Box mb="sm"><Label>Title (optional)</Label><input style={field} placeholder={nameFromUrl(form.url) || "Name"} value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></Box>
          <Button type="button" onClick={create} disabled={busy}>{busy ? "Adding…" : "Add and link"}</Button>
        </Box>
      )}

      {msg && <Text mt="sm" style={{ color: msg.error ? "#c0392b" : "#1e7e34" }}>{msg.text}</Text>}
    </Box>
  );
}
