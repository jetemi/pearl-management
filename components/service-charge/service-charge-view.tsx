"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import toast from "react-hot-toast";
import { formatCurrency, type ServiceChargePeriodStatus } from "@/lib/utils";
import { format } from "date-fns";
import { exportToCSV } from "@/lib/utils";
import { sendServiceChargeOverdueReminder } from "@/lib/actions/email";
import { plural } from "@/lib/plural";
import {
  buttonPrimary,
  buttonSecondary,
  field,
  fieldLabel,
  panel,
} from "@/components/ui/styles";

interface UnitStatus {
  unit: {
    id: string;
    flat_number: string;
    owner_name: string;
    isFormerResident?: boolean;
  };
  status: ServiceChargePeriodStatus[];
}

export type ObligationOption = {
  id: string;
  unit_id: string;
  label: string;
  amount: number;
  period_start: string;
  period_end: string;
  period_template_id: string | null;
  flat_number: string;
  owner_name: string;
};

interface LevyTemplate {
  id: string;
  period_label: string;
  amount_per_unit: number;
  due_date: string | null;
  created_at: string;
}

function formatWindow(start: string | null, end: string | null) {
  if (!start || !end) return "—";
  return `${format(new Date(start), "MMM d, yyyy")} – ${format(new Date(end), "MMM d, yyyy")}`;
}

