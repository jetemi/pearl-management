import { createClient } from "@/lib/supabase/server";
import { ReportsView } from "@/components/reports/reports-view";
import {
  getDieselPoolTotals,
  getUnitDieselBalance,
  getUnitServiceChargeStatus,
} from "@/lib/utils";
import { startOfMonth, format } from "date-fns";
import { PageHeader } from "@/components/ui/page-header";
import { PrintButton } from "@/components/reports/print-button";

export default async function ReportsPage() {
  const supabase = await createClient();

  // Include inactive units (former residents) whose contributions are still on the books.
  const { data: unitsAll } = await supabase
    .from("units")
    .select(
      "id, flat_number, owner_name, diesel_participates, diesel_obligation_to_cycle_number, is_active"
    )
    .order("flat_number");

  const units = (unitsAll ?? []).filter((u) => u.is_active !== false);

  // Former residents (inactive) who still have historical diesel contributions in the pool.
  const inactiveUnits = (unitsAll ?? []).filter((u) => u.is_active === false);
  let formerUnits: typeof inactiveUnits = [];
  if (inactiveUnits.length > 0) {
    const { data: inactiveContribs } = await supabase
      .from("diesel_contributions")
      .select("unit_id")
      .in(
        "unit_id",
        inactiveUnits.map((u) => u.id)
      );
    const contributedIds = new Set(
      (inactiveContribs ?? []).map((r) => r.unit_id)
    );
    formerUnits = inactiveUnits.filter((u) => contributedIds.has(u.id));
  }

  const unitsForReport = [...units, ...formerUnits];

  const { data: openCycle } = await supabase
    .from("diesel_cycles")
    .select("id")
    .is("closed_at", null)
    .maybeSingle();

  const dieselPool = await getDieselPoolTotals(
    supabase,
    openCycle?.id ?? null
  );

  const { data: dieselCycles } = await supabase
    .from("diesel_cycles")
    .select("*")
    .order("cycle_number", { ascending: false });

  const { data: serviceChargePeriods } = await supabase
    .from("service_charge_periods")
    .select("*")
    .order("due_date", { ascending: false });

  const { data: facilityServices } = await supabase
    .from("facility_services")
    .select("id, name")
    .eq("is_active", true);

  const { data: facilityLogs } = await supabase
    .from("facility_logs")
    .select("service_id, period_month, status");

  const dieselReport = await Promise.all(
    unitsForReport.map(async (unit) => {
      const onGen = unit.diesel_participates ?? true;
      const balance = await getUnitDieselBalance(supabase, unit.id, onGen);
      return {
        flat_number: unit.flat_number,
        owner_name: unit.owner_name,
        dieselOnGenerator: onGen,
        paidCurrentCycle: balance.paidCurrentCycle,
        totalExpected: balance.totalExpected,
        totalPaid: balance.totalPaid,
        balance: balance.balance,
        owedCycles: balance.owedCycles,
        aheadCycles: balance.aheadCycles,
        dieselNotApplicable: balance.dieselNotApplicable ?? false,
        leftAfterCycle: balance.obligationToCycleNumber ?? null,
        isFormerResident: unit.is_active === false,
      };
    })
  );

  const serviceChargeReport = await Promise.all(
    (serviceChargePeriods ?? []).map(async (period) => {
      const unitStatuses = await Promise.all(
        units.map(async (unit) => {
          const status = await getUnitServiceChargeStatus(supabase, unit.id);
          const s = status.find(
            (sp) => sp.templateId === period.id && sp.obligationApplies
          );
          const hasLevy = !!s;
          return {
            flat_number: unit.flat_number,
            owner_name: unit.owner_name,
            obligationApplies: hasLevy,
            paid: s?.paid ?? false,
            amountPaid: s?.amountPaid ?? 0,
            amountOwed: hasLevy ? (s?.amountOwed ?? 0) : 0,
            amountPerUnit: s?.amountPerUnit ?? Number(period.amount_per_unit),
          };
        })
      );
      return {
        period,
        unitStatuses,
      };
    })
  );

  const today = new Date();
  const recentMonths = [0, 1, 2].map((i) =>
    format(startOfMonth(new Date(today.getFullYear(), today.getMonth() - i, 1)), "yyyy-MM-dd")
  );

  const facilityReport = (facilityServices ?? []).map((svc) => {
    const logsForService = (facilityLogs ?? []).filter(
      (l) => l.service_id === svc.id && recentMonths.includes(l.period_month)
    );
    const doneCount = logsForService.filter((l) => l.status === "done").length;
    const total = recentMonths.length;
    const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
    return {
      serviceName: svc.name,
      doneCount,
      total,
      pct,
    };
  });

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Where the diesel fund, service charge and facility upkeep stand, ready to print for the AGM or download as a spreadsheet."
        actions={<PrintButton />}
      />
      <ReportsView
        dieselReport={dieselReport}
        dieselCycles={dieselCycles ?? []}
        dieselPool={dieselPool}
        serviceChargeReport={serviceChargeReport}
        facilityReport={facilityReport}
      />
    </div>
  );
}
