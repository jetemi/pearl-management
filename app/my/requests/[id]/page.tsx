import { notFound, redirect } from "next/navigation";
import { format } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { getCurrentResident } from "@/lib/auth";
import {
  RequestProgress,
  RequestStatusBadge,
} from "@/components/requests/request-status-badge";
import { PageHeader } from "@/components/ui/page-header";
import { panel } from "@/components/ui/styles";
import type { ResidentRequestStatus } from "@/lib/actions/requests";
import { flatNumberFromUnitsJoin } from "@/lib/utils";

export default async function MyRequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const resident = await getCurrentResident();
  if (!resident) redirect("/login");

  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("resident_requests")
    .select(
      "id, title, body, status, created_at, updated_at, created_by, units(flat_number)"
    )
    .eq("id", id)
    .single();

  if (error || !row) notFound();
  if (row.created_by !== resident.id) notFound();

  const flat = flatNumberFromUnitsJoin(
    row.units as
      | { flat_number: string }
      | { flat_number: string }[]
      | null
  );

  return (
    <div>
      <PageHeader
        back={{ href: "/my/requests", label: "All requests" }}
        title={row.title}
        description={`Flat ${flat}. Sent ${format(new Date(row.created_at), "MMM d, yyyy 'at' h:mm a")}.`}
        actions={<RequestStatusBadge status={row.status as ResidentRequestStatus} />}
      />

      <div className="space-y-5 md:space-y-6">
        <section className={`${panel} p-5 md:p-6`} aria-label="Progress">
          <RequestProgress status={row.status as ResidentRequestStatus} />
          {row.updated_at && row.updated_at !== row.created_at && (
            <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
              Last updated {format(new Date(row.updated_at), "MMM d, yyyy 'at' h:mm a")}
            </p>
          )}
        </section>

        <section className={`${panel} p-5 md:p-6`} aria-labelledby="message-heading">
          <h2 id="message-heading" className="text-lg font-semibold">
            Your message
          </h2>
          <p className="mt-3 max-w-[70ch] leading-relaxed whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">
            {row.body}
          </p>
        </section>
      </div>
    </div>
  );
}