export function ServiceChargeView({
  templates,
  obligationOptions,
  units,
  unitStatuses,
  unitsWithEmail,
}: {
  templates: LevyTemplate[];
  obligationOptions: ObligationOption[];
  units: { id: string; flat_number: string; owner_name: string }[];
  unitStatuses: UnitStatus[];
  unitsWithEmail: { id: string; flat_number: string; owner_name: string; email: string | null }[];
}) {
  const router = useRouter();
  const [showNewTemplate, setShowNewTemplate] = useState(false);
  const [showNewObligation, setShowNewObligation] = useState(false);
  const [showRecordPayment, setShowRecordPayment] = useState(false);
  /** null = all levies; otherwise filter by template id */
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(
    templates[0]?.id ?? null
  );

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId);

  const tableRows = unitStatuses.flatMap(({ unit, status }) =>
    status
      .filter((s) => {
        if (!s.obligationApplies) return false;
        if (selectedTemplateId === null) return true;
        return s.templateId === selectedTemplateId;
      })
      .map((s) => ({ unit, s }))
  );

  const defaultersRows = tableRows.filter(({ s }) => !s.paid);

  const defaultersWithEmail = defaultersRows
    .map(({ unit, s }) => {
      const u = unitsWithEmail.find((x) => x.id === unit.id);
      return u
        ? {
            flat_number: unit.flat_number,
            owner_name: unit.owner_name,
            email: u.email,
            amountOwed: s.amountOwed,
          }
        : null;
    })
    .filter(
      (
        row
      ): row is {
        flat_number: string;
        owner_name: string;
        email: string | null;
        amountOwed: number;
      } => !!row
    );

  const exportLabel =
    selectedTemplateId === null
      ? "all-levies"
      : selectedTemplate?.period_label.replace(/\s+/g, "-") ?? "levy";

  const handleExportDefaulters = () => {
    if (defaultersRows.length === 0) return;
    const rows = defaultersRows.map(({ unit, s }) => {
      const isPartial = !s.paid && s.amountPaid > 0;
      return {
        period: s.periodLabel,
        period_window: formatWindow(s.periodStart, s.periodEnd),
        flat_number: unit.flat_number,
        owner_name: unit.owner_name,
        amount: s.amountOwed,
        status: isPartial ? "Partial" : "Outstanding",
      };
    });
    const csv = exportToCSV(rows, [
      { key: "period", header: "Levy" },
      { key: "period_window", header: "Window" },
      { key: "flat_number", header: "Flat" },
      { key: "owner_name", header: "Owner" },
      { key: "amount", header: "Amount (₦)" },
      { key: "status", header: "Status" },
    ]);
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `service-charge-defaulters-${exportLabel}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const emailPeriodLabel =
    selectedTemplateId === null
      ? "Service charge (all selected levies)"
      : selectedTemplate?.period_label ?? "Service charge";

  const hasTemplates = templates.length > 0;
  const paidCount = tableRows.length - defaultersRows.length;

  const createTemplateButton = (primary: boolean) => (
    <button
      type="button"
      onClick={() => setShowNewTemplate(true)}
      className={primary ? buttonPrimary : buttonSecondary}
    >
      Create levy template
    </button>
  );

  const defaulterActions =
    defaultersRows.length > 0 ? (
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={handleExportDefaulters} className={buttonSecondary}>
          Export defaulters CSV
        </button>
        <EmailDefaultersButton periodLabel={emailPeriodLabel} defaulters={defaultersWithEmail} />
      </div>
    ) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {!hasTemplates && createTemplateButton(true)}
        <button
          type="button"
          onClick={() => setShowRecordPayment(true)}
          disabled={obligationOptions.length === 0}
          className={hasTemplates ? buttonPrimary : buttonSecondary}
        >
          Record payment
        </button>
        <button
          type="button"
          onClick={() => setShowNewObligation(true)}
          disabled={units.length === 0}
          className={buttonSecondary}
        >
          Add levy for flat
        </button>
        {hasTemplates && createTemplateButton(false)}
      </div>

      {!hasTemplates ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-400/25 dark:bg-amber-400/10">
            <p className="text-amber-900 dark:text-amber-200">
              No levy templates yet. Create one to set the default amount each flat is charged,
              then add the levy to each flat.
            </p>
          </div>
          {defaulterActions}
        </div>
      ) : (
        <>
          <div
            role="group"
            aria-label="Show levy"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:mx-0 [&::-webkit-scrollbar]:hidden md:flex-wrap md:overflow-visible md:px-0"
          >
            <FilterChip selected={selectedTemplateId === null} onClick={() => setSelectedTemplateId(null)}>
              All levies
            </FilterChip>
            {templates.map((t) => (
              <FilterChip
                key={t.id}
                selected={selectedTemplateId === t.id}
                onClick={() => setSelectedTemplateId(t.id)}
              >
                {t.period_label}
              </FilterChip>
            ))}
          </div>

          <section aria-labelledby="levy-summary-heading" className={`${panel} p-4 md:p-5`}>
            <h2 id="levy-summary-heading" className="text-lg font-semibold">
              {selectedTemplateId === null ? "All levies" : (selectedTemplate?.period_label ?? "Levy")}
            </h2>
            {selectedTemplateId === null && (
              <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
                Each flat&apos;s levy keeps its own amount and billing window.
              </p>
            )}
            <dl className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
              {selectedTemplateId !== null && selectedTemplate && (
                <>
                  <SummaryFigure
                    label="Default per flat"
                    value={formatCurrency(Number(selectedTemplate.amount_per_unit))}
                  />
                  {selectedTemplate.due_date && (
                    <SummaryFigure
                      label="Template due"
                      value={format(new Date(selectedTemplate.due_date), "MMM d, yyyy")}
                    />
                  )}
                </>
              )}
              <SummaryFigure
                label="Paid"
                value={
                  <>
                    {paidCount}
                    <span className="font-normal text-zinc-500 dark:text-zinc-400">
                      {" "}
                      of {tableRows.length}
                    </span>
                  </>
                }
              />
              <SummaryFigure
                label="Still owing"
                value={
                  <span className={defaultersRows.length > 0 ? "text-amber-700 dark:text-amber-300" : undefined}>
                    {defaultersRows.length}
                  </span>
                }
              />
            </dl>
          </section>

          <section aria-labelledby="levy-list-heading">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <h2 id="levy-list-heading" className="text-lg font-semibold">
                Payments by flat
              </h2>
              {defaulterActions}
            </div>

            {tableRows.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-zinc-300 px-5 py-6 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
                No flats have this levy yet. Use Add levy for flat to give a flat an amount and
                billing window.
              </p>
            ) : (
              <>
                <div className={`${panel} hidden overflow-x-auto md:block`}>
                  <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
                    <thead className="bg-zinc-50 dark:bg-zinc-900">
                      <tr>
                        <th className={thLeft}>Flat</th>
                        <th className={thLeft}>Owner</th>
                        <th className={thLeft}>Levy</th>
                        <th className={thLeft}>Window</th>
                        <th className={thLeft}>Status</th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-zinc-500 dark:text-zinc-400">
                          Amount
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
                      {tableRows.map(({ unit, s }) => (
                        <tr key={s.periodId}>
                          <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {unit.flat_number}
                            {unit.isFormerResident && <FormerTag />}
                          </td>
                          <td className="px-4 py-3 text-sm text-zinc-700 dark:text-zinc-300">
                            {unit.owner_name}
                          </td>
                          <td className="px-4 py-3 text-sm text-zinc-700 dark:text-zinc-300">
                            {s.periodLabel}
                          </td>
                          <td className="px-4 py-3 text-sm text-zinc-600 dark:text-zinc-400">
                            {formatWindow(s.periodStart, s.periodEnd)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusPill s={s} />
                          </td>
                          <td className="px-4 py-3 text-right text-sm tabular-nums">
                            <LevyAmount s={s} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <ul
                  aria-label="Levies by flat"
                  className={`${panel} divide-y divide-zinc-100 md:hidden dark:divide-zinc-800`}
                >
                  {tableRows.map(({ unit, s }) => (
                    <li key={s.periodId} className="px-4 py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium text-zinc-900 dark:text-zinc-100">
                            {unit.flat_number}
                            {unit.isFormerResident && <FormerTag />}
                          </p>
                          <p className="truncate text-sm text-zinc-600 dark:text-zinc-400">
                            {unit.owner_name}
                          </p>
                        </div>
                        <StatusPill s={s} />
                      </div>
                      <div className="mt-2 flex items-end justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <p className="text-zinc-700 dark:text-zinc-300">{s.periodLabel}</p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            {formatWindow(s.periodStart, s.periodEnd)}
                          </p>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <LevyAmount s={s} />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </>
      )}

      {showNewTemplate && (
        <CreateTemplateModal
          onClose={() => setShowNewTemplate(false)}
          onCreated={() => {
            setShowNewTemplate(false);
            router.refresh();
          }}
        />
      )}

      {showNewObligation && (
        <CreateObligationModal
          templates={templates}
          units={units}
          onClose={() => setShowNewObligation(false)}
          onCreated={() => {
            setShowNewObligation(false);
            router.refresh();
          }}
        />
      )}

      {showRecordPayment && obligationOptions.length > 0 && (
        <RecordPaymentModal
          obligations={obligationOptions}
          initialObligationId={
            tableRows[0]?.s.periodId ??
            obligationOptions[0]?.id ??
            null
          }
          onClose={() => setShowRecordPayment(false)}
          onRecorded={() => {
            setShowRecordPayment(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

const thLeft =
  "px-4 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400";

function FilterChip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-50 dark:focus-visible:ring-emerald-400 dark:focus-visible:ring-offset-zinc-950 ${
        selected
          ? "bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-zinc-950 dark:hover:bg-emerald-400"
          : "border border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
      }`}
    >
      {children}
    </button>
  );
}

