"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import toast from "react-hot-toast";
import {
  formatCurrency,
  generateWhatsAppDieselMessage,
  type DieselBalance,
  type DieselPoolTotals,
  type CycleAllocation,
  type WhatsAppUnitSummary,
} from "@/lib/utils";
import { sendNewCycleAnnouncement } from "@/lib/actions/email";
import { format } from "date-fns";
import { plural } from "@/lib/plural";
import {
  buttonPrimary,
  buttonSecondary,
  field,
  fieldLabel,
  panel,
  textLink,
} from "@/components/ui/styles";

interface UnitWithBalance {
  unit: { id: string; flat_number: string; owner_name: string };
  balance: DieselBalance;
}

interface DieselCycle {
  id: string;
  cycle_number: number;
  amount_per_unit: number;
  started_at: string;
  closed_at: string | null;
  notes: string | null;
}

interface DieselExpenditureRow {
  id: string;
  amount: number;
  expense_date: string;
  notes: string | null;
  cycle_id: string;
}

/** How many rows a long history list shows before "Show all". */
const PREVIEW_ROWS = 8;

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-emerald-400 dark:focus-visible:ring-offset-zinc-900";

const buttonGhost = `inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white ${focusRing}`;

const thClass =
  "px-4 py-3 text-xs font-medium text-zinc-500 dark:text-zinc-400";

const dialogOverlay =
  "fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/60 backdrop-blur-sm sm:items-center sm:p-4";
const dialogPanel =
  "max-w-md max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pb-6 dark:bg-zinc-900 dark:ring-1 dark:ring-zinc-800";

/** Presentation only: "−₦5,000" rather than "₦-5,000". */
function signedCurrency(n: number) {
  return n < 0 ? `−${formatCurrency(Math.abs(n))}` : formatCurrency(n);
}

function shortDate(d: string) {
  return format(new Date(d), "MMM d, yyyy");
}

