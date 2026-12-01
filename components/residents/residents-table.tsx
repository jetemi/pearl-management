"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { updateResidentPhone, updateResidentRole } from "@/lib/actions/residents";
import type { ResidentRole } from "@/lib/auth-roles";
import { field, fieldLabel, panel, textLink } from "@/components/ui/styles";

interface ResidentRow {
  id: string;
  unit_id: string | null;
  role: ResidentRole;
  phone: string | null;
  auth_email: string | null;
  units:
    | { flat_number: string; owner_name: string; phone: string | null }
    | {
        flat_number: string;
        owner_name: string;
        phone: string | null;
      }[]
    | null;
}

const ROLES: ResidentRole[] = [
  "resident",
  "treasurer",
  "secretary",
  "chairman",
  "facility_manager",
];

const ROLE_LABEL: Record<ResidentRole, string> = {
  resident: "Resident",
  treasurer: "Treasurer",
  secretary: "Secretary",
  chairman: "Chairman",
  facility_manager: "Facility manager",
};

/** Committee roles share one calm indigo; the chairman's dot is lamp amber. */
const committeePill =
  "bg-indigo-50 text-indigo-900 ring-indigo-200 dark:bg-indigo-400/10 dark:text-indigo-200 dark:ring-indigo-400/25";

const ROLE_STYLE: Record<ResidentRole, { pill: string; dot: string }> = {
  chairman: { pill: committeePill, dot: "bg-amber-500 dark:bg-lamp" },
  treasurer: { pill: committeePill, dot: "bg-indigo-500 dark:bg-indigo-300" },
  secretary: { pill: committeePill, dot: "bg-indigo-500 dark:bg-indigo-300" },
  facility_manager: {
    pill: "bg-teal-50 text-teal-900 ring-teal-200 dark:bg-teal-400/10 dark:text-teal-200 dark:ring-teal-400/25",
    dot: "bg-teal-500 dark:bg-teal-300",
  },
  resident: {
    pill: "bg-zinc-100 text-zinc-700 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700",
    dot: "bg-zinc-400 dark:bg-zinc-500",
  },
};

function RoleBadge({ role }: { role: ResidentRole }) {
  const s = ROLE_STYLE[role] ?? ROLE_STYLE.resident;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${s.pill}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {ROLE_LABEL[role] ?? role}
    </span>
  );
}

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-emerald-400 dark:focus-visible:ring-offset-zinc-900";

/** Compact select/input for table cells (the shared `field` is sized for forms). */
const compactField =
  "rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 transition-[border-color,box-shadow] focus:border-emerald-600 focus:shadow-[0_0_0_3px_rgba(5,150,105,0.14)] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-emerald-400";

function flatOf(r: ResidentRow) {
  return Array.isArray(r.units) ? r.units[0]?.flat_number : r.units?.flat_number;
}

function unitPhoneOf(r: ResidentRow) {
  return Array.isArray(r.units) ? r.units[0]?.phone ?? null : r.units?.phone ?? null;
}

/** How a row is named to assistive tech: flat, else email. */
function nameOf(r: ResidentRow) {
  return flatOf(r) || r.auth_email || "this resident";
}

