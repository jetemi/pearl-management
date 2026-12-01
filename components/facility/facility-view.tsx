"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import toast from "react-hot-toast";
import { format } from "date-fns";
import {
  buttonPrimary,
  buttonSecondary,
  field,
  fieldLabel,
  panel,
} from "@/components/ui/styles";

interface Service {
  id: string;
  name: string;
  frequency: string | null;
  description: string | null;
  is_active: boolean;
}

type LogStatus = "done" | "partial" | "missed";
type LogEntry = { status: string; notes: string | null };

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-emerald-400 dark:focus-visible:ring-offset-zinc-900";

const buttonGhost = `rounded-xl px-4 py-2.5 text-sm font-semibold text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white ${focusRing}`;

const buttonDanger = `rounded-xl px-3 py-2 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-60 dark:text-red-400 dark:hover:bg-red-400/10 ${focusRing}`;

const STATUS_META: Record<
  LogStatus,
  { label: string; tile: string; option: string }
> = {
  done: {
    label: "Done",
    tile: "bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950",
    option:
      "border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-400/10 dark:text-emerald-100",
  },
  partial: {
    label: "Partial",
    tile: "bg-amber-400 text-amber-950 dark:bg-amber-400 dark:text-amber-950",
    option:
      "border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-400 dark:bg-amber-400/10 dark:text-amber-100",
  },
  missed: {
    label: "Missed",
    tile: "bg-red-600 text-white dark:bg-red-500 dark:text-white",
    option:
      "border-red-600 bg-red-50 text-red-900 dark:border-red-400 dark:bg-red-400/10 dark:text-red-100",
  },
};

const EMPTY_TILE = "bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500";
const UNKNOWN_TILE = "bg-zinc-300 text-zinc-800 dark:bg-zinc-600 dark:text-zinc-100";

function metaFor(status: string | undefined) {
  return status && status in STATUS_META ? STATUS_META[status as LogStatus] : null;
}

function tileClass(entry: LogEntry | undefined) {
  if (!entry) return EMPTY_TILE;
  return metaFor(entry.status)?.tile ?? UNKNOWN_TILE;
}

function statusLabel(entry: LogEntry | undefined) {
  if (!entry) return "Not logged";
  return metaFor(entry.status)?.label ?? entry.status;
}

function cellDescription(serviceName: string, month: Date, entry: LogEntry | undefined) {
  const base = `${serviceName}, ${format(month, "MMMM yyyy")}: ${statusLabel(entry).toLowerCase()}`;
  return entry?.notes ? `${base}. Note: ${entry.notes}` : base;
}

