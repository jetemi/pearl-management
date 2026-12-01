import { format } from "date-fns";
import {
  formatCurrency,
  type DieselBalance,
  type ServiceChargePeriodStatus,
} from "@/lib/utils";
import { plural } from "@/lib/plural";
import { CopyButton } from "@/components/ui/copy-button";
import { panel } from "@/components/ui/styles";

type Line = {
  amount: number;
  headline: string;
  detail?: string;
  tone: "due" | "ok" | "muted";
};

function dieselLine(b: DieselBalance): Line {
  if (b.dieselNotApplicable)
    return { amount: 0, headline: "Not on the generator", tone: "muted" };
  if (b.obligationEnded && b.balance >= 0)
    return { amount: 0, headline: "No longer on the generator", tone: "muted" };
  if (b.balance < 0) {
    const owed = Math.abs(b.balance);
    return {
      amount: owed,
      headline: formatCurrency(owed),
      detail:
        b.owedCycles > 0
          ? `${plural(b.owedCycles, "cycle")} behind`
          : "Balance on this cycle",
      tone: "due",
    };
  }
  if (b.aheadCycles > 0)
    return {
      amount: 0,
      headline: "Paid up",
      detail: `${plural(b.aheadCycles, "cycle")} ahead, ${formatCurrency(b.balance)} credit`,
      tone: "ok",
    };
  return { amount: 0, headline: "Paid up", tone: "ok" };
}

function serviceLine(status: ServiceChargePeriodStatus[]): Line {
  const relevant = status.filter((s) => s.obligationApplies);
  const outstanding = relevant.filter((s) => !s.paid);
  if (relevant.length === 0)
    return { amount: 0, headline: "No levies yet", tone: "muted" };
  if (outstanding.length > 0) {
    const owed = outstanding.reduce((s, x) => s + x.amountOwed, 0);
    return {
      amount: owed,
      headline: formatCurrency(owed),
      detail: outstanding.map((s) => s.periodLabel).join(", "),
      tone: "due",
    };
  }
  return {
    amount: 0,
    headline: "Paid up",
    detail: `${plural(relevant.length, "levy", "levies")} settled`,
    tone: "ok",
  };
}

/** Copy just the account number when the details contain a 10-digit NUBAN. */
function copyValue(details: string) {
  return details.match(/\b\d{10}\b/)?.[0] ?? details;
}

const TONE = {
  due: "text-lamp",
  ok: "text-emerald-300",
  muted: "text-[#a9cbbd]",
} as const;