function SummaryFigure({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-zinc-50 px-3 py-2.5 dark:bg-zinc-800/60">
      <dt className="text-sm text-zinc-600 dark:text-zinc-400">{label}</dt>
      <dd className="mt-0.5 font-semibold text-zinc-900 tabular-nums dark:text-zinc-50">{value}</dd>
    </div>
  );
}

function FormerTag() {
  return (
    <span className="ml-2 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
      Former resident
    </span>
  );
}

function StatusPill({ s }: { s: ServiceChargePeriodStatus }) {
  const partial = !s.paid && s.amountPaid > 0;
  const base = "inline-flex shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold";
  if (s.paid)
    return (
      <span className={`${base} bg-emerald-50 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300`}>
        Paid
      </span>
    );
  if (partial)
    return (
      <span className={`${base} bg-orange-50 text-orange-800 dark:bg-orange-400/10 dark:text-orange-300`}>
        Partial
      </span>
    );
  return (
    <span className={`${base} bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200`}>
      Outstanding
    </span>
  );
}

function LevyAmount({ s }: { s: ServiceChargePeriodStatus }) {
  const partial = !s.paid && s.amountPaid > 0;
  if (s.paid)
    return <span className="text-zinc-900 dark:text-zinc-100">{formatCurrency(s.amountPerUnit)}</span>;
  if (partial)
    return (
      <span>
        <span className="text-zinc-900 dark:text-zinc-100">{formatCurrency(s.amountPaid)}</span>
        <span className="text-zinc-500 dark:text-zinc-400"> of {formatCurrency(s.amountPerUnit)}</span>
        <span className="mt-0.5 block text-xs text-amber-700 dark:text-amber-300">
          Owes {formatCurrency(s.amountOwed)}
        </span>
      </span>
    );
  return (
    <span>
      <span className="font-medium text-amber-800 dark:text-amber-200">{formatCurrency(s.amountOwed)}</span>
      <span className="text-zinc-500 dark:text-zinc-400"> of {formatCurrency(s.amountPerUnit)}</span>
    </span>
  );
}

