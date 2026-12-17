import type { ComponentProps, ReactNode } from 'react';

/** One colored stretch of a ring, as a percentage of the whole circle. */
export type RingSegment = { color: string; value: number };

/**
 * A ring filled to `value` percent in the accent color, or, when `segments` is given, split into
 * those colored stretches one after another (clockwise from the top). `thickness` is the width of
 * the ring in pixels; it defaults to a share of the size. Drawn as SVG strokes so the edges stay
 * smooth however thin the ring is.
 */
export function ProgressRing({ value, size = 112, thickness, segments, children }: { value: number; size?: number; thickness?: number; segments?: RingSegment[]; children?: ReactNode }) {
  const stroke = thickness ?? Math.round(size * 0.12);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const arcs: { color: string; start: number; length: number }[] = [];
  let at = 0;
  for (const segment of segments ?? [{ color: 'var(--accent)', value }]) {
    const share = Math.min(Math.max(segment.value, 0), 100 - at);
    if (share > 0) arcs.push({ color: segment.color, start: (at / 100) * circumference, length: (share / 100) * circumference });
    at += share;
  }
  // Leave a thin gap where two colors meet, so each stretch reads on its own.
  if (arcs.length > 1) {
    const gap = Math.max(2, stroke * 0.5);
    for (const arc of arcs) {
      arc.start += gap / 2;
      arc.length = Math.max(arc.length - gap, 1);
    }
  }
  const circle = { cx: size / 2, cy: size / 2, r: radius, fill: 'none', strokeWidth: stroke };
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle {...circle} stroke="var(--surface-elevated)" />
        {arcs.map((arc, index) => (
          <circle key={index} {...circle} stroke={arc.color} strokeDasharray={`${arc.length} ${circumference}`} strokeDashoffset={-arc.start} />
        ))}
      </svg>
      <div className="relative grid place-items-center" style={{ width: size - 2 * stroke }}>
        {children ?? <span className="text-xl font-semibold">{value}%</span>}
      </div>
    </div>
  );
}

export function Panel({ className = '', children, ...props }: ComponentProps<'section'>) {
  return <section {...props} className={`rounded-[1.85rem] border border-border bg-card ${className}`}>{children}</section>;
}

export function AreaChart() {
  return (
    <svg viewBox="0 0 1200 330" className="h-full min-h-64 w-full" role="img" aria-label="Overall consistency trend">
      <defs>
        <linearGradient id="area-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--accent)" stopOpacity=".32" /><stop offset="1" stopColor="var(--accent)" stopOpacity="0" /></linearGradient>
      </defs>
      {[75, 155, 235].map((y) => <line key={y} x1="0" x2="1200" y1={y} y2={y} stroke="var(--border)" />)}
      <path d="M0 225 C65 185 105 176 150 207 S235 211 310 170 S400 135 485 145 S565 154 640 111 S755 101 795 160 S865 187 920 125 S1000 184 1060 147 S1140 146 1200 146 L1200 310 L0 310 Z" fill="url(#area-fill)" />
      <path d="M0 225 C65 185 105 176 150 207 S235 211 310 170 S400 135 485 145 S565 154 640 111 S755 101 795 160 S865 187 920 125 S1000 184 1060 147 S1140 146 1200 146" fill="none" stroke="var(--accent)" strokeWidth="4" strokeLinecap="round" />
      <line x1="920" x2="920" y1="125" y2="310" stroke="var(--accent)" strokeDasharray="5 6" opacity=".45" />
      <circle cx="920" cy="125" r="7" fill="var(--card)" stroke="var(--accent)" strokeWidth="3" />
    </svg>
  );
}
