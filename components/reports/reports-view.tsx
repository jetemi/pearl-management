"use client";

import { exportToCSV, formatCurrency, type DieselPoolTotals } from "@/lib/utils";
import { plural } from "@/lib/plural";
import { buttonSecondary, panel } from "@/components/ui/styles";

interface DieselReportRow {
  flat_number: string;
  owner_name: string;
  dieselOnGenerator: boolean;
  paidCurrentCycle: number;
  totalExpected: number;
  totalPaid: number;
  balance: number;
  owedCycles: number;
  aheadCycles: number;
  dieselNotApplicable: boolean;
  /** Last cycle the unit was obligated for (set when they gracefully left). */
  leftAfterCycle?: number | null;
  /** Former resident (is_active = false). */
  isFormerResident?: boolean;
}

interface ServiceChargePeriodReport {
  period: { id: string; period_label: string; amount_per_unit: number };
  unitStatuses: {
    flat_number: string;
    owner_name: string;
    obligationApplies: boolean;
    paid: boolean;
    amountPaid: number;
    amountOwed: number;
    amountPerUnit: number;
  }[];
}

interface FacilityReportRow {
  serviceName: string;
  doneCount: number;
  total: number;
  pct: number;
}

export function ReportsView({
  dieselReport,
  dieselCycles,
  dieselPool,
  serviceChargeReport,
  facilityReport,
}: {
  dieselReport: DieselReportRow[];
  dieselCycles: { id: string; cycle_number: number; amount_per_unit: number }[];
  dieselPool: DieselPoolTotals;
  serviceChargeReport: ServiceChargePeriodReport[];
  facilityReport: FacilityReportRow[];
}) {
  const handleExportDiesel = () => {
    const rows = dieselReport.map((r) => ({
      flat: r.flat_number,
      owner: r.owner_name,
      onGenerator: r.dieselOnGenerator ? "Yes" : "No",
      paidThisCycle: r.dieselNotApplicable ? "—" : r.paidCurrentCycle,
      totalExpected: r.dieselNotApplicable ? "—" : r.totalExpected,
      totalPaid: r.dieselNotApplicable ? "—" : r.totalPaid,
      balance: r.dieselNotApplicable ? "—" : r.balance,
      status: r.isFormerResident
        ? `Former resident${r.leftAfterCycle != null ? ` (left after cycle ${r.leftAfterCycle})` : ""}`
        : r.leftAfterCycle != null
          ? `Left generator after cycle ${r.leftAfterCycle}`
          : r.dieselNotApplicable
            ? "Off generator"
            : r.owedCycles > 0
              ? `Owes ${plural(r.owedCycles, "cycle")}`
              : r.aheadCycles > 0
                ? `Ahead ${plural(r.aheadCycles, "cycle")}`
                : "Paid up",
    }));
    const csv = exportToCSV(rows, [
      { key: "flat", header: "Flat" },
      { key: "owner", header: "Owner" },
      { key: "onGenerator", header: "On generator" },
      { key: "paidThisCycle", header: "Paid this cycle (₦)" },
      { key: "totalExpected", header: "Total Expected (₦)" },
      { key: "totalPaid", header: "Total Paid (₦)" },
      { key: "balance", header: "Balance (₦)" },
      { key: "status", header: "Status" },
    ]);
    const poolRows = [
      {
        metric: "Estate: collected this cycle",
        amount: dieselPool.collectedThisCycle,
      },
      {
        metric: "Estate: purchases this cycle",
        amount: dieselPool.purchasesThisCycle,
      },
      { metric: "Estate: net this cycle", amount: dieselPool.netThisCycle },
      {
        metric: "Estate: lifetime collected (on gen)",
        amount: dieselPool.lifetimeCollected,
      },
      {
        metric: "Estate: lifetime purchases",
        amount: dieselPool.lifetimePurchases,
      },
      { metric: "Estate: net fund (all time)", amount: dieselPool.netLifetime },
    ];
    const poolCsv = exportToCSV(poolRows, [
      { key: "metric", header: "Metric" },
      { key: "amount", header: "Amount (₦)" },
    ]);
    downloadCSV(`${poolCsv}\n\n${csv}`, "diesel-fund-ledger.csv");
  };

  const handleExportServiceCharge = (periodLabel: string, unitStatuses: ServiceChargePeriodReport["unitStatuses"]) => {
    const rows = unitStatuses.map((u) => {
      if (!u.obligationApplies) {
        return {
          flat: u.flat_number,
          owner: u.owner_name,
          status: "Not liable",
          amountCovered: "",
          amountOwed: "",
          amountExpected: "",
        };
      }
      const partial = !u.paid && u.amountPaid > 0;
      return {
        flat: u.flat_number,
        owner: u.owner_name,
        status: u.paid ? "Paid" : partial ? "Partial" : "Outstanding",
        amountCovered: u.amountPaid,
        amountOwed: u.paid ? 0 : u.amountOwed,
        amountExpected: u.amountPerUnit,
      };
    });
    const csv = exportToCSV(rows, [
      { key: "flat", header: "Flat" },
      { key: "owner", header: "Owner" },
      { key: "status", header: "Status" },
      { key: "amountCovered", header: "Covered (₦)" },
      { key: "amountOwed", header: "Still owed (₦)" },
      { key: "amountExpected", header: "Period target (₦)" },
    ]);
    downloadCSV(csv, `service-charge-${periodLabel.replace(/\s+/g, "-")}.csv`);
  };

  const handleExportFacility = () => {
    const rows = facilityReport.map((r) => ({
      service: r.serviceName,
      doneCount: r.doneCount,
      total: r.total,
      pct: `${r.pct}%`,
    }));
    const csv = exportToCSV(rows, [
      { key: "service", header: "Service" },
      { key: "doneCount", header: "Months Done" },
      { key: "total", header: "Total Months" },
      { key: "pct", header: "Delivery %" },
    ]);
    downloadCSV(csv, "facility-performance.csv");
  };

  return (
    <div className="space-y-10 print:space-y-6">
      <section aria-labelledby="diesel-report-heading" className="break-inside-avoid">
        <SectionHead
          id="diesel-report-heading"
          title="Diesel fund"
          exportFor="the diesel fund"
          onExport={handleExportDiesel}
        />
        <dl className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
          <Stat label="Collected this cycle" value={formatCurrency(dieselPool.collectedThisCycle)} />
          <Stat label="Purchases this cycle" value={formatCurrency(dieselPool.purchasesThisCycle)} />
          <Stat
            label="Net fund (all time)"
            value={formatCurrency(dieselPool.netLifetime)}
            className="col-span-2 lg:col-span-1"
          />
        </dl>

        {dieselReport.length === 0 ? (
          <EmptyNote>No units to report on yet.</EmptyNote>
        ) : (
          <>
            <div className={tableWrap}>
              <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
                <thead className="bg-zinc-50 dark:bg-zinc-900">
                  <tr>
                    <th className={thLeft}>Flat</th>
                    <th className={thLeft}>Owner</th>
                    <th className={thLeft}>On generator</th>
                    <th className={thRight}>This cycle</th>
                    <th className={thRight}>Expected</th>
                    <th className={thRight}>Paid</th>
                    <th className={thRight}>Balance</th>
                    <th className={thLeft}>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
                  {dieselReport.map((r) => {
                    const status = dieselStatus(r);
                    return (
                      <tr key={r.flat_number}>
                        <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {r.flat_number}
                          {r.isFormerResident && <Tag>Former resident</Tag>}
                          {!r.isFormerResident && r.leftAfterCycle != null && (
                            <Tag>Left after cycle {r.leftAfterCycle}</Tag>
                          )}
                        </td>
                        <td className="px-4 py-3 text-sm text-zinc-700 dark:text-zinc-300">
                          {r.owner_name}
                        </td>
                        <td className="px-4 py-3 text-sm text-zinc-600 dark:text-zinc-400">
                          {r.dieselOnGenerator ? "Yes" : "No"}
                        </td>
                        <td className={tdMoney}>
                          {r.dieselNotApplicable ? "—" : formatCurrency(r.paidCurrentCycle)}
                        </td>
                        <td className={tdMoney}>
                          {r.dieselNotApplicable ? "—" : formatCurrency(r.totalExpected)}
                        </td>
                        <td className={tdMoney}>
                          {r.dieselNotApplicable ? "—" : formatCurrency(r.totalPaid)}
                        </td>
                        <td className={tdMoney}>
                          <DieselBalanceFigure r={r} />
                        </td>
                        <td className={`px-4 py-3 text-sm ${TONE[status.tone]}`}>
                          {status.text}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className={phoneList} aria-label="Diesel fund by flat">
              {dieselReport.map((r) => {
                const status = dieselStatus(r);
                return (
                  <li key={r.flat_number} className="px-4 py-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">
                          {r.flat_number}
                        </p>
                        <p className="truncate text-sm text-zinc-600 dark:text-zinc-400">
                          {r.owner_name}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {r.dieselOnGenerator ? "On the generator" : "Not on the generator"}
                        </p>
                      </div>
                      <p className={`shrink-0 text-right text-sm font-medium ${TONE[status.tone]}`}>
                        {status.text}
                      </p>
                    </div>
                    {!r.dieselNotApplicable && (
                      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-zinc-100 pt-3 text-sm dark:border-zinc-800">
                        <MiniFigure label="This cycle" value={formatCurrency(r.paidCurrentCycle)} />
                        <MiniFigure label="Expected" value={formatCurrency(r.totalExpected)} />
                        <MiniFigure label="Paid" value={formatCurrency(r.totalPaid)} />
                        <MiniFigure label="Balance" value={<DieselBalanceFigure r={r} />} />
                      </dl>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <section aria-labelledby="service-report-heading" className="break-inside-avoid">
        <h2 id="service-report-heading" className="mb-3 text-lg font-semibold">
          Service charge
        </h2>
        {serviceChargeReport.length === 0 && (
          <EmptyNote>No service charge levies have been set up yet.</EmptyNote>
        )}
        <div className="space-y-6">
          {serviceChargeReport.map(({ period, unitStatuses }) => {
            const headingId = `levy-${period.id}`;
            return (
              <div key={period.id} role="group" aria-labelledby={headingId}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 print:justify-start">
                  <h3 id={headingId} className="font-medium text-zinc-900 dark:text-zinc-100">
                    {period.period_label}
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleExportServiceCharge(period.period_label, unitStatuses)}
                    className={`${buttonSecondary} print:hidden`}
                  >
                    Export CSV<span className="sr-only"> for {period.period_label}</span>
                  </button>
                </div>

                <div className={tableWrap}>
                  <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
                    <thead className="bg-zinc-50 dark:bg-zinc-900">
                      <tr>
                        <th className={thLeft}>Flat</th>
                        <th className={thLeft}>Owner</th>
                        <th className={thLeft}>Status</th>
                        <th className={thRight}>Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
                      {unitStatuses.map((u) => (
                        <tr key={u.flat_number}>
                          <td className="px-4 py-2.5 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {u.flat_number}
                          </td>
                          <td className="px-4 py-2.5 text-sm text-zinc-700 dark:text-zinc-300">
                            {u.owner_name}
                          </td>
                          <td className="px-4 py-2.5 text-sm">
                            <LevyStatus u={u} />
                          </td>
                          <td className="px-4 py-2.5 text-right text-sm text-zinc-900 tabular-nums dark:text-zinc-100">
                            <LevyAmount u={u} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <ul className={phoneList} aria-label={`${period.period_label} by flat`}>
                  {unitStatuses.map((u) => (
                    <li key={u.flat_number} className="flex items-start justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">
                          {u.flat_number}
                        </p>
                        <p className="truncate text-sm text-zinc-600 dark:text-zinc-400">
                          {u.owner_name}
                        </p>
                      </div>
                      <div className="shrink-0 text-right text-sm">
                        <p className="font-medium">
                          <LevyStatus u={u} />
                        </p>
                        <p className="text-zinc-700 tabular-nums dark:text-zinc-300">
                          <LevyAmount u={u} />
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="facility-report-heading" className="break-inside-avoid">
        <SectionHead
          id="facility-report-heading"
          title="Facility performance"
          description="How many of the last 3 months each service was marked done."
          exportFor="facility performance"
          onExport={handleExportFacility}
        />
        {facilityReport.length === 0 ? (
          <EmptyNote>No active facility services to report on.</EmptyNote>
        ) : (
          <>
            <div className={tableWrap}>
              <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
                <thead className="bg-zinc-50 dark:bg-zinc-900">
                  <tr>
                    <th className={thLeft}>Service</th>
                    <th className={thRight}>Months done</th>
                    <th className={thRight}>Months</th>
                    <th className={thRight}>Delivery</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
                  {facilityReport.map((r) => (
                    <tr key={r.serviceName}>
                      <td className="px-4 py-3 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {r.serviceName}
                      </td>
                      <td className={tdMoney}>{r.doneCount}</td>
                      <td className={tdMoney}>{r.total}</td>
                      <td className={`px-4 py-3 text-right text-sm font-medium tabular-nums ${deliveryTone(r.pct)}`}>
                        {r.pct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className={phoneList} aria-label="Facility performance by service">
              {facilityReport.map((r) => (
                <li key={r.serviceName} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-zinc-900 dark:text-zinc-100">{r.serviceName}</p>
                    <p className="text-sm text-zinc-600 tabular-nums dark:text-zinc-400">
                      Done {r.doneCount} of {plural(r.total, "month")}
                    </p>
                  </div>
                  <p className={`shrink-0 text-lg font-semibold tabular-nums ${deliveryTone(r.pct)}`}>
                    {r.pct}%
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

const thLeft =
  "px-4 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400";
const thRight =
  "px-4 py-3 text-right text-xs font-medium text-zinc-500 dark:text-zinc-400";
const tdMoney =
  "px-4 py-3 text-right text-sm text-zinc-900 tabular-nums dark:text-zinc-100";
/** Full table from md up, and always on paper. */
const tableWrap = `${panel} hidden overflow-x-auto md:block print:block`;
/** Stacked rows for phones; never printed (the table prints instead). */
const phoneList = `${panel} divide-y divide-zinc-100 md:hidden print:hidden dark:divide-zinc-800`;

const TONE = {
  muted: "text-zinc-500 dark:text-zinc-400",
  owed: "text-amber-700 dark:text-amber-300",
  ahead: "text-emerald-700 dark:text-emerald-400",
} as const;

function dieselStatus(r: DieselReportRow): { text: string; tone: keyof typeof TONE } {
  if (r.isFormerResident) return { text: "Former resident", tone: "muted" };
  if (r.leftAfterCycle != null)
    return { text: `Left generator after cycle ${r.leftAfterCycle}`, tone: "muted" };
  if (r.dieselNotApplicable) return { text: "Off generator", tone: "muted" };
  if (r.owedCycles > 0) return { text: `Owes ${plural(r.owedCycles, "cycle")}`, tone: "owed" };
  if (r.aheadCycles > 0) return { text: `${plural(r.aheadCycles, "cycle")} ahead`, tone: "ahead" };
  return { text: "Paid up", tone: "muted" };
}

function DieselBalanceFigure({ r }: { r: DieselReportRow }) {
  if (r.dieselNotApplicable) return <>—</>;
  if (r.balance < 0)
    return (
      <span className="text-amber-700 dark:text-amber-300">
        -{formatCurrency(Math.abs(r.balance))}
      </span>
    );
  if (r.balance > 0)
    return (
      <span className="text-emerald-700 dark:text-emerald-400">
        +{formatCurrency(r.balance)}
      </span>
    );
  return <>—</>;
}

type LevyRow = ServiceChargePeriodReport["unitStatuses"][number];

function LevyStatus({ u }: { u: LevyRow }) {
  const partial = !u.paid && u.amountPaid > 0;
  if (!u.obligationApplies)
    return <span className="text-zinc-500 dark:text-zinc-400">Not liable</span>;
  if (u.paid) return <span className="text-emerald-700 dark:text-emerald-400">Paid</span>;
  if (partial) return <span className="text-orange-700 dark:text-orange-300">Partial</span>;
  return <span className="text-amber-700 dark:text-amber-300">Outstanding</span>;
}

function LevyAmount({ u }: { u: LevyRow }) {
  const partial = !u.paid && u.amountPaid > 0;
  if (!u.obligationApplies)
    return <span className="text-zinc-400 dark:text-zinc-500">—</span>;
  if (u.paid) return <>{formatCurrency(u.amountPerUnit)}</>;
  return (
    <span>
      {formatCurrency(u.amountPaid)} of {formatCurrency(u.amountPerUnit)}
      {partial && (
        <span className="block text-xs text-zinc-500 dark:text-zinc-400">
          owes {formatCurrency(u.amountOwed)}
        </span>
      )}
    </span>
  );
}

function deliveryTone(pct: number) {
  return pct >= 80
    ? "text-emerald-700 dark:text-emerald-400"
    : pct >= 50
      ? "text-amber-700 dark:text-amber-300"
      : "text-red-700 dark:text-red-400";
}

function SectionHead({
  id,
  title,
  description,
  exportFor,
  onExport,
}: {
  id: string;
  title: string;
  description?: string;
  exportFor: string;
  onExport: () => void;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 print:justify-start">
      <div className="min-w-0">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {description && (
          <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{description}</p>
        )}
      </div>
      <button type="button" onClick={onExport} className={`${buttonSecondary} print:hidden`}>
        Export CSV<span className="sr-only"> for {exportFor}</span>
      </button>
    </div>
  );
}

function Stat({
  label,
  value,
  className = "",
}: {
  label: string;
  value: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`${panel} px-4 py-3 ${className}`}>
      <dt className="text-sm text-zinc-600 dark:text-zinc-400">{label}</dt>
      <dd className="mt-1 text-lg font-semibold text-zinc-900 tabular-nums md:text-xl dark:text-zinc-50">
        {value}
      </dd>
    </div>
  );
}

function MiniFigure({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="font-medium text-zinc-900 tabular-nums dark:text-zinc-100">{value}</dd>
    </div>
  );
}

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
      {children}
    </span>
  );
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-zinc-300 px-5 py-6 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
      {children}
    </p>
  );
}

function downloadCSV(csv: string, filename: string) {
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
