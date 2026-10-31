import { useMemo } from "react";

export default function Stars({ count = 160 }: { count?: number }) {
  const stars = useMemo(
    () => Array.from({ length: count }, (_, i) => ({ l: (i * 37.7) % 100, t: (i * 61.3 + (i % 7) * 11) % 100, s: (i % 3) + 1, d: (i % 10) * 0.4 })),
    [count],
  );
  return (
    <div className="pointer-events-none absolute inset-0">
      {stars.map((s, i) => (
        <span key={i} className="absolute rounded-full bg-foreground animate-twinkle" style={{ left: `${s.l}%`, top: `${s.t}%`, width: s.s, height: s.s, animationDelay: `${s.d}s` }} />
      ))}
    </div>
  );
}
