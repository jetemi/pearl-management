"use client";

import { useEffect, useState } from "react";

/**
 * Evening elevation of the estate block. Each window is a home; windows
 * light up as the resident works through sign-in, and the front door
 * lights when they're in.
 */

type Win = { x: number; y: number; w: number; h: number; ledge: boolean };

const COLS = [110, 148.5, 187, 225.5, 264];
const UPPER_FLOORS = [134, 194, 254]; // window tops for floors 3, 2, 1
const WIN_W = 26;

const WINDOWS: Win[] = [
  ...UPPER_FLOORS.flatMap((y) =>
    COLS.map((x) => ({ x, y, w: WIN_W, h: 34, ledge: true }))
  ),
  // Ground floor: the middle bay is the entrance.
  ...[0, 1, 3, 4].map((i) => ({ x: COLS[i], y: 316, w: WIN_W, h: 28, ledge: false })),
];

// Order in which homes light up. The first AMBIENT are on from the start.
const ORDER = [6, 13, 1, 17, 9, 3, 11, 15, 0, 18, 7, 4, 12, 16, 2, 10, 14, 5, 8];
const AMBIENT = 4;

const STARS: [number, number, number][] = [
  [40, 40, 1.2],
  [128, 22, 0.9],
  [196, 58, 1.1],
  [282, 18, 0.8],
  [378, 104, 1],
  [22, 128, 0.8],
];

export function EstateFacade({
  progress,
  home,
}: {
  /** 0–1: how far through the code the resident is. */
  progress: number;
  /** Signed in — every light and the door come on. */
  home: boolean;
}) {
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    const t = requestAnimationFrame(() => setAwake(true));
    return () => cancelAnimationFrame(t);
  }, []);

  const extra = Math.round(Math.min(Math.max(progress, 0), 1) * (ORDER.length - AMBIENT));
  const litCount = !awake ? 0 : home ? ORDER.length : AMBIENT + extra;
  const lit = new Set(ORDER.slice(0, litCount));

  // Only the opening sequence is staggered; responses to typing are instant.
  const delayFor = (i: number) => {
    const rank = ORDER.indexOf(i);
    if (home) return rank * 35;
    return rank < AMBIENT && extra === 0 ? 400 + rank * 260 : 0;
  };

  return (
    <svg
      viewBox="0 30 400 334"
      preserveAspectRatio="xMidYMax meet"
      className="absolute inset-0 h-full w-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="pearl-moon" cx="38%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#e4efe9" />
          <stop offset="100%" stopColor="#b9d4c8" />
        </radialGradient>
        <radialGradient id="moon-halo">
          <stop offset="0%" stopColor="#e4efe9" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#e4efe9" stopOpacity="0" />
        </radialGradient>
        <filter id="lamp-glow" x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>

      {STARS.map(([cx, cy, r]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="#d8ebe2" opacity={0.45} />
      ))}

      {/* The pearl moon */}
      <circle cx={338} cy={58} r={60} fill="url(#moon-halo)" />
      <circle cx={338} cy={58} r={20} fill="url(#pearl-moon)" />

      {/* Overhead water tank on its stand */}
      <g fill="#0c4535">
        <rect x={243} y={80} width={3} height={26} />
        <rect x={270} y={80} width={3} height={26} />
        <rect x={241} y={88} width={34} height={2.5} />
        <rect x={236} y={56} width={44} height={26} rx={5} fill="#0b3a2d" />
        <rect x={252} y={51} width={12} height={6} rx={1.5} fill="#0b3a2d" />
      </g>

      {/* Block */}
      <rect x={84} y={104} width={232} height={10} rx={2} className="fill-[#136049]" />
      <rect x={90} y={112} width={220} height={250} className="fill-facade" />
      {/* Floor slabs */}
      {[180, 240, 300].map((y) => (
        <rect key={y} x={90} y={y} width={220} height={4} fill="#0c4535" />
      ))}

      {/* Glow layer sits behind the panes */}
      <g filter="url(#lamp-glow)">
        {WINDOWS.map((w, i) => (
          <rect
            key={i}
            x={w.x - 3}
            y={w.y - 3}
            width={w.w + 6}
            height={w.h + 6}
            className="fill-lamp transition-opacity duration-700 ease-out motion-reduce:transition-none"
            style={{ opacity: lit.has(i) ? 0.38 : 0, transitionDelay: `${delayFor(i)}ms` }}
          />
        ))}
        <rect
          x={180}
          y={306}
          width={40}
          height={56}
          className="fill-lamp transition-opacity duration-700 motion-reduce:transition-none"
          style={{ opacity: home ? 0.5 : 0, transitionDelay: home ? "700ms" : "0ms" }}
        />
      </g>

      {WINDOWS.map((w, i) => (
        <g key={i}>
          <rect
            x={w.x}
            y={w.y}
            width={w.w}
            height={w.h}
            rx={2}
            className="transition-[fill] duration-500 ease-out motion-reduce:transition-none"
            style={{
              fill: lit.has(i) ? "var(--color-lamp)" : "#0a3528",
              transitionDelay: `${delayFor(i)}ms`,
            }}
          />
          {/* Mullion */}
          <rect x={w.x + w.w / 2 - 0.75} y={w.y} width={1.5} height={w.h} fill="#0f4f3d" opacity={0.55} />
          {w.ledge && (
            <rect x={w.x - 3} y={w.y + w.h} width={w.w + 6} height={3} rx={1} fill="#13604a" />
          )}
        </g>
      ))}

      {/* Ground */}
      <rect x={-800} y={361} width={2000} height={3} fill="#13604a" />

      {/* Entrance */}
      <rect x={176} y={304} width={48} height={5} rx={1.5} fill="#13604a" />
      <rect
        x={184}
        y={312}
        width={32}
        height={50}
        rx={2}
        className="transition-[fill] duration-700 motion-reduce:transition-none"
        style={{
          fill: home ? "#ffd98a" : "#0a3528",
          transitionDelay: home ? "700ms" : "0ms",
        }}
      />
      <rect x={199.25} y={312} width={1.5} height={50} fill="#0f4f3d" opacity={0.55} />
    </svg>
  );
}
