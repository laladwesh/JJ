import React, { useEffect, useState } from "react";
import { Box, Button, H3, Text, MessageBox } from "@adminjs/design-system";
import { ApiClient } from "adminjs";

const PAGE = encodeURIComponent("Reorder team");
const api = new ApiClient();

/** Drag members into the order they should appear on the Students page. Arrow buttons do the same for keyboard and touch. */
export default function ReorderTeam() {
  const [groups, setGroups] = useState(null);
  const [saved, setSaved] = useState({});   // category -> "Saved" | error text
  const [dirty, setDirty] = useState({});
  const [drag, setDrag] = useState(null);   // { cat, from }

  useEffect(() => {
    api.getPage({ pageName: PAGE }).then((r) => setGroups(r.data.groups)).catch(() => setGroups([]));
  }, []);

  const move = (cat, from, to) => {
    if (to < 0 || from === to) return;
    setGroups((gs) => gs.map((g) => {
      if (g.category !== cat || to >= g.members.length) return g;
      const m = g.members.slice(); const [x] = m.splice(from, 1); m.splice(to, 0, x);
      return { ...g, members: m };
    }));
    setDirty((d) => ({ ...d, [cat]: true })); setSaved((s) => ({ ...s, [cat]: null }));
  };
  const save = async (g) => {
    try {
      const r = await api.getPage({ pageName: PAGE, method: "POST", data: { category: g.category, ids: g.members.map((m) => m.id) } });
      setSaved((s) => ({ ...s, [g.category]: r.data.error ? `Could not save: ${r.data.error}` : "Saved. The site shows the new order within a minute." }));
      if (!r.data.error) setDirty((d) => ({ ...d, [g.category]: false }));
    } catch { setSaved((s) => ({ ...s, [g.category]: "Could not save. Please try again." })); }
  };

  if (!groups) return <Box variant="white"><Text>Loading…</Text></Box>;
  return (
    <Box variant="white">
      <H3>Reorder team</H3>
      <Text mb="xl">Drag a row (or use the arrows) to change the order on the Students page, then press Save for that list. Each list is saved on its own.</Text>
      {groups.map((g) => (
        <Box key={g.category} mb="xxl">
          <Box flex flexDirection="row" alignItems="center" justifyContent="space-between" mb="default">
            <H3 style={{ margin: 0 }}>{g.title} <Text as="span" color="grey60">({g.members.length})</Text></H3>
            <Button variant="contained" disabled={!dirty[g.category]} onClick={() => save(g)}>Save order</Button>
          </Box>
          {saved[g.category] && <MessageBox mb="default" variant={saved[g.category].startsWith("Saved") ? "success" : "danger"} message={saved[g.category]} />}
          <ol style={{ listStyle: "none", margin: 0, padding: 0, border: "1px solid #dfe3ec", borderRadius: 4 }}>
            {g.members.map((m, i) => (
              <li key={m.id} draggable
                onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", m.id); setDrag({ cat: g.category, from: i }); }}
                onDragOver={(e) => { e.preventDefault(); if (drag && drag.cat === g.category && drag.from !== i) { move(g.category, drag.from, i); setDrag({ cat: g.category, from: i }); } }}
                onDragEnd={() => setDrag(null)}
                style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 12px", borderTop: i ? "1px solid #eceff5" : 0, background: drag && drag.cat === g.category && drag.from === i ? "#eef3ff" : "#fff", cursor: "grab" }}>
                <span aria-hidden="true" title="Drag" style={{ color: "#8a93a6", fontSize: 18, lineHeight: 1, userSelect: "none" }}>⋮⋮</span>
                <span style={{ width: 28, color: "#8a93a6", fontVariantNumeric: "tabular-nums" }}>{i + 1}</span>
                <span style={{ flex: 1 }}><strong>{m.name}</strong>{m.detail && <span style={{ color: "#6b7385" }}> · {m.detail}</span>}</span>
                <Button type="button" size="icon" variant="outlined" disabled={i === 0} onClick={() => move(g.category, i, i - 1)} aria-label={`Move ${m.name} up`}>↑</Button>
                <Button type="button" size="icon" variant="outlined" disabled={i === g.members.length - 1} onClick={() => move(g.category, i, i + 1)} aria-label={`Move ${m.name} down`}>↓</Button>
              </li>
            ))}
          </ol>
        </Box>
      ))}
    </Box>
  );
}