export function ResidentsTable({ residents }: { residents: ResidentRow[] }) {
  const router = useRouter();

  async function handlePhoneSave(residentId: string, value: string) {
    try {
      await updateResidentPhone(residentId, value || null);
      toast.success("WhatsApp number saved");
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Couldn't save the number. Check your connection and try again."
      );
    }
  }

  async function handleRoleChange(residentId: string, newRole: ResidentRole) {
    try {
      await updateResidentRole(residentId, newRole);
      toast.success(`Role changed to ${ROLE_LABEL[newRole].toLowerCase()}`);
      router.refresh();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Couldn't change the role. Check your connection and try again."
      );
    }
  }

  if (residents.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-zinc-300 px-5 py-10 text-center dark:border-zinc-700">
        <p className="font-medium text-zinc-900 dark:text-zinc-100">No residents yet</p>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          People show up here once they&apos;re added to a flat on the{" "}
          <Link href="/admin/units" className={textLink}>
            units page
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Phones: one card per resident */}
      <ul className="space-y-3 md:hidden" aria-label="Residents">
        {residents.map((r) => (
          <li key={r.id} className={`${panel} p-4`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                  {flatOf(r) || "No flat linked"}
                </p>
                <p
                  className="truncate text-sm text-zinc-600 dark:text-zinc-400"
                  title={r.auth_email ?? undefined}
                >
                  {r.auth_email ?? "No sign-in email"}
                </p>
              </div>
              <RoleBadge role={r.role} />
            </div>

            <div className="mt-4 space-y-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
              <RoleSelect
                resident={r}
                onChange={handleRoleChange}
                variant="card"
              />
              <PhoneCell
                residentId={r.id}
                initialPhone={r.phone ?? ""}
                unitPhone={unitPhoneOf(r)}
                label={`WhatsApp number for ${nameOf(r)}`}
                onSave={handlePhoneSave}
                variant="card"
              />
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
                Email
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Role
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-zinc-500 dark:text-zinc-400">
                WhatsApp number
              </th>
              <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Change role
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 bg-white dark:divide-zinc-800 dark:bg-zinc-900">
            {residents.map((r) => (
              <tr key={r.id} className="align-top">
                <td className="whitespace-nowrap px-4 py-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {flatOf(r) || "—"}
                </td>
                <td className="max-w-[16rem] px-4 py-3 text-sm text-zinc-700 dark:text-zinc-300">
                  {r.auth_email ? (
                    <span className="block truncate" title={r.auth_email}>
                      {r.auth_email}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-3">
                  <RoleBadge role={r.role} />
                </td>
                <td className="w-[17rem] px-4 py-3">
                  <PhoneCell
                    residentId={r.id}
                    initialPhone={r.phone ?? ""}
                    unitPhone={unitPhoneOf(r)}
                    label={`WhatsApp number for ${nameOf(r)}`}
                    onSave={handlePhoneSave}
                    variant="row"
                  />
                </td>
                <td className="px-4 py-3 text-right">
                  <RoleSelect resident={r} onChange={handleRoleChange} variant="row" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function RoleSelect({
  resident,
  onChange,
  variant,
}: {
  resident: ResidentRow;
  onChange: (residentId: string, newRole: ResidentRole) => void | Promise<void>;
  variant: "row" | "card";
}) {
  const id = useId();
  const select = (
    <select
      id={id}
      value={resident.role}
      onChange={(e) => onChange(resident.id, e.target.value as ResidentRole)}
      aria-label={variant === "row" ? `Role for ${nameOf(resident)}` : undefined}
      className={variant === "row" ? compactField : field}
    >
      {ROLES.map((role) => (
        <option key={role} value={role}>
          {ROLE_LABEL[role]}
        </option>
      ))}
    </select>
  );
  if (variant === "row") return select;
  return (
    <div>
      <label htmlFor={id} className={fieldLabel}>
        Role
      </label>
      {select}
    </div>
  );
}

function PhoneCell({
  residentId,
  initialPhone,
  unitPhone,
  label,
  onSave,
  variant,
}: {
  residentId: string;
  initialPhone: string;
  unitPhone: string | null;
  label: string;
  onSave: (residentId: string, value: string) => void | Promise<void>;
  variant: "row" | "card";
}) {
  const [value, setValue] = useState(initialPhone);
  const id = useId();
  useEffect(() => {
    setValue(initialPhone);
  }, [initialPhone]);

  const card = variant === "card";

  return (
    <div>
      {card && (
        <label htmlFor={id} className={fieldLabel}>
          WhatsApp number
        </label>
      )}
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="tel"
          inputMode="tel"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="e.g. 2348012345678"
          aria-label={card ? undefined : label}
          className={`min-w-0 flex-1 tabular-nums ${card ? field : compactField}`}
        />
        <button
          type="button"
          onClick={() => onSave(residentId, value)}
          aria-label={`Save ${label.charAt(0).toLowerCase()}${label.slice(1)}`}
          className={`shrink-0 border border-zinc-300 bg-white font-semibold text-zinc-800 transition-colors hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 ${focusRing} ${
            card ? "min-h-11 rounded-xl px-4 text-sm" : "rounded-lg px-3 py-1.5 text-sm"
          }`}
        >
          Save
        </button>
      </div>
      {unitPhone && (
        <p className="mt-1 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
          Unit registry has {unitPhone}
        </p>
      )}
    </div>
  );
}