function EmailDefaultersButton({
  periodLabel,
  defaulters,
}: {
  periodLabel: string;
  defaulters: {
    flat_number: string;
    owner_name: string;
    email: string | null;
    amountOwed: number;
  }[];
}) {
  const [loading, setLoading] = useState(false);
  const withEmail = defaulters.filter((d) => d.email?.includes("@"));

  async function handleClick() {
    if (withEmail.length === 0) {
      toast.error("No defaulters have email addresses");
      return;
    }
    setLoading(true);
    try {
      const result = await sendServiceChargeOverdueReminder(
        periodLabel,
        withEmail.map((d) => ({
          flat_number: d.flat_number,
          owner_name: d.owner_name,
          email: d.email!,
          amountOwed: d.amountOwed,
        }))
      );
      if (result.success) {
        const n =
          "sent" in result && typeof result.sent === "number"
            ? result.sent
            : withEmail.length;
        toast.success(`Reminder sent to ${plural(n, "resident")}`);
      } else {
        toast.error(
          typeof result.error === "string"
            ? result.error
            : "Failed to send emails"
        );
      }
    } catch {
      toast.error("Failed to send emails");
    } finally {
      setLoading(false);
    }
  }

  if (withEmail.length === 0) return null;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      className={buttonSecondary}
    >
      {loading ? "Sending…" : `Email ${plural(withEmail.length, "defaulter")}`}
    </button>
  );
}

function CreateTemplateModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim() || !amount || parseFloat(amount) <= 0) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("service_charge_periods").insert({
        period_label: label.trim(),
        amount_per_unit: parseFloat(amount),
        due_date: dueDate || null,
      });
      if (error) throw error;
      toast.success("Template created");
      onCreated();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="sc-template-title" className="max-w-md max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pb-6 dark:bg-zinc-900 dark:ring-1 dark:ring-zinc-800">
        <h2 id="sc-template-title" className="mb-4 text-lg font-semibold">Create levy template</h2>
        <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
          Default amount per unit when you add a levy for a flat from this template. Each flat
          can still get a custom amount and billing window.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="sc-template-label" className={fieldLabel}>Template label</label>
            <input
              id="sc-template-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className={field}
              placeholder="e.g. 2026 annual levy"
              required
            />
          </div>
          <div>
            <label htmlFor="sc-template-amount" className={fieldLabel}>Default amount (₦)</label>
            <input
              id="sc-template-amount"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={field}
              min="0"
              step="0.01"
              required
            />
          </div>
          <div>
            <label htmlFor="sc-template-due" className={fieldLabel}>Reference due date (optional)</label>
            <input
              id="sc-template-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={field}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className={buttonPrimary}
            >
              {loading ? "Creating…" : "Create template"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CreateObligationModal({
  templates,
  units,
  onClose,
  onCreated,
}: {
  templates: LevyTemplate[];
  units: { id: string; flat_number: string; owner_name: string }[];
  onClose: () => void;
  onCreated: () => void;
}) {
  const router = useRouter();
  const [unitId, setUnitId] = useState("");
  const [templateId, setTemplateId] = useState<string>("");
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [loading, setLoading] = useState(false);

  function onTemplateChange(id: string) {
    setTemplateId(id);
    if (!id) return;
    const t = templates.find((x) => x.id === id);
    if (t) {
      setLabel(t.period_label);
      setAmount(String(Number(t.amount_per_unit)));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!unitId || !label.trim() || !amount || parseFloat(amount) <= 0) return;
    if (!periodStart || !periodEnd) {
      toast.error("Start and end dates are required");
      return;
    }
    if (periodEnd < periodStart) {
      toast.error("End date must be on or after start date");
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("service_charge_obligations").insert({
        unit_id: unitId,
        period_template_id: templateId || null,
        label: label.trim(),
        amount: parseFloat(amount),
        period_start: periodStart,
        period_end: periodEnd,
      });
      if (error) throw error;
      toast.success("Levy added for flat");
      onCreated();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="sc-levy-title" className="max-w-md max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pb-6 dark:bg-zinc-900 dark:ring-1 dark:ring-zinc-800">
        <h2 id="sc-levy-title" className="mb-4 text-lg font-semibold">Add levy for flat</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="sc-levy-unit" className={fieldLabel}>Flat</label>
            <select
              id="sc-levy-unit"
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
            <label htmlFor="sc-levy-template" className={fieldLabel}>Template (optional)</label>
            <select
              id="sc-levy-template"
              value={templateId}
              onChange={(e) => onTemplateChange(e.target.value)}
              className={field}
            >
              <option value="">None — custom levy</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.period_label} (default ₦{Number(t.amount_per_unit).toLocaleString()})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sc-levy-label" className={fieldLabel}>Levy label</label>
            <input
              id="sc-levy-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className={field}
              placeholder="e.g. 2026/27 service charge"
              required
            />
          </div>
          <div>
            <label htmlFor="sc-levy-amount" className={fieldLabel}>Amount (₦)</label>
            <input
              id="sc-levy-amount"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={field}
              min="0"
              step="0.01"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="sc-levy-start" className={fieldLabel}>Period start</label>
              <input
                id="sc-levy-start"
                type="date"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                className={field}
                required
              />
            </div>
            <div>
              <label htmlFor="sc-levy-end" className={fieldLabel}>Period end</label>
              <input
                id="sc-levy-end"
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className={field}
                required
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className={buttonPrimary}
            >
              {loading ? "Saving…" : "Add levy"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function RecordPaymentModal({
  obligations,
  initialObligationId,
  onClose,
  onRecorded,
}: {
  obligations: ObligationOption[];
  initialObligationId: string | null;
  onClose: () => void;
  onRecorded: () => void;
}) {
  const router = useRouter();
  const defaultId = initialObligationId ?? obligations[0]?.id ?? "";
  const defaultOb = obligations.find((o) => o.id === defaultId) ?? obligations[0];

  const [obligationId, setObligationId] = useState(defaultId);
  const [amount, setAmount] = useState(String(defaultOb?.amount ?? 0));
  const [paymentRef, setPaymentRef] = useState("");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [loading, setLoading] = useState(false);

  const selected = obligations.find((o) => o.id === obligationId);

  function handleObligationChange(id: string) {
    setObligationId(id);
    const o = obligations.find((x) => x.id === id);
    if (o) setAmount(String(o.amount));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!obligationId || !selected) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error } = await supabase.from("service_charge_payments").insert({
        obligation_id: obligationId,
        unit_id: selected.unit_id,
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="sc-payment-title" className="max-w-md max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pb-6 dark:bg-zinc-900 dark:ring-1 dark:ring-zinc-800">
        <h2 id="sc-payment-title" className="mb-1 text-lg font-semibold">Record service charge payment</h2>
        <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">
          Post this amount against the selected levy for that flat.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="sc-payment-levy" className={fieldLabel}>Levy</label>
            <select
              id="sc-payment-levy"
              value={obligationId}
              onChange={(e) => handleObligationChange(e.target.value)}
              className={field}
              required
            >
              {obligations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.flat_number} — {o.label} ({formatWindow(o.period_start, o.period_end)}) ₦
                  {Number(o.amount).toLocaleString()}
                </option>
              ))}
            </select>
            {selected && (
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {selected.owner_name}, {formatWindow(selected.period_start, selected.period_end)}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="sc-payment-amount" className={fieldLabel}>Amount (₦)</label>
            <input
              id="sc-payment-amount"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={field}
              min="0"
              step="0.01"
              required
            />
          </div>
          <div>
            <label htmlFor="sc-payment-date" className={fieldLabel}>Payment date</label>
            <input
              id="sc-payment-date"
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className={field}
              required
            />
          </div>
          <div>
            <label htmlFor="sc-payment-ref" className={fieldLabel}>Payment reference</label>
            <input
              id="sc-payment-ref"
              value={paymentRef}
              onChange={(e) => setPaymentRef(e.target.value)}
              className={field}
              placeholder="Bank transfer ref"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-zinc-900"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className={buttonPrimary}
            >
              {loading ? "Recording…" : "Record payment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
