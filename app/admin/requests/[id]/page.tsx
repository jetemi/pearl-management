import { notFound, redirect } from "next/navigation";
import { format } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { getCurrentResident } from "@/lib/auth";
import {
  canAccessAdminArea,
  isCommittee,
  isFacilityManager,
} from "@/lib/auth-roles";
import {
  RequestProgress,
  RequestStatusBadge,
} from "@/components/requests/request-status-badge";
import { UpdateRequestStatus } from "@/components/requests/update-request-status";
import type { ResidentRequestStatus } from "@/lib/actions/requests";
import { flatNumberFromUnitsJoin } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { panel } from "@/components/ui/styles";

type UnitJoin = { flat_number: string; owner_name?: string | null };

/** Owner name from a Supabase join that may come back as an object or a one-item array. */
function ownerNameFromJoin(units: UnitJoin | UnitJoin[] | null | undefined): string | null {
  const unit = Array.isArray(units) ? units[0] : units;
  const name = unit?.owner_name?.trim();
  return name ? name : null;
}

export default async function AdminRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const resident = await getCurrentResident();
  if (!resident) redirect("/login");
  if (!canAccessAdminArea(resident.role)) redirect("/my");

  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("resident_requests")
    .select(
      "id, title, body, status, created_at, updated_at, units(flat_number, owner_name)"
    )
    .eq("id", id)
    .single();

  if (error || !row) notFound();

  const flat = flatNumberFromUnitsJoin(
    row.units as
      | { flat_number: string }
      | { flat_number: string }[]
      | null
  );
  const owner = ownerNameFromJoin(row.units as UnitJoin | UnitJoin[] | null);
  const status = row.status as ResidentRequestStatus;

  const canUpdate =
    isCommittee(resident.role) || isFacilityManager(resident.role);

  return (
    <div>
      <PageHeader
        back={{ href: "/admin/requests", label: "All requests" }}
        title={row.title}
        description={`From flat ${flat}${owner ? ` (${owner})` : ""}. Sent ${format(
          new Date(row.created_at),
          "MMM d, yyyy 'at' h:mm a"
        )}.`}
        actions={<RequestStatusBadge status={status} />}
      />

      <div className="space-y-5 md:space-y-6">
        <section className={`${panel} p-5 md:p-6`} aria-label="Progress">
          <RequestProgress status={status} />
          {row.updated_at && row.updated_at !== row.created_at && (
            <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
              Last updated {format(new Date(row.updated_at), "MMM d, yyyy 'at' h:mm a")}
            </p>
          )}
        </section>

        <div
          className={
            canUpdate
              ? "grid gap-5 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] md:items-start md:gap-6"
              : undefined
          }
        >
          <section className={`${panel} p-5 md:p-6`} aria-labelledby="message-heading">
            <h2 id="message-heading" className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Message from the resident
            </h2>
            <p className="mt-3 max-w-[70ch] leading-relaxed whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">
              {row.body}
            </p>
          </section>

          {canUpdate && (
            <section className={`${panel} p-5 md:p-6`} aria-labelledby="status-heading">
              <h2 id="status-heading" className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Update status
              </h2>
              <p className="mt-1 mb-4 text-sm text-zinc-600 dark:text-zinc-400">
                The resident sees the new status on their requests page.
              </p>
              <UpdateRequestStatus requestId={row.id} current={status} />
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