export function DieselFundView({
  currentCycle,
  pastCycles,
  unitBalances,
  poolTotals,
  recentExpenditures,
  activeUnitCount,
}: {
  currentCycle: DieselCycle | null;
  pastCycles: DieselCycle[];
  unitBalances: UnitWithBalance[];
  poolTotals: DieselPoolTotals;
  recentExpenditures: DieselExpenditureRow[];
  activeUnitCount: number;
}) {
  const router = useRouter();
  const [showRecordPayment, setShowRecordPayment] = useState(false);
  const [showNewCycle, setShowNewCycle] = useState(false);
  const [showRecordPurchase, setShowRecordPurchase] = useState(false);
  const [expandedUnit, setExpandedUnit] = useState<string | null>(null);

  if (activeUnitCount === 0) {
    return (
      <div className={`${panel} p-6`}>
        <h2 className="text-lg font-semibold">No units yet</h2>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">
          Add the estate&apos;s flats on the{" "}
          <Link href="/admin/units" className={textLink}>
            Units
          </Link>{" "}
          page first, then start a diesel cycle here.
        </p>
      </div>
    );
  }

  if (unitBalances.length === 0) {
    return (
      <div className="space-y-6 md:space-y-8">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 md:p-6 dark:border-amber-900/60 dark:bg-amber-950/30">
          <h2 className="font-semibold text-amber-900 dark:text-amber-100">
            No flats are on the generator
          </h2>
          <p className="mt-1.5 text-amber-800 dark:text-amber-200">
            Every active unit is marked <strong>off</strong> the diesel
            generator. Turn <strong>On generator</strong> for at least one unit
            on the{" "}
            <Link
              href="/admin/units"
              className={`rounded-sm font-medium text-amber-900 underline underline-offset-4 dark:text-amber-100 ${focusRing}`}
            >
              Units
            </Link>{" "}
            page to manage diesel here.
          </p>
        </div>
        {pastCycles.length > 0 && <CycleHistory cycles={pastCycles} />}
      </div>
    );
  }

  if (!currentCycle) {
    const nextCycleNum =
      pastCycles.length > 0
        ? Math.max(...pastCycles.map((c) => c.cycle_number)) + 1
        : 1;
    return (
      <div className="space-y-6 md:space-y-8">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 md:p-6 dark:border-amber-900/60 dark:bg-amber-950/30">
          <h2 className="font-semibold text-amber-900 dark:text-amber-100">
            No diesel cycle is open
          </h2>
          <p className="mt-1.5 text-amber-800 dark:text-amber-200">
            Start a new cycle to begin recording payments.
          </p>
          <button
            type="button"
            onClick={() => setShowNewCycle(true)}
            className={`${buttonPrimary} mt-4`}
          >
            Start cycle #{nextCycleNum}
          </button>
        </div>
        {pastCycles.length > 0 && <CycleHistory cycles={pastCycles} />}
        {showNewCycle && (
          <StartNewCycleModal
            nextCycleNumber={nextCycleNum}
            currentCycleId={null}
            onClose={() => setShowNewCycle(false)}
            onStarted={() => {
              setShowNewCycle(false);
              router.refresh();
            }}
          />
        )}
      </div>
    );
  }

  const amountPerUnit = Number(currentCycle.amount_per_unit);
  const cumulativeExpected = unitBalances.reduce(
    (s, u) => s + u.balance.totalExpected,
    0
  );
  const cumulativePaid = unitBalances.reduce(
    (s, u) => s + u.balance.totalPaid,
    0
  );
  const totalOutstandingCumulative = Math.max(
    0,
    cumulativeExpected - cumulativePaid
  );
  const paidUpCount = unitBalances.filter(
    (u) => u.balance.balance >= 0 || u.balance.totalExpected === 0
  ).length;
  const owingCount = unitBalances.length - paidUpCount;

  return (
    <div className="space-y-6 md:space-y-8">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <button
          type="button"
          onClick={() => setShowRecordPayment(true)}
          className={`${buttonPrimary} col-span-2 sm:col-span-1`}
        >
          Record payment
        </button>
        <button
          type="button"
          onClick={() => setShowRecordPurchase(true)}
          className={buttonSecondary}
        >
          Record purchase
        </button>
        <button
          type="button"
          onClick={() => setShowNewCycle(true)}
          className={buttonSecondary}
        >
          Start new cycle
        </button>
        <WhatsAppReminderButton
          cycleNumber={currentCycle.cycle_number}
          unitBalances={unitBalances}
          participatingCount={unitBalances.length}
        />
      </div>

      {/* This cycle at a glance */}
      <section
        aria-labelledby="covered-heading"
        className="overflow-hidden rounded-3xl bg-night text-white md:grid md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"
      >
        <div className="p-6 md:p-8">
          <h2 id="covered-heading" className="text-sm text-[#a9cbbd]">
            Covered this cycle
          </h2>
          <p className="mt-1 font-display text-[2.5rem] leading-none font-semibold tracking-[-0.03em] text-[#f4faf7] tabular-nums md:text-5xl">
            {formatCurrency(poolTotals.collectedThisCycle)}
          </p>
          <p className="mt-3 text-[0.95rem] text-[#cfe3d9]">
            {paidUpCount} of {plural(unitBalances.length, "unit")} paid up.
            <span className="text-[#8fb3a4]">
              {" "}
              Includes credit carried from earlier payments.
            </span>
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-white/10 pt-5 sm:grid-cols-4 md:grid-cols-2 xl:grid-cols-4">
            <div>
              <dt className="text-xs text-[#8fb3a4]">Current cycle</dt>
              <dd className="mt-0.5 font-semibold text-[#f4faf7] tabular-nums">
                #{currentCycle.cycle_number}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#8fb3a4]">Per unit</dt>
              <dd className="mt-0.5 font-semibold text-[#f4faf7] tabular-nums">
                ₦{amountPerUnit.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#8fb3a4]">On the generator</dt>
              <dd className="mt-0.5 font-semibold text-[#f4faf7] tabular-nums">
                {plural(unitBalances.length, "unit")}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#8fb3a4]">Started</dt>
              <dd className="mt-0.5 font-semibold text-[#f4faf7] tabular-nums">
                {shortDate(currentCycle.started_at)}
              </dd>
            </div>
          </dl>
        </div>

        <div className="border-t border-white/10 bg-black/10 p-6 md:border-t-0 md:border-l md:p-8">
          <h3 className="text-sm text-[#a9cbbd]">Outstanding, all cycles</h3>
          <p className="mt-1 font-display text-[2rem] leading-none font-semibold tracking-[-0.02em] text-lamp tabular-nums md:text-4xl">
            {formatCurrency(totalOutstandingCumulative)}
          </p>
          <p className="mt-2 text-sm text-[#cfe3d9]">
            {owingCount > 0
              ? `${plural(owingCount, "unit")} owing`
              : "Every unit is paid up"}
          </p>
        </div>
      </section>

      {/* Estate cash pool */}
      <section aria-labelledby="pool-heading">
        <h2 id="pool-heading" className="text-lg font-semibold">
          Estate diesel cash
        </h2>
        <p className="mt-1 mb-4 max-w-[62ch] text-sm text-zinc-600 dark:text-zinc-400">
          Contributions minus diesel purchases: what is left in the pool after
          buying diesel. Recording a purchase doesn&apos;t change what any
          flat owes.
        </p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatCard
            title="Purchases this cycle"
            value={formatCurrency(poolTotals.purchasesThisCycle)}
            sub="Diesel bought this cycle"
          />
          <StatCard
            title="Net this cycle"
            value={signedCurrency(poolTotals.netThisCycle)}
            sub="Covered minus purchases"
            negative={poolTotals.netThisCycle < 0}
          />
          <StatCard
            className="col-span-2 lg:col-span-1"
            title="Net fund, all time"
            value={signedCurrency(poolTotals.netLifetime)}
            sub={`${formatCurrency(poolTotals.lifetimeCollected)} collected, ${formatCurrency(poolTotals.lifetimePurchases)} spent on diesel`}
            negative={poolTotals.netLifetime < 0}
          />
        </div>
      </section>

      {/* Per-unit balances */}
      <section aria-labelledby="units-heading">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 id="units-heading" className="text-lg font-semibold">
            Units on the generator
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Select a unit to see how its payments cover each cycle
          </p>
        </div>

        {/* Phone: stacked rows */}
        <ul
          className={`${panel} divide-y divide-zinc-100 md:hidden dark:divide-zinc-800`}
        >
          {unitBalances.map(({ unit, balance }) => {
            const isExpanded = expandedUnit === unit.id;
            return (
              <UnitCard
                key={unit.id}
                unit={unit}
                balance={balance}
                isExpanded={isExpanded}
                onToggle={() => setExpandedUnit(isExpanded ? null : unit.id)}
              />
            );
          })}
        </ul>

        {/* Tablet and up: table */}
        <div className={`${panel} hidden overflow-x-auto md:block`}>
          <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
            <thead className="bg-zinc-50 dark:bg-zinc-900">
              <tr>
                <th scope="col" className={`${thClass} text-left`}>
                  Flat
                </th>
                <th scope="col" className={`${thClass} text-left`}>
                  Owner
                </th>
                <th scope="col" className={`${thClass} text-left`}>
                  Status
                </th>
                <th scope="col" className={`${thClass} text-right`}>
                  Covered this cycle
                </th>
                <th scope="col" className={`${thClass} text-right`}>
                  Lifetime paid
                </th>
                <th scope="col" className={`${thClass} text-right`}>
                  Balance
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
              {unitBalances.map(({ unit, balance }) => {
                const isExpanded = expandedUnit === unit.id;
                return (
                  <UnitRow
                    key={unit.id}
                    unit={unit}
                    balance={balance}
                    isExpanded={isExpanded}
                    onToggle={() =>
                      setExpandedUnit(isExpanded ? null : unit.id)
                    }
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {recentExpenditures.length > 0 && (
        <PurchaseHistory expenditures={recentExpenditures} />
      )}

      {pastCycles.length > 0 && <CycleHistory cycles={pastCycles} />}

      {showRecordPayment && (
        <RecordPaymentModal
          cycleId={currentCycle.id}
          cycleNumber={currentCycle.cycle_number}
          amountPerUnit={amountPerUnit}
          units={unitBalances.map((u) => u.unit)}
          onClose={() => setShowRecordPayment(false)}
          onRecorded={() => {
            setShowRecordPayment(false);
            router.refresh();
          }}
        />
      )}

      {showRecordPurchase && (
        <RecordDieselPurchaseModal
          cycleId={currentCycle.id}
          cycleNumber={currentCycle.cycle_number}
          onClose={() => setShowRecordPurchase(false)}
          onRecorded={() => {
            setShowRecordPurchase(false);
            router.refresh();
          }}
        />
      )}

      {showNewCycle && (
        <StartNewCycleModal
          nextCycleNumber={
            Math.max(
              currentCycle.cycle_number,
              ...pastCycles.map((c) => c.cycle_number)
            ) + 1
          }
          currentCycleId={currentCycle.id}
          onClose={() => setShowNewCycle(false)}
          onStarted={() => {
            setShowNewCycle(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

function WhatsAppReminderButton({
  cycleNumber,
  unitBalances,
  participatingCount,
}: {
  cycleNumber: number;
  unitBalances: UnitWithBalance[];
  participatingCount: number;
}) {
  const units: WhatsAppUnitSummary[] = unitBalances.map((u) => {
    const owedCycles = u.balance.perCycleBreakdown
      .filter((c) => c.shortfall > 0)
      .map((c) => ({ cycleNumber: c.cycleNumber, amount: c.shortfall }));
    return {
      flat: u.unit.flat_number,
      owedCycles,
      paidThisCycle: u.balance.paidCurrentCycle >= u.balance.amountPerUnit,
      excessAmount: Math.max(0, u.balance.balance),
    };
  });
  const bankDetails =
    typeof process !== "undefined" && process.env.NEXT_PUBLIC_BANK_DETAILS
      ? process.env.NEXT_PUBLIC_BANK_DETAILS
      : "Contact treasurer";
  const url = generateWhatsAppDieselMessage(
    cycleNumber,
    units,
    bankDetails,
    participatingCount
  );
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`${buttonSecondary} col-span-2 sm:col-span-1`}
    >
      <span aria-hidden>{String.fromCodePoint(0x1f4f1)}</span>
      Send WhatsApp reminder
      <span className="sr-only"> (opens WhatsApp)</span>
    </a>
  );
}

function StatCard({
  title,
  value,
  sub,
  negative = false,
  className = "",
}: {
  title: string;
  value: string;
  sub?: string;
  negative?: boolean;
  className?: string;
}) {
  return (
    <div className={`${panel} p-4 md:p-5 ${className}`}>
      <p className="text-sm text-zinc-500 dark:text-zinc-400">{title}</p>
      <p
        className={`mt-1 text-xl font-semibold tabular-nums md:text-2xl ${
          negative
            ? "text-amber-700 dark:text-amber-300"
            : "text-zinc-900 dark:text-zinc-100"
        }`}
      >
        {value}
      </p>
      {sub && (
        <p className="mt-1 text-xs leading-snug text-zinc-600 tabular-nums sm:text-sm dark:text-zinc-400">
          {sub}
        </p>
      )}
    </div>
  );
}

const pill =
  "inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold";

function StatusBadge({ balance }: { balance: DieselBalance }) {
  if (balance.dieselNotApplicable) {
    return (
      <span
        className={`${pill} bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400`}
      >
        Not applicable
      </span>
    );
  }
  if (balance.owedCycles > 0) {
    return (
      <span
        className={`${pill} bg-amber-50 text-amber-800 dark:bg-amber-400/10 dark:text-amber-300`}
      >
        Owes {plural(balance.owedCycles, "cycle")}
      </span>
    );
  }
  if (balance.aheadCycles > 0) {
    return (
      <span
        className={`${pill} bg-emerald-50 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300`}
      >
        {plural(balance.aheadCycles, "cycle")} ahead
      </span>
    );
  }
  return (
    <span
      className={`${pill} bg-emerald-50 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300`}
    >
      Paid up
    </span>
  );
}

function BalanceFigure({ value }: { value: number }) {
  if (value < 0) {
    return (
      <span className="font-semibold text-amber-700 tabular-nums dark:text-amber-300">
        -{formatCurrency(Math.abs(value))}
      </span>
    );
  }
  if (value > 0) {
    return (
      <span className="font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
        +{formatCurrency(value)}
      </span>
    );
  }
  return (
    <span className="text-zinc-500 dark:text-zinc-400">
      <span aria-hidden="true">—</span>
      <span className="sr-only">Settled</span>
    </span>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className={`h-3.5 w-3.5 flex-shrink-0 text-zinc-400 transition-transform dark:text-zinc-500 ${open ? "rotate-90" : ""}`}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
    </svg>
  );
}

function UnitRow({
  unit,
  balance,
  isExpanded,
  onToggle,
}: {
  unit: { id: string; flat_number: string; owner_name: string };
  balance: DieselBalance;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const hasBreakdown = balance.perCycleBreakdown.length > 0;
  const detailId = `diesel-breakdown-${unit.id}`;
  return (
    <>
      <tr
        className={
          hasBreakdown
            ? "cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
            : ""
        }
        onClick={hasBreakdown ? onToggle : undefined}
      >
        <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-zinc-900 dark:text-zinc-100">
          {hasBreakdown ? (
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-controls={isExpanded ? detailId : undefined}
              onClick={(e) => {
                e.stopPropagation();
                onToggle();
              }}
              className={`-mx-1 flex items-center gap-1.5 rounded-md px-1 ${focusRing}`}
            >
              <Chevron open={isExpanded} />
              {unit.flat_number}
              <span className="sr-only">
                {isExpanded ? ", hide cycle breakdown" : ", show cycle breakdown"}
              </span>
            </button>
          ) : (
            unit.flat_number
          )}
        </td>
        <td className="px-4 py-3 text-sm text-zinc-700 dark:text-zinc-300">
          {unit.owner_name}
        </td>
        <td className="px-4 py-3">
          <StatusBadge balance={balance} />
        </td>
        <td className="px-4 py-3 text-right text-sm text-zinc-700 tabular-nums dark:text-zinc-300">
          {formatCurrency(balance.paidCurrentCycle)}
        </td>
        <td className="px-4 py-3 text-right text-sm text-zinc-700 tabular-nums dark:text-zinc-300">
          {formatCurrency(balance.totalPaid)}
        </td>
        <td className="px-4 py-3 text-right text-sm">
          <BalanceFigure value={balance.balance} />
        </td>
      </tr>
      {isExpanded && hasBreakdown && (
        <tr id={detailId}>
          <td
            colSpan={6}
            className="bg-zinc-50 px-4 py-3 dark:bg-zinc-950/40"
          >
            <CycleBreakdown breakdown={balance.perCycleBreakdown} />
          </td>
        </tr>
      )}
    </>
  );
}

function UnitCard({
  unit,
  balance,
  isExpanded,
  onToggle,
}: {
  unit: { id: string; flat_number: string; owner_name: string };
  balance: DieselBalance;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const hasBreakdown = balance.perCycleBreakdown.length > 0;
  const detailId = `diesel-breakdown-m-${unit.id}`;

  const summary = (
    <>
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 font-medium text-zinc-900 dark:text-zinc-100">
            {hasBreakdown && <Chevron open={isExpanded} />}
            <span className="truncate">{unit.flat_number}</span>
          </span>
          <span className="block truncate text-sm text-zinc-600 dark:text-zinc-400">
            {unit.owner_name}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <BalanceFigure value={balance.balance} />
          <span className="block text-xs text-zinc-500 dark:text-zinc-400">
            Balance
          </span>
        </span>
      </span>
      <span className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <StatusBadge balance={balance} />
        <span className="text-xs text-zinc-600 tabular-nums dark:text-zinc-400">
          {formatCurrency(balance.paidCurrentCycle)} this cycle,{" "}
          {formatCurrency(balance.totalPaid)} lifetime
        </span>
      </span>
    </>
  );

  return (
    <li>
      {hasBreakdown ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isExpanded}
          aria-controls={isExpanded ? detailId : undefined}
          className={`block w-full px-4 py-3.5 text-left transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 dark:hover:bg-zinc-800/40 dark:focus-visible:ring-emerald-400`}
        >
          {summary}
        </button>
      ) : (
        <div className="px-4 py-3.5">{summary}</div>
      )}
      {isExpanded && hasBreakdown && (
        <div
          id={detailId}
          className="border-t border-zinc-100 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950/40"
        >
          <CycleBreakdownList breakdown={balance.perCycleBreakdown} />
        </div>
      )}
    </li>
  );
}

function allocationStatus(entry: CycleAllocation) {
  if (entry.shortfall === 0) {
    return {
      label: "Paid",
      className: "text-emerald-700 dark:text-emerald-400",
    };
  }
  if (entry.allocated > 0) {
    return {
      label: `Partial (owes ${formatCurrency(entry.shortfall)})`,
      className: "text-amber-700 dark:text-amber-300",
    };
  }
  return { label: "Unpaid", className: "text-red-600 dark:text-red-400" };
}

function CurrentTag() {
  return (
    <span className="ml-1.5 rounded-full bg-emerald-50 px-1.5 py-px text-[11px] font-medium text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300">
      Current
    </span>
  );
}

function CycleBreakdown({ breakdown }: { breakdown: CycleAllocation[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-xs">
        <thead>
          <tr className="text-zinc-500 dark:text-zinc-400">
            <th scope="col" className="pb-1 pr-4 text-left font-medium">
              Cycle
            </th>
            <th scope="col" className="pb-1 pr-4 text-right font-medium">
              Expected
            </th>
            <th scope="col" className="pb-1 pr-4 text-right font-medium">
              Covered
            </th>
            <th scope="col" className="pb-1 text-left font-medium">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {breakdown.map((entry) => {
            const status = allocationStatus(entry);
            return (
              <tr key={entry.cycleId}>
                <td className="py-1 pr-4 text-zinc-700 tabular-nums dark:text-zinc-300">
                  #{entry.cycleNumber}
                  {entry.isOpen && <CurrentTag />}
                </td>
                <td className="py-1 pr-4 text-right text-zinc-700 tabular-nums dark:text-zinc-300">
                  {formatCurrency(entry.expected)}
                </td>
                <td className="py-1 pr-4 text-right text-zinc-700 tabular-nums dark:text-zinc-300">
                  {formatCurrency(entry.allocated)}
                </td>
                <td className={`py-1 font-medium ${status.className}`}>
                  {status.label}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Phone version of the per-cycle breakdown: one line per cycle. */
function CycleBreakdownList({ breakdown }: { breakdown: CycleAllocation[] }) {
  return (
    <ul className="space-y-2 text-sm">
      {breakdown.map((entry) => {
        const status = allocationStatus(entry);
        return (
          <li
            key={entry.cycleId}
            className="flex items-baseline justify-between gap-3"
          >
            <span className="min-w-0">
              <span className="font-medium text-zinc-800 tabular-nums dark:text-zinc-200">
                Cycle #{entry.cycleNumber}
              </span>
              {entry.isOpen && <CurrentTag />}
              <span className="block text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                {formatCurrency(entry.allocated)} of{" "}
                {formatCurrency(entry.expected)} covered
              </span>
            </span>
            <span
              className={`shrink-0 text-right text-xs font-semibold ${status.className}`}
            >
              {status.label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function ShowAllToggle({
  total,
  expanded,
  onToggle,
  controls,
}: {
  total: number;
  expanded: boolean;
  onToggle: () => void;
  controls: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      aria-controls={controls}
      className={`${textLink} mt-3 text-sm`}
    >
      {expanded ? "Show fewer" : `Show all ${total}`}
    </button>
  );
}

function PurchaseHistory({
  expenditures,
}: {
  expenditures: DieselExpenditureRow[];
}) {
  const [showAll, setShowAll] = useState(false);
  const rows = showAll ? expenditures : expenditures.slice(0, PREVIEW_ROWS);
  const listId = "diesel-purchases";

  return (
    <section aria-labelledby="purchases-heading">
      <h2 id="purchases-heading" className="mb-3 text-lg font-semibold">
        Recent diesel purchases
      </h2>

      <div id={listId}>
        {/* Phone */}
        <ul
          className={`${panel} divide-y divide-zinc-100 md:hidden dark:divide-zinc-800`}
        >
          {rows.map((ex) => (
            <li
              key={ex.id}
              className="flex items-start justify-between gap-4 px-4 py-3"
            >
              <span className="min-w-0">
                <span className="block text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {shortDate(ex.expense_date)}
                </span>
                <span className="block text-sm break-words text-zinc-600 dark:text-zinc-400">
                  {ex.notes ?? "No notes"}
                </span>
              </span>
              <span className="shrink-0 font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                {formatCurrency(Number(ex.amount))}
              </span>
            </li>
          ))}
        </ul>

        {/* Tablet and up */}
        <div className={`${panel} hidden overflow-x-auto md:block`}>
          <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
            <thead className="bg-zinc-50 dark:bg-zinc-900">
              <tr>
                <th scope="col" className={`${thClass} text-left`}>
                  Date
                </th>
                <th scope="col" className={`${thClass} text-right`}>
                  Amount
                </th>
                <th scope="col" className={`${thClass} text-left`}>
                  Notes
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
              {rows.map((ex) => (
                <tr key={ex.id}>
                  <td className="whitespace-nowrap px-4 py-3 text-sm text-zinc-700 dark:text-zinc-300">
                    {shortDate(ex.expense_date)}
                  </td>
                  <td className="px-4 py-3 text-right text-sm font-medium text-zinc-900 tabular-nums dark:text-zinc-100">
                    {formatCurrency(Number(ex.amount))}
                  </td>
                  <td className="px-4 py-3 text-sm text-zinc-600 dark:text-zinc-400">
                    {ex.notes ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {expenditures.length > PREVIEW_ROWS && (
        <ShowAllToggle
          total={expenditures.length}
          expanded={showAll}
          onToggle={() => setShowAll((v) => !v)}
          controls={listId}
        />
      )}
    </section>
  );
}

function CycleHistory({ cycles }: { cycles: DieselCycle[] }) {
  const [showAll, setShowAll] = useState(false);
  const rows = showAll ? cycles : cycles.slice(0, PREVIEW_ROWS);
  const listId = "diesel-cycle-history";

  return (
    <section aria-labelledby="cycle-history-heading">
      <h2 id="cycle-history-heading" className="mb-3 text-lg font-semibold">
        Cycle history
      </h2>
      <ul
        id={listId}
        className={`${panel} divide-y divide-zinc-100 dark:divide-zinc-800`}
      >
        {rows.map((c) => (
          <li
            key={c.id}
            className="flex items-baseline justify-between gap-4 px-4 py-3 md:px-5"
          >
            <span className="min-w-0">
              <span className="block font-medium text-zinc-900 tabular-nums dark:text-zinc-100">
                Cycle #{c.cycle_number}
              </span>
              <span className="block text-sm text-zinc-600 tabular-nums dark:text-zinc-400">
                ₦{Number(c.amount_per_unit).toLocaleString()} per unit
              </span>
            </span>
            <span className="shrink-0 text-right text-sm text-zinc-500 tabular-nums dark:text-zinc-400">
              {format(new Date(c.started_at), "MMM yyyy")} to{" "}
              {c.closed_at ? format(new Date(c.closed_at), "MMM yyyy") : "now"}
            </span>
          </li>
        ))}
      </ul>
      {cycles.length > PREVIEW_ROWS && (
        <ShowAllToggle
          total={cycles.length}
          expanded={showAll}
          onToggle={() => setShowAll((v) => !v)}
          controls={listId}
        />
      )}
    </section>
  );
}

function RecordPaymentModal({
  cycleId,
  cycleNumber,
  amountPerUnit,
  units,
  onClose,
  onRecorded,
}: {
  cycleId: string;
  cycleNumber: number;
  amountPerUnit: number;
  units: { id: string; flat_number: string; owner_name: string }[];
  onClose: () => void;
  onRecorded: () => void;
}) {
  const router = useRouter();
  const [unitId, setUnitId] = useState("");
  const [amount, setAmount] = useState(amountPerUnit.toString());
  const [paymentRef, setPaymentRef] = useState("");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!unitId) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error } = await supabase.from("diesel_contributions").insert({
        cycle_id: cycleId,
        unit_id: unitId,
        amount_paid: parseFloat(amount),
        payment_date: paymentDate,
        payment_ref: paymentRef.trim() || null,
        recorded_by: user?.id ?? null,
      });
      if (error) throw error;
      toast.success("Payment recorded");
      onRecorded();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to record");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={dialogOverlay}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="record-payment-title"
        className={dialogPanel}
      >
        <h3 id="record-payment-title" className="text-lg font-semibold">
          Record payment
        </h3>
        <p className="mt-1 mb-5 text-sm text-zinc-600 dark:text-zinc-400">
          Cycle #{cycleNumber}. Payments cover the oldest unpaid cycle first.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="diesel-pay-unit" className={fieldLabel}>
              Unit
            </label>
            <select
              id="diesel-pay-unit"
              value={unitId}
              onChange={(e) => setUnitId(e.target.value)}
              className={field}
              required
            >
              <option value="">Select unit</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.flat_number} — {u.owner_name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="diesel-pay-amount" className={fieldLabel}>
              Amount (₦)
            </label>
            <input
              id="diesel-pay-amount"
              type="number"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${field} tabular-nums`}
              min="0"
              step="0.01"
              required
            />
          </div>
          <div>
            <label htmlFor="diesel-pay-date" className={fieldLabel}>
              Payment date
            </label>
            <input
              id="diesel-pay-date"
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className={field}
              required
            />
          </div>
          <div>
            <label htmlFor="diesel-pay-ref" className={fieldLabel}>
              Payment reference{" "}
              <span className="font-normal text-zinc-500 dark:text-zinc-400">
                (optional)
              </span>
            </label>
            <input
              id="diesel-pay-ref"
              value={paymentRef}
              onChange={(e) => setPaymentRef(e.target.value)}
              className={field}
              placeholder="Bank transfer ref"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className={buttonGhost}>
              Cancel
            </button>
            <button type="submit" disabled={loading} className={buttonPrimary}>
              {loading ? "Recording…" : "Record payment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function RecordDieselPurchaseModal({
  cycleId,
  cycleNumber,
  onClose,
  onRecorded,
}: {
  cycleId: string;
  cycleNumber: number;
  onClose: () => void;
  onRecorded: () => void;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const n = parseFloat(amount);
    if (!n || n <= 0) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error } = await supabase.from("diesel_expenditures").insert({
        cycle_id: cycleId,
        amount: n,
        expense_date: expenseDate,
        notes: notes.trim() || null,
        recorded_by: user?.id ?? null,
      });
      if (error) throw error;
      toast.success("Purchase recorded");
      onRecorded();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to record");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={dialogOverlay}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="record-purchase-title"
        className={dialogPanel}
      >
        <h3 id="record-purchase-title" className="text-lg font-semibold">
          Record diesel purchase
        </h3>
        <p className="mt-1 mb-5 text-sm text-zinc-600 dark:text-zinc-400">
          Cycle #{cycleNumber}. This reduces the estate cash pool for this
          cycle and overall. It doesn&apos;t change what any flat owes.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="diesel-buy-amount" className={fieldLabel}>
              Cost (₦)
            </label>
            <input
              id="diesel-buy-amount"
              type="number"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${field} tabular-nums`}
              min="0"
              step="0.01"
              required
            />
          </div>
          <div>
            <label htmlFor="diesel-buy-date" className={fieldLabel}>
              Purchase date
            </label>
            <input
              id="diesel-buy-date"
              type="date"
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className={field}
              required
            />
          </div>
          <div>
            <label htmlFor="diesel-buy-notes" className={fieldLabel}>
              Notes{" "}
              <span className="font-normal text-zinc-500 dark:text-zinc-400">
                (optional)
              </span>
            </label>
            <input
              id="diesel-buy-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={field}
              placeholder="Supplier, litres, invoice ref…"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className={buttonGhost}>
              Cancel
            </button>
            <button type="submit" disabled={loading} className={buttonPrimary}>
              {loading ? "Saving…" : "Record purchase"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function StartNewCycleModal({
  nextCycleNumber,
  currentCycleId,
  onClose,
  onStarted,
}: {
  nextCycleNumber: number;
  currentCycleId?: string | null;
  onClose: () => void;
  onStarted: () => void;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [startDate, setStartDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [emailResidents, setEmailResidents] = useState(true);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!amount || parseFloat(amount) <= 0) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (currentCycleId) {
        const today = new Date().toISOString().slice(0, 10);
        await supabase
          .from("diesel_cycles")
          .update({ closed_at: today })
          .eq("id", currentCycleId);
      }
      const { error } = await supabase.from("diesel_cycles").insert({
        cycle_number: nextCycleNumber,
        amount_per_unit: parseFloat(amount),
        started_at: startDate,
        closed_at: null,
        created_by: user?.id ?? null,
      });
      if (error) throw error;
      if (emailResidents) {
        const result = await sendNewCycleAnnouncement(
          nextCycleNumber,
          parseFloat(amount),
          startDate
        );
        if (result.success) {
          toast.success("New cycle started and residents emailed");
        } else {
          toast.success(
            "New cycle started (email not sent — check RESEND_API_KEY)"
          );
        }
      } else {
        toast.success("New cycle started");
      }
      onStarted();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to start cycle");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={dialogOverlay}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-cycle-title"
        className={dialogPanel}
      >
        <h3 id="new-cycle-title" className="text-lg font-semibold">
          Start cycle #{nextCycleNumber}
        </h3>
        <p className="mt-1 mb-5 text-sm text-zinc-600 dark:text-zinc-400">
          {currentCycleId && "This closes the current cycle today. "}
          Balances carry over: units that still owe from earlier cycles keep
          owing until they pay, and units that are ahead keep their credit.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="diesel-cycle-amount" className={fieldLabel}>
              Amount per unit (₦)
            </label>
            <input
              id="diesel-cycle-amount"
              type="number"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={`${field} tabular-nums`}
              placeholder="e.g. 5000"
              min="0"
              step="0.01"
              required
            />
          </div>
          <div>
            <label htmlFor="diesel-cycle-start" className={fieldLabel}>
              Start date
            </label>
            <input
              id="diesel-cycle-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={field}
              required
            />
          </div>
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={emailResidents}
              onChange={(e) => setEmailResidents(e.target.checked)}
              className={`h-4 w-4 rounded accent-emerald-600 dark:accent-emerald-400 ${focusRing}`}
            />
            <span className="text-sm text-zinc-800 dark:text-zinc-200">
              Email residents about the new cycle
            </span>
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className={buttonGhost}>
              Cancel
            </button>
            <button type="submit" disabled={loading} className={buttonPrimary}>
              {loading ? "Starting…" : `Start cycle #${nextCycleNumber}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
