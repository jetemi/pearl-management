"use client";

import { useState, useEffect, useId } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import {
  addUnit,
  addResidentToUnit,
  deactivateUnit,
  getCurrentOpenCycleNumber,
  importUnitsFromCSV,
  leaveGenerator,
  reactivateUnit,
  updateUnit,
} from "@/lib/actions/units";
import {
  buttonPrimary,
  buttonSecondary,
  field,
  fieldLabel,
  panel,
} from "@/components/ui/styles";
import { plural } from "@/lib/plural";

export interface Unit {
  id: string;
  flat_number: string;
  owner_name: string;
  phone: string | null;
  email: string | null;
  is_active: boolean;
  /** When omitted (pre-migration), treat as true. */
  diesel_participates?: boolean;
  /** First date this unit is liable for service charge; null = all periods (legacy). */
  service_charge_obligation_start?: string | null;
  /** Last date this unit is liable for service charge; null = ongoing. */
  service_charge_obligation_end?: string | null;
  /** Diesel cycles from this number onward; null = all cycles (legacy). */
  diesel_obligation_from_cycle_number?: number | null;
  /** Diesel cycles through this number inclusive; null = ongoing. */
  diesel_obligation_to_cycle_number?: number | null;
  created_at: string;
}

type UnitEdit = Partial<
  Pick<
    Unit,
    | "flat_number"
    | "owner_name"
    | "phone"
    | "email"
    | "diesel_participates"
    | "service_charge_obligation_start"
    | "service_charge_obligation_end"
    | "diesel_obligation_from_cycle_number"
    | "diesel_obligation_to_cycle_number"
  >
>;

/* ---------- local presentation helpers ---------- */

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-emerald-400 dark:focus-visible:ring-offset-zinc-900";

const buttonGhost = `inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-60 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white ${focusRing}`;

/** Confirm button for actions that stop billing: calm amber, not alarm red. */
const buttonCaution = `inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-60 dark:bg-amber-500 dark:text-zinc-950 dark:hover:bg-amber-400 ${focusRing}`;

/** Compact text buttons for table rows. */
const rowAction = `rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors disabled:opacity-60 ${focusRing}`;
const rowActionTones = {
  primary:
    "text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-400/10",
  neutral:
    "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800",
  caution:
    "text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-400/10",
} as const;

/** Thumb-sized buttons for the phone cards. */
const cardAction = `inline-flex min-h-10 items-center justify-center rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${focusRing}`;
const cardActionTones = {
  primary:
    "border-emerald-600/30 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-200 dark:hover:bg-emerald-400/20",
  neutral:
    "border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800",
  caution:
    "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200 dark:hover:bg-amber-400/20",
} as const;

const checkbox =
  "h-4 w-4 rounded border-zinc-300 accent-emerald-600 dark:border-zinc-600 dark:accent-emerald-500";

const hint = "mt-1 text-xs text-zinc-500 dark:text-zinc-400";

function StatusPill({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
        active
          ? "bg-emerald-50 text-emerald-900 ring-emerald-200 dark:bg-emerald-400/10 dark:text-emerald-200 dark:ring-emerald-400/20"
          : "bg-zinc-100 text-zinc-700 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700"
      }`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${active ? "bg-emerald-500" : "bg-zinc-400"}`}
      />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function onGenerator(unit: Unit) {
  return unit.diesel_participates ?? true;
}

/** "Left after cycle 12" note shown under the generator answer. */
function GeneratorEndNote({ unit }: { unit: Unit }) {
  if (unit.diesel_obligation_to_cycle_number == null) return null;
  return (
    <span
      className="block text-xs text-zinc-500 dark:text-zinc-400"
      title="Generator obligation ended after this cycle"
    >
      Left after cycle {unit.diesel_obligation_to_cycle_number}
    </span>
  );
}

