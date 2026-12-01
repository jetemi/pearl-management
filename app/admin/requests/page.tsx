import Link from "next/link";
import { redirect } from "next/navigation";
import { format } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { getCurrentResident } from "@/lib/auth";
import { canAccessAdminArea } from "@/lib/auth-roles";
import { RequestStatusBadge } from "@/components/requests/request-status-badge";
import type { ResidentRequestStatus } from "@/lib/actions/requests";
import { flatNumberFromUnitsJoin } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { panel } from "@/components/ui/styles";
import { plural } from "@/lib/plural";

type RequestRow = {
  id: string;
  title: string;
  status: ResidentRequestStatus;
  created_at: string;
  flat: string;
};

export default async function AdminRequestsPage() {
  const resident = await getCurrentResident();
  if (!resident) redirect("/login");
  if (!canAccessAdminArea(resident.role)) redirect("/my");

  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("resident_requests")
    .select("id, title, status, created_at, units(flat_number)")
    .order("created_at", { ascending: false });

  const requests: RequestRow[] = (rows ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    status: r.status as ResidentRequestStatus,
    created_at: r.created_at,
    flat: flatNumberFromUnitsJoin(
      r.units as
        | { flat_number: string }
        | { flat_number: string }[]
        | null
    ),
  }));

  const open = requests.filter((r) => r.status === "open");
  const inProgress = requests.filter((r) => r.status === "in_progress");
  const closed = requests.filter((r) => r.status === "closed");

  return (
    <div>
      <PageHeader
        title="Resident requests"
        description="Faults and help requests sent in by residents. Open one to read it and move it along as you handle it."
      />

      {requests.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 px-5 py-10 text-center dark:border-zinc-700">
          <p className="font-medium text-zinc-900 dark:text-zinc-100">No requests yet</p>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            When a resident reports a fault or asks for help, it will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          <RequestGroup
            id="open-requests"
            title="Waiting for a response"
            count={open.length}
            rows={open}
            empty="Nothing waiting. New requests will show up here."
          />
          {inProgress.length > 0 && (
            <RequestGroup
              id="in-progress-requests"
              title="In progress"
              count={inProgress.length}
              rows={inProgress}
            />
          )}
          {closed.length > 0 && (
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg py-1 text-lg font-semibold text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-50 dark:text-zinc-100 dark:focus-visible:ring-emerald-400 dark:focus-visible:ring-offset-zinc-950 [&::-webkit-details-marker]:hidden">
                <svg
                  viewBox="0 0 16 16"
                  className="h-4 w-4 text-zinc-500 transition-transform group-open:rotate-90 dark:text-zinc-400"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  aria-hidden="true"
                >
                  <path d="M6 3.5 10.5 8 6 12.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Closed
                <span className="text-sm font-normal text-zinc-500 dark:text-zinc-400">
                  {plural(closed.length, "request")}
                </span>
              </summary>
              <div className="mt-3">
                <RequestList rows={closed} />
              </div>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

function RequestGroup({
  id,
  title,
  count,
  rows,
  empty,
}: {
  id: string;
  title: string;
  count: number;
  rows: RequestRow[];
  empty?: string;
}) {
  return (
    <section aria-labelledby={id}>
      <h2
        id={id}
        className="mb-3 flex items-baseline gap-2 text-lg font-semibold text-zinc-900 dark:text-zinc-100"
      >
        {title}
        <span className="text-sm font-normal text-zinc-500 dark:text-zinc-400">
          {plural(count, "request")}
        </span>
      </h2>
      {rows.length > 0 ? (
        <RequestList rows={rows} />
      ) : (
        <p className="rounded-2xl border border-dashed border-zinc-300 px-5 py-6 text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          {empty}
        </p>
      )}
    </section>
  );
}

function RequestList({ rows }: { rows: RequestRow[] }) {
  return (
    <ul className={`${panel} divide-y divide-zinc-100 overflow-hidden dark:divide-zinc-800`}>
      {rows.map((r) => (
        <li key={r.id}>
          <Link
            href={`/admin/requests/${r.id}`}
            className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-zinc-50 focus-visible:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 dark:hover:bg-zinc-800/60 dark:focus-visible:bg-zinc-800/60 dark:focus-visible:ring-emerald-400"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-zinc-900 dark:text-zinc-100">
                {r.title}
              </span>
              <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-zinc-500 dark:text-zinc-400">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">Flat {r.flat}</span>
                <time dateTime={r.created_at}>
                  {format(new Date(r.created_at), "MMM d, yyyy 'at' h:mm a")}
                </time>
              </span>
            </span>
            <RequestStatusBadge status={r.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