function StatusIcon({ status, className = "h-4 w-4" }: { status?: string; className?: string }) {
  const path =
    status === "done"
      ? "M3.5 8.5 6.5 11.5 12.5 4.5"
      : status === "partial"
        ? "M3 9.2c1.6-2.1 3.3-2.1 5-1s3.4 1.1 5-1"
        : status === "missed"
          ? "M4.5 4.5l7 7M11.5 4.5l-7 7"
          : "M5.5 8h5";
  return (
    <svg
      viewBox="0 0 16 16"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

/** Small dot shown on a tile when the log has a note attached. */
function NoteDot() {
  return (
    <span
      aria-hidden="true"
      className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-current opacity-80"
    />
  );
}

export function FacilityView({
  services,
  months,
  logMap,
}: {
  services: Service[];
  months: Date[];
  logMap: Map<string, { status: string; notes: string | null }>;
}) {
  const router = useRouter();
  const [showManageServices, setShowManageServices] = useState(false);
  const [editingCell, setEditingCell] = useState<{
    serviceId: string;
    periodMonth: string;
  } | null>(null);

  const getLogKey = (serviceId: string, periodMonth: Date) =>
    `${serviceId}-${format(periodMonth, "yyyy-MM-dd")}`;

  const getStatus = (serviceId: string, periodMonth: Date) => {
    const key = getLogKey(serviceId, periodMonth);
    return logMap.get(key);
  };

  const editingService = editingCell
    ? services.find((s) => s.id === editingCell.serviceId)
    : undefined;
  const editingMonth = editingCell
    ? months.find((m) => format(m, "yyyy-MM-dd") === editingCell.periodMonth)
    : undefined;
  const editingEntry = editingCell
    ? logMap.get(`${editingCell.serviceId}-${editingCell.periodMonth}`)
    : undefined;

  const openEditor = (serviceId: string, month: Date) =>
    setEditingCell({ serviceId, periodMonth: format(month, "yyyy-MM-dd") });

  return (
    <div className="space-y-5">
      {services.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 px-5 py-10 text-center dark:border-zinc-700">
          <p className="font-medium text-zinc-900 dark:text-zinc-100">No services to track yet</p>
          <p className="mx-auto mt-1 max-w-[46ch] text-sm text-zinc-600 dark:text-zinc-400">
            Add the services the estate pays for, such as security manning or generator
            servicing, then log each month whether they were delivered.
          </p>
          <button
            type="button"
            onClick={() => setShowManageServices(true)}
            className={`${buttonPrimary} mt-5`}
          >
            Add a service
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <ul
              className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-zinc-600 dark:text-zinc-400"
              aria-label="Key"
            >
              {(Object.keys(STATUS_META) as LogStatus[]).map((s) => (
                <li key={s} className="flex items-center gap-2">
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-md ${STATUS_META[s].tile}`}
                  >
                    <StatusIcon status={s} className="h-3.5 w-3.5" />
                  </span>
                  {STATUS_META[s].label}
                </li>
              ))}
              <li className="flex items-center gap-2">
                <span className={`inline-flex h-5 w-5 items-center justify-center rounded-md ${EMPTY_TILE}`}>
                  <StatusIcon className="h-3.5 w-3.5" />
                </span>
                Not logged
              </li>
            </ul>
            <button
              type="button"
              onClick={() => setShowManageServices(true)}
              className={buttonSecondary}
            >
              Manage services
            </button>
          </div>

          {/* Phone: one card per service, a strip of month tiles */}
          <div className="space-y-3 md:hidden">
            {months.length > 0 && (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {format(months[0], "MMM yyyy")} to {format(months[months.length - 1], "MMM yyyy")}
              </p>
            )}
            {services.map((svc) => (
              <section key={svc.id} className={`${panel} p-4`} aria-label={svc.name}>
                <h2 className="font-semibold text-zinc-900 dark:text-zinc-100">{svc.name}</h2>
                {svc.frequency && (
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">{svc.frequency}</p>
                )}
                <ul className="mt-3 grid grid-cols-6 gap-1.5">
                  {months.map((m) => {
                    const existing = getStatus(svc.id, m);
                    return (
                      <li key={m.toISOString()}>
                        <button
                          type="button"
                          onClick={() => openEditor(svc.id, m)}
                          aria-label={cellDescription(svc.name, m, existing)}
                          className={`flex w-full flex-col items-center gap-1 rounded-lg p-0.5 ${focusRing}`}
                        >
                          <span
                            className={`relative flex aspect-square w-full items-center justify-center rounded-lg ${tileClass(existing)}`}
                          >
                            <StatusIcon status={existing?.status} className="h-5 w-5" />
                            {existing?.notes && <NoteDot />}
                          </span>
                          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {format(m, "MMM")}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>

          {/* Tablet and up: service by month grid */}
          <div className={`${panel} hidden overflow-x-auto md:block`}>
            <table className="min-w-full">
              <caption className="sr-only">
                Monthly delivery log for each facility service
              </caption>
              <thead className="bg-zinc-50 dark:bg-zinc-900">
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 z-10 min-w-[200px] border-r border-b border-zinc-200 bg-zinc-50 px-4 py-3 text-left text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                  >
                    Service
                  </th>
                  {months.map((m) => (
                    <th
                      key={m.toISOString()}
                      scope="col"
                      className="min-w-[88px] border-b border-zinc-200 px-3 py-3 text-center text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:text-zinc-400"
                    >
                      {format(m, "MMM yyyy")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
                {services.map((svc) => (
                  <tr key={svc.id}>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 min-w-[200px] border-r border-zinc-200 bg-white px-4 py-3 text-left font-normal dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <span className="block font-medium text-zinc-900 dark:text-zinc-100">
                        {svc.name}
                      </span>
                      {svc.frequency && (
                        <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                          {svc.frequency}
                        </span>
                      )}
                    </th>
                    {months.map((m) => {
                      const existing = getStatus(svc.id, m);
                      return (
                        <td key={m.toISOString()} className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => openEditor(svc.id, m)}
                            aria-label={cellDescription(svc.name, m, existing)}
                            title={
                              existing
                                ? `${statusLabel(existing)}${existing.notes ? `: ${existing.notes}` : ""}`
                                : "Not logged yet"
                            }
                            className={`relative inline-flex h-10 w-10 items-center justify-center rounded-lg transition-shadow hover:ring-2 hover:ring-emerald-500 dark:hover:ring-emerald-400 ${tileClass(existing)} ${focusRing}`}
                          >
                            <StatusIcon status={existing?.status} className="h-5 w-5" />
                            {existing?.notes && <NoteDot />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            A small dot on a month means a note was added. Open it to read the note.
          </p>
        </>
      )}

      {editingCell && (
        <LogCellEditor
          key={`${editingCell.serviceId}-${editingCell.periodMonth}`}
          serviceId={editingCell.serviceId}
          periodMonth={editingCell.periodMonth}
          serviceName={editingService?.name ?? "Service"}
          monthLabel={editingMonth ? format(editingMonth, "MMMM yyyy") : editingCell.periodMonth}
          initialStatus={(editingEntry?.status as LogStatus) ?? null}
          initialNotes={editingEntry?.notes ?? ""}
          onSave={() => {
            setEditingCell(null);
            router.refresh();
          }}
          onCancel={() => setEditingCell(null)}
        />
      )}

      {showManageServices && (
        <ManageServicesModal
          services={services}
          onClose={() => setShowManageServices(false)}
          onSaved={() => {
            setShowManageServices(false);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

/** Closes a dialog on Escape. */
function useEscape(onEscape: () => void) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onEscape();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onEscape]);
}

const sheetOverlay =
  "fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/60 backdrop-blur-sm sm:items-center sm:p-4";
const sheetPanel =
  "max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-2xl sm:pb-6 dark:bg-zinc-900 dark:ring-1 dark:ring-zinc-800";

function LogCellEditor({
  serviceId,
  periodMonth,
  serviceName,
  monthLabel,
  initialStatus,
  initialNotes,
  onSave,
  onCancel,
}: {
  serviceId: string;
  periodMonth: string;
  serviceName: string;
  monthLabel: string;
  initialStatus: LogStatus | null;
  initialNotes: string;
  onSave: () => void;
  onCancel: () => void;
}) {
  const [status, setStatus] = useState<LogStatus | "">(
    initialStatus ?? ""
  );
  const [notes, setNotes] = useState(initialNotes);
  const [loading, setLoading] = useState(false);
  useEscape(onCancel);

  async function handleSave() {
    if (!status) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error } = await supabase.from("facility_logs").upsert(
        {
          service_id: serviceId,
          period_month: periodMonth,
          status,
          notes: notes.trim() || null,
          logged_by: user?.id ?? null,
        },
        {
          onConflict: "service_id,period_month",
        }
      );
      if (error) throw error;
      toast.success("Log saved");
      onSave();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Couldn't save the log. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleClear() {
    setLoading(true);
    try {
      const supabase = createClient();
      await supabase
        .from("facility_logs")
        .delete()
        .eq("service_id", serviceId)
        .eq("period_month", periodMonth);
      toast.success("Log cleared");
      onSave();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Couldn't clear the log. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={sheetOverlay}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="log-editor-title"
        aria-describedby="log-editor-month"
        className={sheetPanel}
      >
        <h2 id="log-editor-title" className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          {serviceName}
        </h2>
        <p id="log-editor-month" className="text-sm text-zinc-600 dark:text-zinc-400">
          Log for {monthLabel}
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSave();
          }}
          className="mt-5 space-y-5"
        >
          <fieldset disabled={loading}>
            <legend className={fieldLabel}>Was it delivered?</legend>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(STATUS_META) as LogStatus[]).map((s) => {
                const selected = status === s;
                return (
                  <label
                    key={s}
                    className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border px-2 py-3 text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-600 has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-white dark:has-[:focus-visible]:ring-emerald-400 dark:has-[:focus-visible]:ring-offset-zinc-900 ${
                      selected
                        ? STATUS_META[s].option
                        : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <input
                      type="radio"
                      name="facility-log-status"
                      value={s}
                      checked={selected}
                      onChange={() => setStatus(s)}
                      className="sr-only"
                    />
                    <span
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${STATUS_META[s].tile}`}
                    >
                      <StatusIcon status={s} className="h-4.5 w-4.5" />
                    </span>
                    {STATUS_META[s].label}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label htmlFor="facility-log-notes" className={fieldLabel}>
              Notes <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
            </label>
            <input
              id="facility-log-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="For example, guard absent on two nights"
              className={field}
              disabled={loading}
            />
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            {initialStatus ? (
              <button
                type="button"
                onClick={handleClear}
                disabled={loading}
                className={`${buttonDanger} self-start`}
              >
                Clear this log
              </button>
            ) : (
              <span className="hidden sm:block" />
            )}
            <div className="flex gap-2 sm:justify-end">
              <button type="button" onClick={onCancel} className={`${buttonGhost} flex-1 sm:flex-none`}>
                Cancel
              </button>
              <button
                type="submit"
                disabled={!status || loading}
                className={`${buttonPrimary} flex-1 sm:flex-none`}
              >
                {loading ? "Saving…" : "Save log"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function ManageServicesModal({
  services,
  onClose,
}: {
  services: Service[];
  onClose: () => void;
  // Passed by FacilityView but never called here (unchanged behaviour).
  onSaved: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [frequency, setFrequency] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  useEscape(onClose);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("facility_services").insert({
        name: name.trim(),
        frequency: frequency.trim() || null,
        description: description.trim() || null,
      });
      if (error) throw error;
      toast.success("Service added");
      setName("");
      setFrequency("");
      setDescription("");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Couldn't add the service. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("facility_services")
        .update({ is_active: false })
        .eq("id", id);
      if (error) throw error;
      toast.success("Service deactivated");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Couldn't deactivate the service. Check your connection and try again."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className={sheetOverlay}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="manage-services-title"
        className={sheetPanel}
      >
        <h2 id="manage-services-title" className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
          Manage services
        </h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Each active service gets a row on the monthly log.
        </p>

        <form onSubmit={handleAdd} className="mt-5 space-y-4">
          <div>
            <label htmlFor="service-name" className={fieldLabel}>
              Service name
            </label>
            <input
              id="service-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="For example, security manning"
              className={field}
              required
            />
          </div>
          <div>
            <label htmlFor="service-frequency" className={fieldLabel}>
              How often <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
            </label>
            <input
              id="service-frequency"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
              placeholder="Daily, weekly or monthly"
              className={field}
            />
          </div>
          <div>
            <label htmlFor="service-description" className={fieldLabel}>
              Description <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
            </label>
            <input
              id="service-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={field}
            />
          </div>
          <button type="submit" disabled={loading} className={buttonPrimary}>
            {loading ? "Adding…" : "Add service"}
          </button>
        </form>

        <div className="mt-6 border-t border-zinc-200 pt-5 dark:border-zinc-800">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Current services
          </h3>
          {services.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              None yet. Services you add appear here.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-100 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              {services.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 py-2 pr-1.5 pl-3.5">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {s.name}
                    </span>
                    {s.frequency && (
                      <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                        {s.frequency}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(s.id)}
                    disabled={deletingId === s.id}
                    className={buttonDanger}
                  >
                    {deletingId === s.id ? "Deactivating…" : "Deactivate"}
                    <span className="sr-only"> {s.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-5 flex justify-end">
          <button type="button" onClick={onClose} className={buttonGhost}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
