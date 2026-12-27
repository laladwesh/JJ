import React, { useEffect, useState } from "react";
import { Box, Button, H3, Text, MessageBox } from "@adminjs/design-system";
import { ApiClient } from "adminjs";

const PAGE = encodeURIComponent("Reorder lists");
const api = new ApiClient();
const selectStyle = { font: "inherit", padding: "6px 10px", border: "1px solid #c0c0ca", borderRadius: 4, background: "#fff", minWidth: 220, maxWidth: "100%" };

/** Pick a list, then drag rows (or use the arrows) into the order the public site should show, and Save. */
export default function ReorderLists() {
  const [data, setData] = useState(null);
  const [saved, setSaved] = useState({});
  const [dirty, setDirty] = useState({});
  const [drag, setDrag] = useState(null); // { key, from }

  const load = (params) => api.getPage({ pageName: PAGE, params }).then((r) => { setData(r.data); setSaved({}); setDirty({}); }).catch(() => setData({ sets: [], pickers: [], lists: [], failed: true }));
  useEffect(() => { load({ set: "team" }); }, []);

  const anyDirty = Object.values(dirty).some(Boolean);
  const guard = () => !anyDirty || window.confirm("You have unsaved changes in this list. Leave without saving?");
  const query = () => Object.fromEntries((data?.pickers ?? []).map((p) => [p.name, p.value]));
  const chooseSet = (set) => { if (guard()) load({ set }); };
  const choosePicker = (name, value) => { if (guard()) load({ set: data.set, ...query(), [name]: value }); };

  const move = (key, from, to) => {
    setData((d) => ({ ...d, lists: d.lists.map((l) => {
      if (l.key !== key || to < 0 || to >= l.members.length || from === to) return l;
      const m = l.members.slice(); const [x] = m.splice(from, 1); m.splice(to, 0, x); return { ...l, members: m };
    }) }));
    setDirty((x) => ({ ...x, [key]: true })); setSaved((s) => ({ ...s, [key]: null }));
  };
  const save = async (l) => {
    try {
      const r = await api.getPage({ pageName: PAGE, method: "POST", data: { set: data.set, key: l.key, ids: l.members.map((m) => m.id), query: query() } });
      if (r.data.error) setSaved((s) => ({ ...s, [l.key]: `Could not save: ${r.data.error}` }));
      else { setSaved((s) => ({ ...s, [l.key]: "Saved. The site shows the new order within a minute." })); setDirty((x) => ({ ...x, [l.key]: false })); }
    } catch { setSaved((s) => ({ ...s, [l.key]: "Could not save. Please try again." })); }
  };

  if (!data) return <Box variant="white"><Text>Loading…</Text></Box>;
  return (
    <Box variant="white">
      <H3>Reorder lists</H3>
      <Text mb="xl">Choose a list, drag its rows (or use the arrows) into the order the site should show, then press Save for that list. News, courses and events are ordered by date or year, so they are not here.</Text>
      <Box flex flexDirection="row" flexWrap="wrap" mb="xl" style={{ gap: 16 }}>
        <label style={{ display: "grid", gap: 4 }}><Text fontSize="sm" color="grey60">What to reorder</Text>
          <select style={selectStyle} value={data.set} onChange={(e) => chooseSet(e.target.value)}>{data.sets.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
        </label>
        {data.pickers.map((p) => (
          <label key={p.name} style={{ display: "grid", gap: 4 }}><Text fontSize="sm" color="grey60">{p.label}</Text>
            <select style={selectStyle} value={p.value} onChange={(e) => choosePicker(p.name, e.target.value)}>{p.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
          </label>
        ))}
      </Box>
      {data.failed && <MessageBox mb="default" variant="danger" message="Could not load the lists. Reload the page." />}
      {data.lists.map((l) => (
        <Box key={l.key} mb="xxl">
          <Box flex flexDirection="row" alignItems="center" justifyContent="space-between" mb="default">
            <H3 style={{ margin: 0 }}>{l.title} <Text as="span" color="grey60">({l.members.length})</Text></H3>
            <Button variant="contained" disabled={!dirty[l.key]} onClick={() => save(l)}>Save order</Button>
          </Box>
          {saved[l.key] && <MessageBox mb="default" variant={saved[l.key].startsWith("Saved") ? "success" : "danger"} message={saved[l.key]} />}
          <ol style={{ listStyle: "none", margin: 0, padding: 0, border: "1px solid #dfe3ec", borderRadius: 4 }}>
            {l.members.map((m, i) => (
              <li key={m.id} draggable
                onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", m.id); setDrag({ key: l.key, from: i }); }}
                onDragOver={(e) => { e.preventDefault(); if (drag && drag.key === l.key && drag.from !== i) { move(l.key, drag.from, i); setDrag({ key: l.key, from: i }); } }}
                onDragEnd={() => setDrag(null)}
                style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 12px", borderTop: i ? "1px solid #eceff5" : 0, background: drag && drag.key === l.key && drag.from === i ? "#eef3ff" : "#fff", cursor: "grab" }}>
                <span aria-hidden="true" title="Drag" style={{ color: "#8a93a6", fontSize: 18, lineHeight: 1, userSelect: "none" }}>⋮⋮</span>
                <span style={{ width: 28, color: "#8a93a6", fontVariantNumeric: "tabular-nums" }}>{i + 1}</span>
                <span style={{ flex: 1, minWidth: 0 }}><strong>{m.name}</strong>{m.detail && <span style={{ color: "#6b7385" }}> · {m.detail}</span>}</span>
                <Button type="button" size="icon" variant="outlined" disabled={i === 0} onClick={() => move(l.key, i, i - 1)} aria-label={`Move ${m.name} up`}>↑</Button>
                <Button type="button" size="icon" variant="outlined" disabled={i === l.members.length - 1} onClick={() => move(l.key, i, i + 1)} aria-label={`Move ${m.name} down`}>↓</Button>
              </li>
            ))}
          </ol>
        </Box>
      ))}
    </Box>
  );
}
