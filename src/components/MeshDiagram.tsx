/** A 4x4 tiled multicore joined by a mesh network on chip: drawn with thin rules, two cores picked out in the accent colour. */
export default function MeshDiagram() {
  const N = 4, step = 52, off = 28, size = 22;
  const c = (i: number) => off + i * step;
  const hot = new Set(["1,1", "2,2"]);
  return (
    <figure className="mesh">
      <svg viewBox="0 0 232 232" role="img" aria-label="Diagram of a four by four tiled multicore chip whose cores are joined by a mesh network on chip">
        <rect x="1" y="1" width="230" height="230" rx="6" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <g stroke="currentColor" strokeWidth="1" opacity="0.55">
          {Array.from({ length: N }, (_, i) => (
            <g key={i}>
              <line x1={c(0)} y1={c(i)} x2={c(N - 1)} y2={c(i)} />
              <line x1={c(i)} y1={c(0)} x2={c(i)} y2={c(N - 1)} />
            </g>
          ))}
        </g>
        {Array.from({ length: N * N }, (_, k) => {
          const x = k % N, y = Math.floor(k / N), on = hot.has(`${x},${y}`);
          return <rect key={k} x={c(x) - size / 2} y={c(y) - size / 2} width={size} height={size} rx="2" fill={on ? "var(--accent)" : "var(--paper)"} stroke={on ? "var(--accent)" : "currentColor"} strokeWidth="1.5" />;
        })}
        <path d={`M${c(1)} ${c(1)}H${c(2)}V${c(2)}`} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <figcaption>Tiled cores on a mesh network on chip: one packet’s route, west to east then north to south.</figcaption>
    </figure>
  );
}
