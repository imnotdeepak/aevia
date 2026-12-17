import type { ComponentProps, ReactNode } from 'react';

/** One colored stretch of a ring, as a percentage of the whole circle. */
export type RingSegment = { color: string; value: number };

/**
 * A ring filled to `value` percent in the accent color, or, when `segments` is given, split into
 * those colored stretches one after another (clockwise from the top), with a thin gap where two
 * colors meet. `thickness` is the width of the ring in pixels; it defaults to a share of the size.
 *
 * Each stretch is an SVG arc drawn in place, starting from the top, rather than a rotated circle:
 * rotating the drawing with CSS let some browsers resample it and nudge one side by a pixel.
 */
export function ProgressRing({ value, size = 112, thickness, segments, children }: { value: number; size?: number; thickness?: number; segments?: RingSegment[]; children?: ReactNode }) {
  const stroke = thickness ?? Math.round(size * 0.12);
  const center = size / 2;
  const radius = (size - stroke) / 2;

  // Stretches as fractions of the circle, from 0 at the top going clockwise.
  const arcs: { color: string; from: number; to: number }[] = [];
  let at = 0;
  for (const segment of segments ?? [{ color: 'var(--accent)', value }]) {
    const share = Math.min(Math.max(segment.value, 0), 100 - at) / 100;
    if (share > 0) arcs.push({ color: segment.color, from: at / 100, to: at / 100 + share });
    at += share * 100;
  }
  if (arcs.length > 1) {
    const half = Math.max(2, stroke * 0.5) / (2 * Math.PI * radius) / 2;
    for (const arc of arcs) {
      const middle = (arc.from + arc.to) / 2;
      arc.from = Math.min(arc.from + half, middle - 0.001);
      arc.to = Math.max(arc.to - half, middle + 0.001);
    }
  }

  const point = (fraction: number) => {
    const angle = fraction * 2 * Math.PI;
    return `${(center + radius * Math.sin(angle)).toFixed(3)} ${(center - radius * Math.cos(angle)).toFixed(3)}`;
  };
  const ring = { fill: 'none', strokeWidth: stroke };
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0" aria-hidden>
        <circle cx={center} cy={center} r={radius} stroke="var(--surface-elevated)" {...ring} />
        {arcs.map((arc, index) =>
          arc.to - arc.from >= 0.9999 ? (
            <circle key={index} cx={center} cy={center} r={radius} stroke={arc.color} {...ring} />
          ) : (
            <path key={index} d={`M ${point(arc.from)} A ${radius} ${radius} 0 ${arc.to - arc.from > 0.5 ? 1 : 0} 1 ${point(arc.to)}`} stroke={arc.color} {...ring} />
          ),
        )}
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