/** The first thing a resident sees: what they owe right now, and where to pay it. */
export function DuesHero({
  diesel,
  service,
  dieselBank,
  serviceBank,
}: {
  diesel: DieselBalance;
  service: ServiceChargePeriodStatus[];
  dieselBank?: string;
  serviceBank?: string;
}) {
  const d = dieselLine(diesel);
  const s = serviceLine(service);
  const total = d.amount + s.amount;

  const payTo = [
    d.amount > 0 && { what: "Diesel fund", bank: dieselBank },
    s.amount > 0 && { what: "Service charge", bank: serviceBank },
  ].filter(Boolean) as { what: string; bank?: string }[];

  return (
    <section
      aria-labelledby="dues-heading"
      className="relative overflow-hidden rounded-3xl bg-night p-6 text-white md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:gap-x-10 md:p-8"
    >
      <div>
        <h2 id="dues-heading" className="text-sm text-[#a9cbbd]">
          {total > 0 ? "Total due now" : "Your dues"}
        </h2>
        {total > 0 ? (
          <p className="mt-1 font-display text-[2.75rem] leading-none font-semibold tracking-[-0.03em] text-lamp tabular-nums md:text-6xl">
            {formatCurrency(total)}
          </p>
        ) : (
          <p className="mt-2 flex items-center gap-3 font-display text-[2.25rem] leading-none font-semibold tracking-[-0.03em] text-[#f4faf7] md:text-5xl">
            <span
              aria-hidden="true"
              className="h-4 w-4 rounded-[3px] bg-lamp shadow-[0_0_18px_rgba(246,195,91,0.75)] md:h-5 md:w-5"
            />
            All paid up
          </p>
        )}

        {payTo.length > 0 && (
          <div className="mt-5 space-y-2 md:mt-6">
            {payTo.map(({ what, bank }) => (
              <div
                key={what}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.06] px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-xs text-[#8fb3a4]">
                    Pay {what.toLowerCase()} to
                  </p>
                  <p className="text-[0.95rem] font-medium text-[#f4faf7] [overflow-wrap:anywhere]">
                    {bank ?? "Ask the treasurer for payment details"}
                  </p>
                </div>
                {bank && (
                  <CopyButton
                    value={copyValue(bank)}
                    label={/\b\d{10}\b/.test(bank) ? "Copy number" : "Copy"}
                    className="bg-white/10 text-white hover:bg-white/15"
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <dl className="mt-6 divide-y divide-white/10 border-t border-white/10 md:mt-0 md:self-center md:border-t-0">
        {[
          { name: "Diesel fund", line: d },
          { name: "Service charge", line: s },
        ].map(({ name, line }) => (
          <div
            key={name}
            className="flex items-baseline justify-between gap-4 py-3.5"
          >
            <dt className="text-[0.95rem] text-[#cfe3d9]">{name}</dt>
            <dd className="min-w-0 text-right">
              <span className={`font-semibold tabular-nums ${TONE[line.tone]}`}>
                {line.headline}
              </span>
              {line.detail && (
                <span className="block truncate text-xs text-[#8fb3a4]">
                  {line.detail}
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Diesel detail: one window per cycle, lit as it gets paid. */
export function DieselPanel({ balance }: { balance: DieselBalance }) {
  const cycles = balance.perCycleBreakdown.slice(-12);
  const open = balance.perCycleBreakdown.find((c) => c.isOpen);

  return (
    <section className={`${panel} p-5 md:p-6`} aria-labelledby="diesel-heading">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="diesel-heading" className="text-lg font-semibold">
          Diesel fund
        </h2>
        {!balance.dieselNotApplicable && balance.amountPerUnit > 0 && (
          <p className="text-sm text-zinc-500 tabular-nums dark:text-zinc-400">
            {formatCurrency(balance.amountPerUnit)} per cycle
          </p>
        )}
      </div>

      {balance.dieselNotApplicable ? (
        <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          Your flat isn&apos;t on the diesel generator, so there&apos;s nothing
          to pay here.
        </p>
      ) : (
        <>
          {balance.obligationEnded && (
            <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              Your flat is no longer on the generator
              {balance.obligationToCycleNumber != null &&
                `; the last cycle you contributed to was #${balance.obligationToCycleNumber}`}
              . Thank you for your contributions.
            </p>
          )}

          {cycles.length > 0 && (
            <figure className="mt-5">
              <div
                className="flex gap-1.5"
                role="img"
                aria-label={cycleSummary(cycles)}
              >
                {cycles.map((c) => {
                  const ratio =
                    c.expected > 0 ? Math.min(1, c.allocated / c.expected) : 1;
                  return (
                    <div
                      key={c.cycleId}
                      title={`Cycle #${c.cycleNumber}: ${formatCurrency(c.allocated)} of ${formatCurrency(c.expected)}`}
                      className={`relative h-9 flex-1 overflow-hidden rounded-[5px] bg-[#0a3528] ${
                        c.isOpen
                          ? "ring-2 ring-emerald-600 ring-offset-2 ring-offset-white dark:ring-emerald-400 dark:ring-offset-zinc-900"
                          : ""
                      }`}
                    >
                      <div
                        className="absolute inset-x-0 bottom-0 bg-lamp"
                        style={{ height: `${ratio * 100}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <figcaption className="mt-2 flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
                <span>#{cycles[0].cycleNumber}</span>
                <span>Lit windows are paid cycles</span>
                <span>#{cycles[cycles.length - 1].cycleNumber}</span>
              </figcaption>
            </figure>
          )}

          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            {open && !balance.obligationEnded && (
              <div>
                <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                  This cycle (#{open.cycleNumber})
                </dt>
                <dd className="mt-0.5 font-semibold tabular-nums">
                  {formatCurrency(balance.paidCurrentCycle)}
                  <span className="font-normal text-zinc-500 dark:text-zinc-400">
                    {" "}
                    of {formatCurrency(open.expected)}
                  </span>
                </dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">
                Paid in total
              </dt>
              <dd className="mt-0.5 font-semibold tabular-nums">
                {formatCurrency(balance.totalPaid)}
              </dd>
            </div>
          </dl>
        </>
      )}
    </section>
  );
}

function cycleSummary(cycles: DieselBalance["perCycleBreakdown"]) {
  const paid = cycles.filter((c) => c.shortfall <= 0).length;
  return `${paid} of the last ${plural(cycles.length, "diesel cycle")} fully paid.`;
}

function fmtDate(d: string | null) {
  return d ? format(new Date(d), "MMM d, yyyy") : null;
}

export function ServiceChargePanel({
  status,
}: {
  status: ServiceChargePeriodStatus[];
}) {
  const relevant = status.filter((s) => s.obligationApplies);

  return (
    <section
      className={`${panel} p-5 md:p-6`}
      aria-labelledby="service-heading"
    >
      <h2 id="service-heading" className="text-lg font-semibold">
        Service charge
      </h2>
      {relevant.length === 0 ? (
        <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          No service charge levies are set up for your flat yet.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-zinc-100 dark:divide-zinc-800">
          {relevant.map((s) => {
            const from = fmtDate(s.periodStart);
            const to = fmtDate(s.periodEnd);
            const partial = !s.paid && s.amountPaid > 0;
            return (
              <li
                key={s.periodId}
                className="flex items-start justify-between gap-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-medium">{s.periodLabel}</p>
                  {from && to && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {from} to {to}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  {s.paid ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300">
                      Paid
                    </span>
                  ) : (
                    <>
                      <p className="font-semibold text-amber-700 tabular-nums dark:text-amber-300">
                        {formatCurrency(s.amountOwed)} due
                      </p>
                      {partial && (
                        <p className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                          {formatCurrency(s.amountPaid)} paid so far
                        </p>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
