import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { format } from "date-fns";
import { redirect } from "next/navigation";
import { getCurrentResident } from "@/lib/auth";
import { isFacilityManager } from "@/lib/auth-roles";
import {
  flatNumberFromUnitsJoin,
  formatCurrency,
  getDieselPoolTotals,
  getUnitDieselBalance,
} from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { panel, textLink } from "@/components/ui/styles";
import { CollectionBoard } from "@/components/admin/collection-board";

export default async function AdminOverviewPage() {
  const resident = await getCurrentResident();
  if (resident && isFacilityManager(resident.role)) {
    redirect("/admin/requests");
  }

  const supabase = await createClient();

  const { count: unitsCount } = await supabase
    .from("units")
    .select("*", { count: "exact", head: true })
    .eq("is_active", true);

  const { data: currentCycle } = await supabase
    .from("diesel_cycles")
    .select("*")
    .is("closed_at", null)
    .single();

  const { data: units } = await supabase
    .from("units")
    .select("id, flat_number, diesel_participates")
    .eq("is_active", true)
    .order("flat_number");

  const participating =
    units?.filter((u) => u.diesel_participates ?? true) ?? [];

  let totalCollectedThisCycle = 0;
  let totalOutstanding = 0;
  let paidCount = 0;
  let unpaidCount = 0;
  const unitStatus: { flat: string; paid: boolean; owed: number }[] = [];

  if (currentCycle && participating.length > 0) {
    // Pool-level collected-this-cycle counts all historical contributions waterfall-allocated
    // to the open cycle, so it never drops when a unit leaves the generator.
    const pool = await getDieselPoolTotals(supabase, currentCycle.id);
    totalCollectedThisCycle = pool.collectedThisCycle;

    for (const unit of participating) {
      const balance = await getUnitDieselBalance(supabase, unit.id, true);
      totalOutstanding += Math.max(0, balance.totalExpected - balance.totalPaid);
      const paid = balance.balance >= 0 || balance.totalExpected === 0;
      if (paid) {
        paidCount++;
      } else {
        unpaidCount++;
      }
      unitStatus.push({
        flat: unit.flat_number,
        paid,
        owed: Math.max(0, balance.totalExpected - balance.totalPaid),
      });
    }
  }

  const { data: latestNotice } = await supabase
    .from("notices")
    .select("id, title, body, created_at")
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  const { data: recentPayments } = await supabase
    .from("diesel_contributions")
    .select(
      `
      id,
      amount_paid,
      payment_date,
      payment_ref,
      units (flat_number, owner_name)
    `
    )
    .order("created_at", { ascending: false })
    .limit(10);

  return (
    <div>
      <PageHeader
        title="Overview"
        description={
          currentCycle
            ? `Diesel cycle #${currentCycle.cycle_number} is open, at ${formatCurrency(Number(currentCycle.amount_per_unit))} per unit.`
            : "No diesel cycle is open. Start one from the diesel fund page."
        }
      />

      <div className="space-y-6 md:space-y-8">
        {currentCycle && (
          <CollectionBoard
            collected={totalCollectedThisCycle}
            outstanding={totalOutstanding}
            paidCount={paidCount}
            unpaidCount={unpaidCount}
            units={unitStatus}
            activeUnits={unitsCount ?? 0}
          />
        )}

        <nav aria-label="Shortcuts" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { href: "/admin/diesel", label: "Diesel fund", sub: "Record payments and purchases" },
            { href: "/admin/service-charge", label: "Service charge", sub: "Levies and who has paid" },
            { href: "/admin/units", label: "Units", sub: `${unitsCount ?? 0} active flats` },
            { href: "/admin/reports", label: "Reports", sub: "Statements to print or share" },
          ].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`${panel} group flex flex-col p-4 transition-colors hover:border-emerald-600/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600`}
            >
              <span className="flex items-center justify-between font-semibold">
                {l.label}
                <svg viewBox="0 0 16 16" className="h-4 w-4 text-zinc-400 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                  <path d="M6 3.5 10.5 8 6 12.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{l.sub}</span>
            </Link>
          ))}
        </nav>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
          <section aria-labelledby="payments-heading">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 id="payments-heading" className="text-lg font-semibold">
                Recent payments
              </h2>
              <Link href="/admin/diesel" className={`${textLink} text-sm`}>
                All diesel payments
              </Link>
            </div>
            {recentPayments && recentPayments.length > 0 ? (
              <ul className={`${panel} divide-y divide-zinc-100 dark:divide-zinc-800`}>
                {recentPayments.map((p: Record<string, unknown>) => (
                  <li key={p.id as string} className="flex items-center justify-between gap-4 px-4 py-3 md:px-5">
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-zinc-900 dark:text-zinc-100">
                        {flatNumberFromUnitsJoin(
                          p.units as { flat_number: string } | { flat_number: string }[] | null
                        )}
                      </span>
                      <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {format(new Date(p.payment_date as string), "MMM d, yyyy")}
                        {p.payment_ref ? `, ref ${p.payment_ref as string}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                      {formatCurrency(Number(p.amount_paid))}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                No payments recorded yet. Record one from the diesel fund page.
              </p>
            )}
          </section>

          <section aria-labelledby="notice-heading" className={`${panel} p-5`}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="notice-heading" className="text-lg font-semibold">
                Latest notice
              </h2>
              <Link href="/admin/notices" className={`${textLink} text-sm`}>
                {latestNotice ? "All notices" : "Post one"}
              </Link>
            </div>
            {latestNotice ? (
              <>
                <h3 className="mt-3 font-medium">{latestNotice.title}</h3>
                <p className="mt-1 line-clamp-4 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {latestNotice.body}
                </p>
                <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                  {format(new Date(latestNotice.created_at), "MMM d, yyyy")}
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
                Nothing posted yet. Notices show on every resident&apos;s home page.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
