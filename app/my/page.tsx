import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { getCurrentResident } from "@/lib/auth";
import { isFacilityManager } from "@/lib/auth-roles";
import {
  getUnitDieselBalance,
  getUnitServiceChargeStatus,
  formatCurrency,
} from "@/lib/utils";
import { format } from "date-fns";
import { plural } from "@/lib/plural";
import { PageHeader } from "@/components/ui/page-header";
import { buttonPrimary, panel } from "@/components/ui/styles";
import { DieselPanel, DuesHero, ServiceChargePanel } from "@/components/resident/dues";
import { RequestsIcon } from "@/components/shell/icons";

export default async function MyDashboardPage() {
  const resident = await getCurrentResident();

  if (!resident) {
    redirect("/login");
  }

  if (!resident.unit_id) {
    if (isFacilityManager(resident.role)) {
      return (
        <div>
          <PageHeader title={greeting()} description="You're signed in as a facility manager." />
          <div className={`${panel} p-6`}>
            <p className="text-zinc-700 dark:text-zinc-300">
              Residents&apos; requests come to you. Open them to reply or update their status.
            </p>
            <Link href="/admin/requests" className={`${buttonPrimary} mt-4`}>
              Open requests
            </Link>
          </div>
        </div>
      );
    }
    return (
      <div>
        <PageHeader title={greeting()} />
        <div className={`${panel} p-6`}>
          <h2 className="text-lg font-semibold">Your flat isn&apos;t linked yet</h2>
          <p className="mt-2 text-zinc-600 dark:text-zinc-400">
            Ask the estate committee to link your account to your flat. Your dues and
            payments will show here once they do.
          </p>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const { data: unit } = await supabase
    .from("units")
    .select("flat_number, owner_name, diesel_participates")
    .eq("id", resident.unit_id)
    .single();

  const dieselParticipates = unit?.diesel_participates ?? true;
  const balance = await getUnitDieselBalance(
    supabase,
    resident.unit_id,
    dieselParticipates
  );
  const serviceChargeStatus = await getUnitServiceChargeStatus(
    supabase,
    resident.unit_id
  );

  const { data: recentPayments } = await supabase
    .from("diesel_contributions")
    .select("amount_paid, payment_date, payment_ref")
    .eq("unit_id", resident.unit_id)
    .order("payment_date", { ascending: false })
    .limit(5);

  const { data: notices } = await supabase
    .from("notices")
    .select("id, title, body, created_at")
    .order("created_at", { ascending: false })
    .limit(3);

  const { count: activeRequests } = await supabase
    .from("resident_requests")
    .select("id", { count: "exact", head: true })
    .eq("created_by", resident.id)
    .neq("status", "closed");

  return (
    <div>
      <PageHeader title={greeting()} />

      <div className="space-y-5 md:space-y-6">
        <DuesHero
          diesel={balance}
          service={serviceChargeStatus}
          dieselBank={process.env.NEXT_PUBLIC_BANK_DETAILS}
          serviceBank={process.env.NEXT_PUBLIC_FACILITY_BANK_DETAILS}
        />

        <Link
          href="/my/requests"
          className={`${panel} group flex items-center gap-4 p-4 transition-colors hover:border-emerald-600/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 md:p-5`}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300">
            <RequestsIcon className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Something need fixing?</span>
            <span className="block text-sm text-zinc-600 dark:text-zinc-400">
              {activeRequests
                ? `You have ${plural(activeRequests, "open request")}. Send another or check on them.`
                : "Send a request to facility management."}
            </span>
          </span>
          <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
            <path d="M6 3.5 10.5 8 6 12.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>

        <div className="grid gap-5 md:grid-cols-2 md:gap-6">
          <DieselPanel balance={balance} />
          <ServiceChargePanel status={serviceChargeStatus} />
        </div>

        <div className="grid gap-5 md:grid-cols-2 md:gap-6">
          <section className={`${panel} p-5 md:p-6`} aria-labelledby="payments-heading">
            <h2 id="payments-heading" className="text-lg font-semibold">
              Recent diesel payments
            </h2>
            {recentPayments && recentPayments.length > 0 ? (
              <ul className="mt-2 divide-y divide-zinc-100 dark:divide-zinc-800">
                {recentPayments.map((p, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-4 py-3">
                    <span className="min-w-0">
                      <span className="block text-zinc-800 dark:text-zinc-200">
                        {format(new Date(p.payment_date), "MMM d, yyyy")}
                      </span>
                      {p.payment_ref && (
                        <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
                          Ref {p.payment_ref}
                        </span>
                      )}
                    </span>
                    <span className="font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                      {formatCurrency(Number(p.amount_paid))}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                No payments recorded yet. Payments appear here once the treasurer records them.
              </p>
            )}
          </section>

          <section className={`${panel} p-5 md:p-6`} aria-labelledby="notices-heading">
            <h2 id="notices-heading" className="text-lg font-semibold">
              Notices
            </h2>
            {notices && notices.length > 0 ? (
              <ul className="mt-2 divide-y divide-zinc-100 dark:divide-zinc-800">
                {notices.map((n) => (
                  <li key={n.id} className="py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-medium text-zinc-900 dark:text-zinc-100">{n.title}</h3>
                      <time className="shrink-0 text-xs text-zinc-500 dark:text-zinc-400">
                        {format(new Date(n.created_at), "MMM d")}
                      </time>
                    </div>
                    <p className="mt-1 line-clamp-4 text-sm leading-relaxed whitespace-pre-wrap text-zinc-600 dark:text-zinc-400">
                      {n.body}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                No notices from the committee yet.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

/** Time-of-day greeting in Nigerian time (the server runs in UTC). */
function greeting() {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Lagos" }).format(new Date())
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
