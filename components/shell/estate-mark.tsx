/** Small building glyph used in the estate shells — the sign-in scene in miniature. */
export function EstateMark({ className = "h-7 w-7" }: { className?: string }) {
  const lit = new Set([1, 5, 6]);
  return (
    <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
      <rect x="3" y="3" width="22" height="2.5" rx="1" fill="#1f7a5c" />
      <rect x="4.5" y="5" width="19" height="21" rx="1" fill="#136049" />
      {Array.from({ length: 9 }, (_, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        return (
          <rect
            key={i}
            x={7 + col * 5.25}
            y={8 + row * 5.5}
            width={3.5}
            height={3.5}
            rx={0.6}
            fill={lit.has(i) ? "#f6c35b" : "#0a3528"}
          />
        );
      })}
    </svg>
  );
}

/** The "window" marker on nav items: lit when that page is open. */
export function NavLamp({ on, pending = false }: { on: boolean; pending?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`h-2 w-2 shrink-0 rounded-[2px] transition-colors duration-200 ${
        on ? "bg-lamp shadow-[0_0_8px_rgba(246,195,91,0.7)]" : "bg-white/15"
      } ${pending ? "animate-pulse motion-reduce:animate-none" : ""}`}
    />
  );
}
