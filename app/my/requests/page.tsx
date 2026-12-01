import Link from "next/link";
import { redirect } from "next/navigation";
import { format } from "date-fns";
import { createClient } from "@/lib/supabase/server";
import { getCurrentResident } from "@/lib/auth";
import { NewRequestForm } from "@/components/requests/new-request-form";
import { RequestStatusBadge } from "@/components/requests/request-status-badge";
import type { ResidentRequestStatus } from "@/lib/actions/requests";
import { PageHeader } from "@/components/ui/page-header";
import { panel } from "@/components/ui/styles";

export default async function MyRequestsPage() {
  const resident = await getCurrentResident();
  if (!resident) redirect("/login");

  if (resident.role === "facility_manager") {
    redirect("/admin/requests");
  }

  if (!resident.unit_id) {
    return (
      <div>
        <PageHeader title="Requests" />
        <div className={`${panel} p-6`}>
          <h2 className="text-lg font-semibold">Your flat isn&apos;t linked yet</h2>
          <p className="mt-2 text-zinc-600 dark:text-zinc-400">
            Ask the estate committee to link your account to your flat, then you can send
            requests from here.
          </p>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("resident_requests")
    .select("id, title, status, created_at")
    .eq("created_by", resident.id)
    .order("created_at", { ascending: false });

  return (
    <div>
      <PageHeader
        title="Requests"
        description="Report a fault or ask facility management for help. They're emailed straight away, and you can follow up on WhatsApp."
      />

      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start md:gap-6">
        <section className={`${panel} p-5 md:p-6`} aria-labelledby="new-request-heading">
          <h2 id="new-request-heading" className="mb-4 text-lg font-semibold">
            New request
          </h2>
          <NewRequestForm />
        </section>

        <section aria-labelledby="your-requests-heading">
          <h2 id="your-requests-heading" className="mb-3 text-lg font-semibold">
            Your requests
          </h2>
          {rows && rows.length > 0 ? (
            <ul className={`${panel} divide-y divide-zinc-100 overflow-hidden dark:divide-zinc-800`}>
              {rows.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/my/requests/${r.id}`}
                    className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-zinc-50 focus-visible:bg-zinc-50 focus-visible:outline-none dark:hover:bg-zinc-800/60 dark:focus-visible:bg-zinc-800/60"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-zinc-900 dark:text-zinc-100">
                        {r.title}
                      </span>
                      <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                        {format(new Date(r.created_at), "MMM d, yyyy 'at' h:mm a")}
                      </span>
                    </span>
                    <RequestStatusBadge status={r.status as ResidentRequestStatus} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl border border-dashed border-zinc-300 px-5 py-8 text-center dark:border-zinc-700">
              <p className="font-medium">No requests yet</p>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                Requests you send will appear here with their progress.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