/** Dialog shell: a bottom sheet on phones, a centred card from `sm:` up. */
function Sheet({
  title,
  description,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  const titleId = useId();
  const descId = useId();
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/60 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-zinc-900 shadow-2xl sm:rounded-2xl sm:pb-6 dark:bg-zinc-900 dark:text-zinc-100 dark:ring-1 dark:ring-zinc-800"
      >
        <h2 id={titleId} className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
          {title}
        </h2>
        {description && (
          <p id={descId} className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
            {description}
          </p>
        )}
        <div className="mt-5">{children}</div>
      </div>
    </div>
  );
}

/* ---------- table ---------- */

export function UnitsTable({ units }: { units: Unit[] }) {
  const router = useRouter();
  const [list, setList] = useState(units);
  const [editing, setEditing] = useState<string | null>(null);
  const [deactivating, setDeactivating] = useState<Unit | null>(null);
  const [leavingGen, setLeavingGen] = useState<Unit | null>(null);

  useEffect(() => {
    setList(units);
  }, [units]);

  async function handleActivate(unit: Unit) {
    try {
      await reactivateUnit(unit.id);
    } catch (e) {
      toast.error(
        e instanceof Error
          ? e.message
          : `Couldn't reactivate ${unit.flat_number}. Check your connection and try again.`
      );
      return;
    }
    setList((prev) =>
      prev.map((u) =>
        u.id === unit.id
          ? {
              ...u,
              is_active: true,
              diesel_participates: true,
              diesel_obligation_to_cycle_number: null,
              service_charge_obligation_end: null,
            }
          : u
      )
    );
    toast.success(`${unit.flat_number} is active again`);
    router.refresh();
  }

  async function handleUpdate(
    id: string,
    data: Partial<
      Pick<
        Unit,
        | "flat_number"
        | "owner_name"
        | "phone"
        | "email"
        | "diesel_participates"
        | "service_charge_obligation_start"
        | "diesel_obligation_from_cycle_number"
      >
    >
  ) {
    try {
      await updateUnit(id, data);
    } catch (e) {
      toast.error(
        e instanceof Error
          ? e.message
          : "Couldn't save the changes. Check your connection and try again."
      );
      return;
    }
    setList((prev) =>
      prev.map((u) => (u.id === id ? { ...u, ...data } : u))
    );
    setEditing(null);
    toast.success("Unit updated");
    router.refresh();
  }

  const editingUnit = editing ? list.find((u) => u.id === editing) ?? null : null;

  if (list.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 px-5 py-10 text-center dark:border-zinc-700">
        <p className="font-medium text-zinc-900 dark:text-zinc-100">No units yet</p>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Add your first unit, or import the whole list from a CSV file.
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Phones: one card per unit */}
      <ul className="space-y-3 md:hidden" aria-label="Units">
        {list.map((unit) => (
          <li
            key={unit.id}
            className={`${panel} p-4 ${
              unit.is_active ? "" : "bg-zinc-50 dark:bg-zinc-900/60"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                  {unit.flat_number}
                </p>
                <p className="truncate text-sm text-zinc-600 dark:text-zinc-400">
                  {unit.owner_name}
                </p>
              </div>
              <StatusPill active={unit.is_active} />
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
              {unit.phone && (
                <div className="min-w-0">
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">Phone</dt>
                  <dd className="truncate text-zinc-800 tabular-nums dark:text-zinc-200">
                    {unit.phone}
                  </dd>
                </div>
              )}
              <div className="min-w-0">
                <dt className="text-xs text-zinc-500 dark:text-zinc-400">On the generator</dt>
                <dd className="text-zinc-800 dark:text-zinc-200">
                  {onGenerator(unit) ? "Yes" : "No"}
                  <GeneratorEndNote unit={unit} />
                </dd>
              </div>
              {unit.email && (
                <div className="col-span-2 min-w-0">
                  <dt className="text-xs text-zinc-500 dark:text-zinc-400">Email</dt>
                  <dd className="truncate text-zinc-800 dark:text-zinc-200" title={unit.email}>
                    {unit.email}
                  </dd>
                </div>
              )}
            </dl>

            <div className="mt-4 flex flex-wrap gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setEditing(unit.id)}
                className={`${cardAction} ${cardActionTones.primary}`}
                aria-label={`Edit ${unit.flat_number}`}
              >
                Edit
              </button>
              {unit.is_active && <AddResidentButton unit={unit} variant="card" />}
              {unit.is_active && onGenerator(unit) && (
                <button
                  type="button"
                  onClick={() => setLeavingGen(unit)}
                  className={`${cardAction} ${cardActionTones.neutral}`}
                >
                  End generator
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  unit.is_active ? setDeactivating(unit) : handleActivate(unit)
                }
                className={`${cardAction} ${
                  unit.is_active ? cardActionTones.caution : cardActionTones.primary
                }`}
              >
                {unit.is_active ? "Deactivate" : "Reactivate"}
              </button>
            </div>
          </li>
        ))}
      </ul>

      {/* Tablets and up: the full table */}
      <div className={`${panel} hidden overflow-x-auto md:block`}>
        <table className="min-w-full divide-y divide-zinc-200 dark:divide-zinc-800">
          <thead className="bg-zinc-50 dark:bg-zinc-900">
            <tr>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Flat
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Owner
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Phone
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Email
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Generator
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Status
              </th>
              <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-zinc-500 dark:text-zinc-400">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
            {list.map((unit) => (
              <tr
                key={unit.id}
                className={unit.is_active ? "" : "bg-zinc-50 dark:bg-zinc-900/60"}
              >
                <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {unit.flat_number}
                </td>
                <td className="px-4 py-3 text-sm text-zinc-700 dark:text-zinc-300">
                  {unit.owner_name}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm text-zinc-600 tabular-nums dark:text-zinc-400">
                  {unit.phone ?? "—"}
                </td>
                <td className="max-w-[16rem] px-4 py-3 text-sm text-zinc-600 dark:text-zinc-400">
                  <span className="block truncate" title={unit.email ?? undefined}>
                    {unit.email ?? "—"}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-sm text-zinc-700 dark:text-zinc-300">
                  {onGenerator(unit) ? (
                    <span className="inline-flex items-center gap-1">
                      Yes
                      {unit.is_active && (
                        <button
                          type="button"
                          onClick={() => setLeavingGen(unit)}
                          className={`-my-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${rowActionTones.neutral} ${focusRing}`}
                          aria-label={`End generator participation for ${unit.flat_number}`}
                          title="End generator participation"
                        >
                          End
                        </button>
                      )}
                    </span>
                  ) : (
                    <span className="text-zinc-500 dark:text-zinc-400">No</span>
                  )}
                  <GeneratorEndNote unit={unit} />
                </td>
                <td className="px-4 py-3">
                  <StatusPill active={unit.is_active} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <div className="inline-flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => setEditing(unit.id)}
                      className={`${rowAction} ${rowActionTones.primary}`}
                      aria-label={`Edit ${unit.flat_number}`}
                    >
                      Edit
                    </button>
                    {unit.is_active && <AddResidentButton unit={unit} variant="row" />}
                    <button
                      type="button"
                      onClick={() =>
                        unit.is_active ? setDeactivating(unit) : handleActivate(unit)
                      }
                      className={`${rowAction} ${
                        unit.is_active ? rowActionTones.caution : rowActionTones.primary
                      }`}
                      aria-label={`${unit.is_active ? "Deactivate" : "Reactivate"} ${unit.flat_number}`}
                    >
                      {unit.is_active ? "Deactivate" : "Reactivate"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editingUnit && (
        <EditUnitModal
          unit={editingUnit}
          onCancel={() => setEditing(null)}
          onSave={async (data) => {
            await handleUpdate(editingUnit.id, data);
          }}
        />
      )}
      {leavingGen && (
        <LeaveGeneratorModal
          unit={leavingGen}
          onClose={() => setLeavingGen(null)}
          onDone={(lastCycle) => {
            setList((prev) =>
              prev.map((u) =>
                u.id === leavingGen.id
                  ? {
                      ...u,
                      diesel_participates: false,
                      diesel_obligation_to_cycle_number: lastCycle,
                    }
                  : u
              )
            );
            setLeavingGen(null);
            router.refresh();
          }}
        />
      )}
      {deactivating && (
        <DeactivateUnitModal
          unit={deactivating}
          onClose={() => setDeactivating(null)}
          onDone={(result) => {
            setList((prev) =>
              prev.map((u) =>
                u.id === deactivating.id
                  ? {
                      ...u,
                      is_active: false,
                      diesel_obligation_to_cycle_number: result.dieselLastCycle,
                      service_charge_obligation_end: result.serviceChargeEndDate,
                    }
                  : u
              )
            );
            setDeactivating(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

/* ---------- dialogs ---------- */

const CYCLE_NUMBER_ERROR =
  "Enter the last cycle as a whole number (1 or more), or leave it blank.";

function LeaveGeneratorModal({
  unit,
  onClose,
  onDone,
}: {
  unit: Unit;
  onClose: () => void;
  onDone: (lastCycle: number | null) => void;
}) {
  const [openCycle, setOpenCycle] = useState<number | null>(null);
  const [lastCycle, setLastCycle] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const inputId = useId();

  useEffect(() => {
    getCurrentOpenCycleNumber()
      .then((n) => {
        setOpenCycle(n);
        setLastCycle(n != null ? String(n) : "");
      })
      .catch(() => {
        setOpenCycle(null);
      });
  }, []);

  async function handleConfirm() {
    const trimmed = lastCycle.trim();
    let parsed: number | null = null;
    if (trimmed !== "") {
      const n = parseInt(trimmed, 10);
      if (!Number.isFinite(n) || n < 1) {
        toast.error(CYCLE_NUMBER_ERROR);
        return;
      }
      parsed = n;
    }
    setLoading(true);
    try {
      const res = await leaveGenerator(unit.id, { lastCycleNumber: parsed });
      toast.success(
        res.lastCycleNumber != null
          ? `Generator participation ended after cycle ${res.lastCycleNumber}`
          : "Generator participation ended"
      );
      onDone(res.lastCycleNumber);
    } catch (e) {
      toast.error(
        e instanceof Error
          ? e.message
          : "Couldn't end generator participation. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Sheet
      title={`Take ${unit.flat_number} off the generator`}
      description="Payments made so far stay in the fund. The unit is only billed up to the last cycle you set here."
    >
      <div>
        <label htmlFor={inputId} className={fieldLabel}>
          Last billable cycle
        </label>
        <input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={1}
          value={lastCycle}
          onChange={(e) => setLastCycle(e.target.value)}
          className={`${field} tabular-nums`}
          placeholder={openCycle != null ? String(openCycle) : "Cycle number"}
        />
        <p className={hint}>
          {openCycle != null
            ? `Cycle ${openCycle} is open now. Leave blank to stop billing straight away.`
            : "No cycle is open right now. Leave blank to stop billing straight away."}
        </p>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} disabled={loading} className={buttonGhost}>
          Cancel
        </button>
        <button type="button" onClick={handleConfirm} disabled={loading} className={buttonCaution}>
          {loading ? "Ending…" : "End participation"}
        </button>
      </div>
    </Sheet>
  );
}

function DeactivateUnitModal({
  unit,
  onClose,
  onDone,
}: {
  unit: Unit;
  onClose: () => void;
  onDone: (result: {
    dieselLastCycle: number | null;
    serviceChargeEndDate: string | null;
  }) => void;
}) {
  const [openCycle, setOpenCycle] = useState<number | null>(null);
  const [lastCycle, setLastCycle] = useState<string>("");
  const [endDate, setEndDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [loading, setLoading] = useState(false);
  const cycleId = useId();
  const dateId = useId();

  useEffect(() => {
    getCurrentOpenCycleNumber()
      .then((n) => {
        setOpenCycle(n);
        setLastCycle(n != null ? String(n) : "");
      })
      .catch(() => {
        setOpenCycle(null);
      });
  }, []);

  async function handleConfirm() {
    let parsedCycle: number | null = null;
    const trimmed = lastCycle.trim();
    if (trimmed !== "") {
      const n = parseInt(trimmed, 10);
      if (!Number.isFinite(n) || n < 1) {
        toast.error(CYCLE_NUMBER_ERROR);
        return;
      }
      parsedCycle = n;
    }
    const parsedEnd = endDate.trim() || null;
    setLoading(true);
    try {
      const res = await deactivateUnit(unit.id, {
        dieselLastCycle: parsedCycle,
        serviceChargeEndDate: parsedEnd,
      });
      toast.success(`${unit.flat_number} deactivated`);
      onDone(res);
    } catch (e) {
      toast.error(
        e instanceof Error
          ? e.message
          : `Couldn't deactivate ${unit.flat_number}. Check your connection and try again.`
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Sheet
      title={`Deactivate ${unit.flat_number}`}
      description="Use this when a resident leaves the estate. Past payments and dues stay on the books; billing stops after the dates below."
    >
      <div className="space-y-4">
        <div>
          <label htmlFor={cycleId} className={fieldLabel}>
            Last billable diesel cycle
          </label>
          <input
            id={cycleId}
            type="number"
            inputMode="numeric"
            min={1}
            value={lastCycle}
            onChange={(e) => setLastCycle(e.target.value)}
            className={`${field} tabular-nums`}
            placeholder={openCycle != null ? String(openCycle) : "Cycle number"}
          />
          <p className={hint}>
            {openCycle != null
              ? `Cycle ${openCycle} is open now.`
              : "No cycle is open right now."}{" "}
            Leave blank if the unit was never on the generator.
          </p>
        </div>
        <div>
          <label htmlFor={dateId} className={fieldLabel}>
            Service charge end date
          </label>
          <input
            id={dateId}
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className={field}
          />
          <p className={hint}>Levies for periods ending after this date won&apos;t apply.</p>
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onClose} disabled={loading} className={buttonGhost}>
          Cancel
        </button>
        <button type="button" onClick={handleConfirm} disabled={loading} className={buttonCaution}>
          {loading ? "Deactivating…" : "Deactivate"}
        </button>
      </div>
    </Sheet>
  );
}

function EditUnitModal({
  unit,
  onSave,
  onCancel,
}: {
  unit: Unit;
  onSave: (data: UnitEdit) => void | Promise<void>;
  onCancel: () => void;
}) {
  const [flat, setFlat] = useState(unit.flat_number);
  const [owner, setOwner] = useState(unit.owner_name);
  const [phone, setPhone] = useState(unit.phone ?? "");
  const [email, setEmail] = useState(unit.email ?? "");
  const [diesel, setDiesel] = useState(unit.diesel_participates ?? true);
  const [svcStart, setSvcStart] = useState(
    unit.service_charge_obligation_start?.slice(0, 10) ?? ""
  );
  const [svcEnd, setSvcEnd] = useState(
    unit.service_charge_obligation_end?.slice(0, 10) ?? ""
  );
  const [dieselFrom, setDieselFrom] = useState(
    unit.diesel_obligation_from_cycle_number != null
      ? String(unit.diesel_obligation_from_cycle_number)
      : ""
  );
  const [dieselTo, setDieselTo] = useState(
    unit.diesel_obligation_to_cycle_number != null
      ? String(unit.diesel_obligation_to_cycle_number)
      : ""
  );
  const [saving, setSaving] = useState(false);
  const id = useId();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    let dieselFromCycle: number | null = null;
    if (dieselFrom.trim() !== "") {
      const n = parseInt(dieselFrom, 10);
      if (!Number.isFinite(n) || n < 1) {
        toast.error(
          "Enter the first diesel cycle as a whole number (1 or more), or leave it blank to bill from cycle 1."
        );
        return;
      }
      dieselFromCycle = n;
    }
    let dieselToCycle: number | null = null;
    if (dieselTo.trim() !== "") {
      const n = parseInt(dieselTo, 10);
      if (!Number.isFinite(n) || n < 1) {
        toast.error(
          "Enter the last diesel cycle as a whole number (1 or more), or leave it blank if billing is ongoing."
        );
        return;
      }
      dieselToCycle = n;
    }
    if (
      dieselFromCycle != null &&
      dieselToCycle != null &&
      dieselToCycle < dieselFromCycle
    ) {
      toast.error(
        "The last diesel cycle is before the first one. Swap the numbers or clear one of them."
      );
      return;
    }
    setSaving(true);
    try {
      await onSave({
        flat_number: flat,
        owner_name: owner,
        phone: phone || null,
        email: email || null,
        diesel_participates: diesel,
        service_charge_obligation_start: svcStart.trim() || null,
        service_charge_obligation_end: svcEnd.trim() || null,
        diesel_obligation_from_cycle_number: dieselFromCycle,
        diesel_obligation_to_cycle_number: dieselToCycle,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet title={`Edit ${unit.flat_number}`}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-flat`} className={fieldLabel}>
              Flat
            </label>
            <input
              id={`${id}-flat`}
              value={flat}
              onChange={(e) => setFlat(e.target.value)}
              className={field}
              placeholder="e.g. A1"
            />
          </div>
          <div>
            <label htmlFor={`${id}-owner`} className={fieldLabel}>
              Owner
            </label>
            <input
              id={`${id}-owner`}
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              className={field}
              placeholder="Owner's name"
            />
          </div>
          <div>
            <label htmlFor={`${id}-phone`} className={fieldLabel}>
              Phone
            </label>
            <input
              id={`${id}-phone`}
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={field}
              placeholder="08012345678"
            />
          </div>
          <div>
            <label htmlFor={`${id}-email`} className={fieldLabel}>
              Email
            </label>
            <input
              id={`${id}-email`}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={field}
              placeholder="owner@example.com"
            />
          </div>
        </div>

        <fieldset className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
          <legend className="px-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Diesel generator
          </legend>
          <label className="flex items-center gap-2.5 text-sm text-zinc-800 dark:text-zinc-200">
            <input
              type="checkbox"
              checked={diesel}
              onChange={(e) => setDiesel(e.target.checked)}
              className={checkbox}
            />
            On the generator
          </label>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${id}-dfrom`} className={fieldLabel}>
                First cycle
              </label>
              <input
                id={`${id}-dfrom`}
                type="number"
                inputMode="numeric"
                min={1}
                value={dieselFrom}
                onChange={(e) => setDieselFrom(e.target.value)}
                placeholder="1"
                className={`${field} tabular-nums`}
              />
              <p className={hint}>Blank bills from cycle 1.</p>
            </div>
            <div>
              <label htmlFor={`${id}-dto`} className={fieldLabel}>
                Last cycle
              </label>
              <input
                id={`${id}-dto`}
                type="number"
                inputMode="numeric"
                min={1}
                value={dieselTo}
                onChange={(e) => setDieselTo(e.target.value)}
                placeholder="Ongoing"
                className={`${field} tabular-nums`}
              />
              <p className={hint}>Blank means ongoing.</p>
            </div>
          </div>
        </fieldset>

        <fieldset className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
          <legend className="px-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Service charge
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${id}-sfrom`} className={fieldLabel}>
                Liable from
              </label>
              <input
                id={`${id}-sfrom`}
                type="date"
                value={svcStart}
                onChange={(e) => setSvcStart(e.target.value)}
                className={field}
              />
              <p className={hint}>Blank covers every period.</p>
            </div>
            <div>
              <label htmlFor={`${id}-sto`} className={fieldLabel}>
                Liable until
              </label>
              <input
                id={`${id}-sto`}
                type="date"
                value={svcEnd}
                onChange={(e) => setSvcEnd(e.target.value)}
                className={field}
              />
              <p className={hint}>Blank means ongoing.</p>
            </div>
          </div>
        </fieldset>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={saving} className={buttonGhost}>
            Cancel
          </button>
          <button type="submit" disabled={saving} className={buttonPrimary}>
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function AddResidentButton({
  unit,
  variant,
}: {
  unit: Unit;
  variant: "row" | "card";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          variant === "row"
            ? `${rowAction} ${rowActionTones.neutral}`
            : `${cardAction} ${cardActionTones.neutral}`
        }
        aria-label={`Add a resident to ${unit.flat_number}`}
      >
        Add resident
      </button>
      {open && (
        <AddResidentModal
          unit={unit}
          onClose={() => setOpen(false)}
          onAdded={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

export function AddUnitButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonPrimary}>
        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
          <path d="M8 3v10M3 8h10" strokeLinecap="round" />
        </svg>
        Add unit
      </button>
      {open && (
        <AddUnitModal
          onClose={() => setOpen(false)}
          onAdded={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function ImportUnitsButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonSecondary}>
        Import from CSV
      </button>
      {open && (
        <ImportUnitsModal
          onClose={() => setOpen(false)}
          onImported={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      )}
    </>
  );
}

function ImportUnitsModal({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<{ flat: string; success: boolean; error?: string }[] | null>(null);
  const fileId = useId();

  function parseCSV(text: string): { flat_number: string; owner_name: string; phone: string | null; email: string | null }[] {
    const lines = text.trim().split(/\r?\n/).filter((l) => l.trim());
    if (lines.length === 0) return [];

    const parseRow = (row: string) => {
      const values: string[] = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < row.length; i++) {
        const c = row[i];
        if (c === '"') {
          inQuotes = !inQuotes;
        } else if ((c === "," && !inQuotes) || (c === "\t" && !inQuotes)) {
          values.push(current.trim());
          current = "";
        } else {
          current += c;
        }
      }
      values.push(current.trim());
      return values;
    };

    const rows = lines.map(parseRow);
    const header = rows[0].map((h) => h.toLowerCase().replace(/\s+/g, "_"));
    const flatIdx = header.findIndex((h) => h === "flat_number" || h === "flat");
    const ownerIdx = header.findIndex((h) => h === "owner_name" || h === "owner");
    const phoneIdx = header.findIndex((h) => h === "phone");
    const emailIdx = header.findIndex((h) => h === "email");

    const hasHeader =
      flatIdx >= 0 ||
      ownerIdx >= 0 ||
      (header[0]?.includes("flat") || header[1]?.includes("owner"));
    const dataRows = hasHeader ? rows.slice(1) : rows;

    return dataRows.map((vals) => ({
      flat_number: (flatIdx >= 0 ? vals[flatIdx] : vals[0]) ?? "",
      owner_name: (ownerIdx >= 0 ? vals[ownerIdx] : vals[1]) ?? "",
      phone: phoneIdx >= 0 && vals[phoneIdx] ? vals[phoneIdx] : null,
      email: emailIdx >= 0 && vals[emailIdx] ? vals[emailIdx] : null,
    }));
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResults(null);
    setLoading(true);
    try {
      const text = await file.text();
      const rows = parseCSV(text);
      if (rows.length === 0) {
        setError(
          "No units found in that file. Check it has the columns flat_number, owner_name, phone and email, then choose it again."
        );
        setLoading(false);
        return;
      }
      const res = await importUnitsFromCSV(rows);
      setResults(res);
      const successCount = res.filter((r) => r.success).length;
      if (successCount > 0) {
        toast.success(`Imported ${plural(successCount, "unit")}`);
        onImported();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "The import didn't go through. Check your connection and choose the file again."
      );
      toast.error("Import failed. See the details in the dialog.");
    } finally {
      setLoading(false);
      e.target.value = "";
    }
  }

  const code = "rounded bg-zinc-100 px-1 py-0.5 text-[0.85em] text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200";

  return (
    <Sheet
      title="Import units from a CSV file"
      description={
        <>
          The file needs the columns <code className={code}>flat_number</code>,{" "}
          <code className={code}>owner_name</code>, <code className={code}>phone</code> and{" "}
          <code className={code}>email</code>. Only the first two are required.
        </>
      }
    >
      <label htmlFor={fileId} className={fieldLabel}>
        CSV file
      </label>
      <input
        id={fileId}
        type="file"
        accept=".csv"
        onChange={handleFile}
        disabled={loading}
        className="block w-full text-sm text-zinc-700 file:mr-3 file:rounded-xl file:border-0 file:bg-emerald-600 file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-white hover:file:bg-emerald-700 disabled:opacity-60 dark:text-zinc-300 dark:file:bg-emerald-500 dark:file:text-zinc-950 dark:hover:file:bg-emerald-400"
      />
      {loading && (
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400" role="status">
          Importing…
        </p>
      )}
      {error && (
        <p className="mt-3 text-sm text-red-700 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
      {results && (
        <ul className="mt-4 max-h-40 divide-y divide-zinc-100 overflow-y-auto rounded-xl border border-zinc-200 text-sm dark:divide-zinc-800 dark:border-zinc-800">
          {results.map((r, i) => (
            <li key={i} className="flex items-baseline justify-between gap-3 px-3 py-2">
              <span className="truncate font-medium text-zinc-900 dark:text-zinc-100">{r.flat}</span>
              <span
                className={`shrink-0 text-right ${
                  r.success
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-red-700 dark:text-red-400"
                }`}
              >
                {r.success ? "Added" : r.error}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 flex justify-end">
        <button type="button" onClick={onClose} className={buttonGhost}>
          Close
        </button>
      </div>
    </Sheet>
  );
}

function AddResidentModal({
  unit,
  onClose,
  onAdded,
}: {
  unit: Unit;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const emailId = useId();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      await addResidentToUnit(unit.id, email.trim());
      toast.success(`Resident added to ${unit.flat_number}`);
      onAdded();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Couldn't add the resident. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Sheet title={`Add a resident to ${unit.flat_number}`}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor={emailId} className={fieldLabel}>
            Email
          </label>
          <input
            id={emailId}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={field}
            placeholder="resident@example.com"
            autoComplete="off"
            required
          />
          <p className={hint}>
            Use the email they sign in with. They need to have signed in once already.
          </p>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={buttonGhost}>
            Cancel
          </button>
          <button type="submit" disabled={loading} className={buttonPrimary}>
            {loading ? "Adding…" : "Add resident"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

function AddUnitModal({
  onClose,
  onAdded,
}: {
  onClose: () => void;
  onAdded: () => void;
}) {
  const router = useRouter();
  const [flat, setFlat] = useState("");
  const [owner, setOwner] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [dieselParticipates, setDieselParticipates] = useState(true);
  const [loading, setLoading] = useState(false);
  const id = useId();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!flat.trim() || !owner.trim()) return;
    setLoading(true);
    try {
      await addUnit({
        flat_number: flat.trim(),
        owner_name: owner.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        diesel_participates: dieselParticipates,
      });
      toast.success("Unit added");
      onAdded();
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Couldn't add the unit. Check your connection and try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Sheet title="Add unit">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor={`${id}-flat`} className={fieldLabel}>
            Flat number
          </label>
          <input
            id={`${id}-flat`}
            value={flat}
            onChange={(e) => setFlat(e.target.value)}
            className={field}
            placeholder="e.g. A1"
            required
          />
        </div>
        <div>
          <label htmlFor={`${id}-owner`} className={fieldLabel}>
            Owner name
          </label>
          <input
            id={`${id}-owner`}
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            className={field}
            placeholder="John Doe"
            required
          />
        </div>
        <div>
          <label htmlFor={`${id}-phone`} className={fieldLabel}>
            Phone <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
          </label>
          <input
            id={`${id}-phone`}
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={field}
            placeholder="08012345678"
          />
        </div>
        <div>
          <label htmlFor={`${id}-email`} className={fieldLabel}>
            Email <span className="font-normal text-zinc-500 dark:text-zinc-400">(optional)</span>
          </label>
          <input
            id={`${id}-email`}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={field}
            placeholder="owner@example.com"
          />
        </div>
        <label className="flex items-start gap-2.5 text-sm text-zinc-800 dark:text-zinc-200">
          <input
            type="checkbox"
            checked={dieselParticipates}
            onChange={(e) => setDieselParticipates(e.target.checked)}
            className={`${checkbox} mt-0.5`}
          />
          <span>
            On the generator
            <span className="block text-xs text-zinc-500 dark:text-zinc-400">
              The unit pays into the diesel fund each cycle.
            </span>
          </span>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={buttonGhost}>
            Cancel
          </button>
          <button type="submit" disabled={loading} className={buttonPrimary}>
            {loading ? "Adding…" : "Add unit"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
