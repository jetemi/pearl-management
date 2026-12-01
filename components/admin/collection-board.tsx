import { formatCurrency } from "@/lib/utils";
import { plural } from "@/lib/plural";

/** "A1.G - Mr Jesudare" → "A1.G"; names without a code are left as they are. */
function shortFlat(flat: string) {
  return flat.split(" - ")[0].trim();
}

/**
 * The current diesel cycle at a glance: one window per unit on the
 * generator, lit when that unit is paid up.
 */
export function CollectionBoard({
  collected,
  outstanding,
  paidCount,
  unpaidCount,
  units,
  activeUnits,
}: {
  collected: number;
  outstanding: number;
  paidCount: number;
  unpaidCount: number;
  units: { flat: string; paid: boolean; owed: number }[];
  activeUnits: number;
}) {
  const owing = units.filter((u) => !u.paid).sort((a, b) => b.owed - a.owed);
  const shown = owing.slice(0, 8);
  const offGenerator = Math.max(0, activeUnits - units.length);
  // Even rows on wide screens: 12 units → 2 rows of 6, 30 → 3 rows of 10.
  const wideCols = units.length <= 12 ? 6 : units.length <= 24 ? 8 : 10;

  return (
    <section
      aria-labelledby="collection-heading"
      className="overflow-hidden rounded-3xl bg-night text-white lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"
    >
      <div className="p-6 md:p-8">
        <h2 id="collection-heading" className="text-sm text-[#a9cbbd]">
          Collected this cycle
        </h2>
        <p className="mt-1 font-display text-[2.5rem] leading-none font-semibold tracking-[-0.03em] text-[#f4faf7] tabular-nums md:text-5xl">
          {formatCurrency(collected)}
        </p>
        <p className="mt-3 text-[0.95rem] text-[#cfe3d9]">
          {paidCount} of {plural(units.length, "unit")} on the generator paid up
          {offGenerator > 0 && (
            <span className="text-[#8fb3a4]">. {offGenerator} not on the generator.</span>
          )}
        </p>

        <ul
          className="mt-6 grid grid-cols-6 gap-x-2 gap-y-3 sm:grid-cols-8 md:grid-cols-12 lg:grid-cols-[repeat(var(--cols),minmax(0,1fr))]"
          style={{ "--cols": wideCols } as React.CSSProperties}
          aria-label="Units on the generator"
        >
          {units.map((u) => (
            <li key={u.flat} title={`${u.flat}: ${u.paid ? "paid up" : `owes ${formatCurrency(u.owed)}`}`}>
              <span
                aria-hidden="true"
                className={`block aspect-[4/5] rounded-[5px] ${
                  u.paid
                    ? "bg-lamp shadow-[0_0_14px_rgba(246,195,91,0.45)]"
                    : "bg-[#0a3528] ring-1 ring-inset ring-white/10"
                }`}
              />
              <span className="mt-1 block truncate text-center text-[10px] text-[#8fb3a4]">
                {shortFlat(u.flat)}
              </span>
              <span className="sr-only">{u.paid ? "Paid up" : `Owes ${formatCurrency(u.owed)}`}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="border-t border-white/10 bg-black/10 p-6 md:p-8 lg:border-t-0 lg:border-l">
        <h3 className="text-sm text-[#a9cbbd]">Outstanding</h3>
        <p className="mt-1 font-display text-[2rem] leading-none font-semibold tracking-[-0.02em] text-lamp tabular-nums md:text-4xl">
          {formatCurrency(outstanding)}
        </p>
        <p className="mt-2 text-sm text-[#cfe3d9]">
          {unpaidCount > 0 ? `${plural(unpaidCount, "unit")} owing` : "Every unit is paid up"}
        </p>

        {shown.length > 0 && (
          <ul className="mt-5 divide-y divide-white/10 border-t border-white/10">
            {shown.map((u) => (
              <li key={u.flat} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0 truncate text-[#e2efe8]">{u.flat}</span>
                <span className="shrink-0 font-semibold text-lamp tabular-nums">
                  {formatCurrency(u.owed)}
                </span>
              </li>
            ))}
            {owing.length > shown.length && (
              <li className="pt-2.5 text-xs text-[#8fb3a4]">
                and {plural(owing.length - shown.length, "more unit")}
              </li>
            )}
          </ul>
        )}
      </div>
    </section>
  );
}
